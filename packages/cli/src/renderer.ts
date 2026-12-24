import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import {
  ensureBrowser,
  getCompositions,
  openBrowser,
  renderMedia,
  renderStill,
} from "@remotion/renderer";
import type { HeardSound } from "../../engine/src/audio/heard.tsx";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { measureBalance, Recording, settleMusic, type Closest } from "./balance.ts";
import { measureEnds, type Effect } from "./ends.ts";
import type { Finding } from "./analyse.ts";
import { decodeAudio, joinPieces, levelSound, probe } from "./media.ts";
import { mixFor } from "./mixing.ts";
import { CACHE, ENGINE, engineVersion, prepareWorkspace, ROOT, UserError, WORKSPACE } from "./paths.ts";
import { splitRange, type Range } from "./plan.ts";

const GB = 1024 ** 3;

/** The bundler keeps a cache for each state of the code and never deletes one. Keeps the newest that fit into `limit` bytes. */
export const trimCache = (folder: string, limit: number) => {
  if (!existsSync(folder)) return;
  const caches = readdirSync(folder).flatMap((kind) => readdirSync(path.join(folder, kind)).map((name) => {
    const cache = path.join(folder, kind, name);
    const files = readdirSync(cache, { recursive: true, encoding: "utf8" })
      // Another run may just be replacing its files.
      .flatMap((file) => statSync(path.join(cache, file), { throwIfNoEntry: false }) ?? []);
    return { cache, size: files.reduce((sum, { size }) => sum + size, 0), used: Math.max(0, ...files.map(({ mtimeMs }) => mtimeMs)) };
  }));
  let total = 0;
  for (const { cache, size } of caches.toSorted((a, b) => b.used - a.used)) {
    total += size;
    if (total > limit) rmSync(cache, { recursive: true, force: true });
  }
};
/** More than this many dB held down at once can be heard: music and voice dip with the hit. */
const HELD = 7;
export const heldFindings = (held: number): Finding[] => (held <= HELD ? [] : [{
  level: "warning",
  message: `The loudest moment is ${held.toFixed(0)} dB too loud, so music and voice are pushed down with it. Lower the \`volume\` of the loudest effect, or place effects that fall together 0.1 seconds apart.`,
}]);
/** As in the engine's audio/heard.tsx, which Node cannot load. */
const HEARD = "motionstudio-heard/";

/**
 * Allows about 0.6 GB per browser tab and one tab per four threads. Measured on an 8-thread laptop:
 * 2 tabs were fastest, and 4 were no faster than 1 because they compete with the encoder.
 */
export const defaultConcurrency = (
  freeBytes = os.freemem(),
  threads = os.cpus().length,
): number =>
  Math.max(1, Math.min(Math.floor(threads / 4), Math.floor(freeBytes / (0.6 * GB))));

export interface RenderOptions {
  range: Range;
  scale: number;
  crf: number;
  output: string;
  concurrency?: number;
  /** Frames per piece. Longer ranges are rendered in pieces and joined. Default: pieces of 30 seconds, from 45 seconds on. */
  pieceFrames?: number;
}

export interface RenderStats {
  seconds: number;
  framesPerSecond: number;
  concurrency: number;
  /** Highest rise in system memory use while rendering, in GB. Includes other programs. */
  memoryGb: number;
  /** How close music and background come to the voice. */
  balance: Closest[];
  effects: Effect[];
  soundEnds: Finding[];
}

const filesIn = (directory: string): string[] =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort();

/**
 * Measured on integrated graphics: the GPU draws 3D 2.5 times faster than software, but makes plain
 * 2D a third slower. So only projects that use 3D get it.
 */
const usesThreeD = (directory: string): boolean =>
  filesIn(directory).some((file) => /\.tsx?$/.test(file) && /\b(Scene3D|Film3D)\b/.test(readFileSync(file, "utf8")));

/** Bundling gives the engine's own sounds a meaningless name. This finds the real one, for messages. */
const builtInName = (file: string): string | undefined => {
  const folder = path.join(ENGINE, "sounds");
  const size = statSync(file).size;
  return readdirSync(folder).find((name) => name.endsWith(".wav") && statSync(path.join(folder, name)).size === size &&
    readFileSync(path.join(folder, name)).equals(readFileSync(file)))?.replace(".wav", "");
};

/** A frame that models its own 3D shapes can take longer than the usual 30 seconds when memory is short. */
const PATIENCE = 180_000;

/** A shader that does not compile leaves its mesh out, and the browser only mentions it in the log. The picture would look finished and be wrong. */
export const shaderFault = (text: string): string | null =>
  (/THREE\.WebGLProgram: Shader Error/.test(text) ? (text.split("\n").map((line) => line.trim()).filter((line) => /^(ERROR|Material|>)/.test(line)).join(" ") || text).slice(0, 400) : null);
const watchShaders = () => {
  let fault: string | null = null;
  return {
    onBrowserLog: ({ text }: { text: string }) => { fault ??= shaderFault(text); },
    check: () => { if (fault) throw new UserError(`A shader did not compile, so something is missing in the picture. ${fault}`); },
  };
};

/** Changes whenever the code, the assets or the settings do, so an old piece is never reused by mistake. */
const fingerprint = (bundled: string, settings: unknown): string => {
  const hash = createHash("sha256").update(JSON.stringify(settings));
  for (const file of filesIn(bundled)) {
    if (!file.endsWith(".map")) hash.update(path.relative(bundled, file)).update(readFileSync(file));
  }
  return hash.digest("hex").slice(0, 12);
};

const open = async (directory: string) => {
  prepareWorkspace();
  await ensureBrowser();
  const cache = CACHE;
  mkdirSync(cache, { recursive: true });
  // An interrupted run leaves its bundle behind. After a day, no run can still be using it.
  for (const name of readdirSync(cache).filter((entry) => entry.startsWith("bundle-"))) {
    const old = path.join(cache, name);
    if (Date.now() - statSync(old).mtimeMs > 24 * 3600 * 1000) rmSync(old, { recursive: true, force: true });
  }
  // A folder per run, so two commands on the same project cannot overwrite each other.
  const outDir = mkdtempSync(path.join(cache, "bundle-"));
  let browser: Awaited<ReturnType<typeof openBrowser>> | undefined;
  const close = async () => {
    await browser?.close({ silent: true });
    rmSync(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  try {
    trimCache(path.join(ROOT, "node_modules/.cache/webpack"), 2 * GB);
    const serveUrl = await bundle({
      entryPoint: path.join(directory, "index.ts"),
      rootDir: ROOT,
      publicDir: path.join(directory, "public"),
      outDir,
    });
    // A model comes along when a scene uses a sculpted character of `cast/`.
    const gl = usesThreeD(directory) || filesIn(outDir).some((file) => file.endsWith(".glb")) ? "angle" : null;
    const start = async () => (browser = await openBrowser("chrome", { chromiumOptions: { gl } }));
    /** A new browser gives back all memory that the old one had collected. */
    const restart = async () => {
      await browser?.close({ silent: true });
      return await start();
    };
    let puppeteerInstance = await start();
    const compositions = await getCompositions(serveUrl, { puppeteerInstance, inputProps: {} });
    const find = (id: string) => {
      const found = compositions.find((composition) => composition.id === id);
      if (found) return found;
      throw new UserError(
        `No video "${id}" in ${path.relative(WORKSPACE, directory)}. Found: ${compositions.map((c) => c.id).join(", ")}.`,
      );
    };

    /** A sound by the address that the browser uses for it, or by its path in `public/`. Null for one from the internet. */
    const fileOf = (src: string): string | undefined => {
      const address = decodeURIComponent(new URL(src, "http://localhost/").pathname);
      return [path.join(outDir, address), path.join(outDir, "public", address)].find((candidate) => existsSync(candidate));
    };
    const load = async (src: string): Promise<Recording | null> => {
      const file = fileOf(src);
      return file ? new Recording(await decodeAudio(file, 16_000), 16_000, builtInName(file)) : null;
    };

    /** Settles the sound before anything is rendered: what the video asks for with `makeRoom` and `space`, and the level of the music. */
    const mix = async (plan: VideoPlan) => {
      const { used, music } = await mixFor(plan, path.join(outDir, "public"), fileOf);
      const loadMixed = async (src: string) => {
        if (music === null || src !== plan.music?.src) return load(src);
        return new Recording(await decodeAudio(music, 16_000), 16_000, (await load(src))?.name);
      };
      const level = await settleMusic(plan, loadMixed);
      return {
        inputProps: { ...(used ? { mixed: true } : {}), ...(level ? { music: level } : {}) },
        loadMixed,
        settled: { ...plan, music: plan.music && { ...plan.music, ...level } } satisfies VideoPlan,
      };
    };

    return {
      close,
      /** Compares the music with the voice, without rendering. */
      musicBalance: async (id: string) => {
        const { settled, loadMixed } = await mix(find(id).props.plan as VideoPlan);
        return measureBalance(settled, [], loadMixed);
      },
      /** Finds places where the music stops dead, without rendering. */
      musicEnds: async (id: string) => measureEnds((await mix(find(id).props.plan as VideoPlan)).settled, [], load),
      ids: compositions.map(({ id }) => id),
      planOf: (id: string) => find(id).props.plan as VideoPlan,
      still: async (id: string, frame: number, output: string, scale = 1): Promise<string> => {
        mkdirSync(path.dirname(output), { recursive: true });
        const shaders = watchShaders();
        await renderStill({
          logLevel: "error", onBrowserLog: shaders.onBrowserLog, timeoutInMilliseconds: PATIENCE,
          serveUrl,
          puppeteerInstance,
          composition: find(id),
          inputProps: {},
          frame,
          output,
          scale,
          imageFormat: "png",
        });
        shaders.check();
        return output;
      },
      render: async (id: string, options: RenderOptions): Promise<RenderStats> => {
        mkdirSync(path.dirname(options.output), { recursive: true });
        const { from, to } = options.range;
        const concurrency = options.concurrency ?? defaultConcurrency();
        const freeBefore = os.freemem();
        let lowest = freeBefore;
        const sampler = setInterval(() => (lowest = Math.min(lowest, os.freemem())), 250);
        const started = performance.now();
        const composition = find(id);
        const { inputProps, loadMixed, settled } = await mix(composition.props.plan as VideoPlan);
        const heard: HeardSound[] = [];
        let held = 0;
        const onArtifact = ({ filename, content }: { filename: string; content: string | Uint8Array }) => {
          if (filename.startsWith(HEARD)) heard.push(JSON.parse(content.toString()) as HeardSound);
        };
        const shaders = watchShaders();
        const shared = {
          logLevel: "error" as const, onBrowserLog: shaders.onBrowserLog,
          serveUrl, composition, inputProps, concurrency, overwrite: true,
          timeoutInMilliseconds: PATIENCE,
          metadata: { comment: `MotionStudio engine ${engineVersion()}` },
        };
        const picture = {
          codec: "h264", pixelFormat: "yuv420p", colorSpace: "bt709", crf: options.crf, scale: options.scale,
          jpegQuality: options.scale < 1 ? 80 : 95,
        } as const;
        const piece = options.pieceFrames ?? Math.round(composition.fps * 30);
        const pieces = options.pieceFrames === undefined && to - from <= piece * 1.5 ? [options.range] : splitRange(options.range, piece);
        try {
          if (pieces.length === 1) {
            let reported = 0;
            await renderMedia({
              ...shared, ...picture, puppeteerInstance, audioCodec: "aac", audioBitrate: "256k",
              frameRange: [from, to - 1], outputLocation: options.output, onArtifact,
              onProgress: ({ progress }) => {
                const step = Math.floor(progress * 4);
                if (step <= reported) return;
                reported = step;
                console.log(`  ${step * 25}%`);
              },
            });
            shaders.check();
          } else {
            const parts = path.join(cache, "pieces");
            const name = `${id}-${fingerprint(outDir, { id, from, to, piece, picture, inputProps })}`;
            const folder = path.join(parts, name);
            mkdirSync(folder, { recursive: true });
            for (const other of readdirSync(parts)) {
              // Pieces of an earlier version of this video.
              if (other !== name && other.slice(0, -13) === id) rmSync(path.join(parts, other), { recursive: true, force: true });
            }
            /** Written under another name first, so a file with its final name is always complete. */
            const once = async (file: string, label: string, make: (output: string) => Promise<unknown>) => {
              const done = path.join(folder, file);
              if (existsSync(done)) console.log(`  ${label}: ready from an earlier run`);
              else {
                await make(path.join(folder, `new-${file}`));
                shaders.check();
                renameSync(path.join(folder, `new-${file}`), done);
                console.log(`  ${label}`);
              }
              return done;
            };
            const files: string[] = [];
            for (const [i, part] of pieces.entries()) {
              files.push(await once(`${String(i).padStart(4, "0")}.mp4`, `piece ${i + 1} of ${pieces.length}`, async (outputLocation) => {
                if (i > 0) puppeteerInstance = await restart();
                await renderMedia({ ...shared, ...picture, puppeteerInstance, muted: true, frameRange: [part.from, part.to - 1], outputLocation });
              }));
            }
            // Sound is made in one go: joining it in pieces would click.
            const sound = await once("sound.wav", "sound", async (outputLocation) => {
              puppeteerInstance = await restart();
              // Nothing is seen here, so 3D pictures are not drawn (Scene3D).
              await renderMedia({ ...shared, inputProps: { ...inputProps, soundOnly: true }, puppeteerInstance, codec: "wav", frameRange: [from, to - 1], outputLocation, onArtifact });
              writeFileSync(path.join(folder, "heard.json"), JSON.stringify(heard));
            });
            // Also right if the sound was ready from an earlier run.
            heard.splice(0, heard.length, ...(JSON.parse(readFileSync(path.join(folder, "heard.json"), "utf8")) as HeardSound[]));
            await joinPieces(files, sound, options.output, shared.metadata.comment);
            rmSync(folder, { recursive: true, force: true });
          }
          if ((await probe(options.output)).hasAudio) held = await levelSound(options.output);
        } finally {
          clearInterval(sampler);
        }
        const seconds = (performance.now() - started) / 1000;
        const balance = await measureBalance(settled, heard, loadMixed, options.range);
        const { effects, findings } = await measureEnds(settled, heard, load, options.range);
        return {
          seconds,
          concurrency,
          framesPerSecond: (to - from) / seconds,
          memoryGb: (freeBefore - lowest) / GB,
          balance,
          effects,
          soundEnds: [...findings, ...heldFindings(held)],
        };
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
};

/** Bundles one entry point, shares a single browser for all work on it, and always closes it. */
export const withProject = async <T>(
  directory: string,
  use: (project: Awaited<ReturnType<typeof open>>) => Promise<T>,
): Promise<T> => {
  const project = await open(directory);
  try {
    return await use(project);
  } finally {
    await project.close();
  }
};
