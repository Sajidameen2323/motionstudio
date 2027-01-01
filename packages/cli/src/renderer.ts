import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import {
  ensureBrowser,
  getCompositions,
  openBrowser,
  renderFrames,
  renderMedia,
  renderStill,
} from "@remotion/renderer";
import type { HeardSound } from "../../engine/src/audio/heard.tsx";
import type { Standing } from "../../engine/src/characters/staging.tsx";
import { moveFrames, poseFrames, stagingFindings } from "./staging.ts";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { measureBalance, Recording, settleMusic, type Closest } from "./balance.ts";
import { measureEnds, type Effect } from "./ends.ts";
import type { Finding } from "./analyse.ts";
import { cutSound, cutVideo, decodeAudio, joinPieces, levelSound, probe } from "./media.ts";
import { mixFor } from "./mixing.ts";
import { CACHE, ENGINE, engineVersion, prepareWorkspace, ROOT, UserError, WORKSPACE } from "./paths.ts";
import { packFolderOf } from "./packs.ts";
import { paceOf, samplesOf, tabsToTry, timeLeft, type Pace } from "./estimate.ts";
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
/** The same for characters/staging.tsx. */
const STANDING = "motionstudio-standing/";

/** The same for the sheet of a pack, packages/cli/pack/sheet.tsx. */
const MARK = "motionstudio-mark/";
/** What moves is seen in several of these frames, so a change cannot hide between two of them. */
const MARK_EVERY = 5;

const GB_PER_TAB = 0.6;
/**
 * Allows about 0.6 GB per browser tab and one tab per four threads. Measured on an 8-thread laptop:
 * 2 tabs were fastest, and 4 were no faster than 1 because they compete with the encoder.
 */
export const defaultConcurrency = (
  freeBytes = os.freemem(),
  threads = os.cpus().length,
): number =>
  Math.max(1, Math.min(Math.floor(threads / 4), Math.floor(freeBytes / (GB_PER_TAB * GB))));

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
  /** People who stand or reach into each other. */
  staging: Finding[];
  /** Frames in which a character has taken a new pose. */
  poses: number[];
  /** Frames in a row of the fastest movements. */
  moves: number[];
}

export interface EstimateRequest {
  range: Range;
  /** The settings the user chose first, then cheaper ones to compare. */
  settings: readonly { scale: number; crf: number }[];
  /** The number of tabs, if the user chose one. */
  concurrency?: number;
}
/** Seconds for one way to render. `setting` is its place in `settings`. */
export interface Estimate { setting: number; concurrency: number; seconds: number }

/** Seconds of rendering below which nobody needs a faster way. */
export const WORTH_COMPARING = 60;

const PIECE_SECONDS = 30;
/** Longer ranges are rendered in pieces, to keep memory low. */
const piecesOf = (range: Range, fps: number, pieceFrames?: number): Range[] => {
  const piece = pieceFrames ?? Math.round(fps * PIECE_SECONDS);
  return pieceFrames === undefined && range.to - range.from <= piece * 1.5 ? [range] : splitRange(range, piece);
};

const pictureOf = ({ scale, crf }: { scale: number; crf: number }) => ({
  codec: "h264", pixelFormat: "yuv420p", colorSpace: "bt709", crf, scale,
  jpegQuality: crf > 20 ? 80 : 95,
}) as const;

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
  return readdirSync(folder, { recursive: true, encoding: "utf8" }).find((name) => name.endsWith(".wav") && statSync(path.join(folder, name)).size === size &&
    readFileSync(path.join(folder, name)).equals(readFileSync(file)))?.replace(/^.*[\\/]|(-\d)?\.wav$/g, "");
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
    const pack = packFolderOf(directory);
    const gl = usesThreeD(directory) || (pack !== null && usesThreeD(pack)) || filesIn(outDir).some((file) => file.endsWith(".glb")) ? "angle" : null;
    const start = async () => (browser = await openBrowser("chrome", { chromiumOptions: { gl } }));
    /** A new browser gives back all memory that the old one had collected. */
    const restart = async () => {
      await browser?.close({ silent: true });
      return await start();
    };
    let puppeteerInstance = await start();
    /** Frames that this browser has rendered for `clips`. */
    let rendered = 0;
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
      /**
       * Goes through the sheet of a pack without taking a picture, and returns a fingerprint of each scene: what is seen in every fifth frame, and the sounds that play then.
       * Takes a small part of the time of a render.
       */
      marks: async (id: string): Promise<Map<string, string>> => {
        const plan = find(id).props.plan as VideoPlan;
        const fonts = createHash("sha256");
        for (const file of filesIn(outDir)) if (/\.(woff2?|ttf|otf)$/.test(file)) fonts.update(readFileSync(file));
        const shared = `${plan.width} by ${plan.height}, ${plan.fps} a second, fonts ${fonts.digest("hex")}`;
        const found = new Map(plan.scenes.map(({ id: scene, durationInFrames }) => [scene, new Set([`${durationInFrames} frames, ${shared}`])]));
        const seen = new Set<string>();
        let painted = "";
        await renderFrames({
          logLevel: "error", serveUrl, composition: find(id), puppeteerInstance, concurrency: defaultConcurrency(), timeoutInMilliseconds: PATIENCE, muted: true,
          inputProps: { marks: true }, imageFormat: "none", outputDir: null, everyNthFrame: MARK_EVERY, onStart: () => undefined, onFrameUpdate: () => undefined,
          onArtifact: ({ filename, content }) => {
            if (filename.startsWith(MARK)) {
              const { scene, frame, mark } = JSON.parse(content.toString()) as { scene: string; frame: number; mark: string };
              // 3D and film show nothing on the page that could be compared, so those change with every change of the code.
              if (mark.startsWith("painted")) painted ||= fingerprint(outDir, id);
              found.get(scene)?.add(`${frame} ${mark}${mark.startsWith("painted") ? painted : ""}`);
              seen.add(`${scene} ${frame}`);
            } else if (filename.startsWith(HEARD)) {
              const { src, frame, second, volume, rate } = JSON.parse(content.toString()) as HeardSound;
              const scene = plan.scenes.findLast(({ from }) => from <= frame);
              if (scene) found.get(scene.id)?.add(`${frame - scene.from} hears ${new URL(src, "http://localhost/").pathname} ${second.toFixed(2)} ${volume.toFixed(3)} ${rate}`);
            }
          },
        });
        return new Map(plan.scenes.map(({ id: scene, from, durationInFrames }) => {
          // A frame that went unseen could hide a change.
          for (let frame = Math.ceil(from / MARK_EVERY) * MARK_EVERY; frame < from + durationInFrames; frame += MARK_EVERY) {
            if (!seen.has(`${scene} ${frame - from}`)) throw new Error(`Frame ${frame - from} of the scene "${scene}" could not be compared.`);
          }
          return [scene, createHash("sha256").update([...(found.get(scene) ?? [])].sort().join("\n")).digest("hex").slice(0, 16)];
        }));
      },
      /** Renders a range and cuts it into one file for each part, and beside it a `.pcm` with its sound, if it has any. The parts follow each other without a gap. */
      clips: async (id: string, parts: readonly (Range & { output: string })[], setting: { scale: number; crf: number }): Promise<void> => {
        const [first, last] = [parts[0], parts.at(-1)];
        if (!first || !last) return;
        const composition = find(id);
        const temporary = mkdtempSync(path.join(cache, "clips-"));
        const shaders = watchShaders();
        try {
          if (rendered > composition.fps * PIECE_SECONDS) {
            puppeteerInstance = await restart();
            rendered = 0;
          }
          rendered += last.to - first.from;
          const whole = path.join(temporary, "whole.mp4");
          const cuts = parts.slice(1).map(({ from }) => from - first.from);
          await renderMedia({
            logLevel: "error", onBrowserLog: shaders.onBrowserLog, serveUrl, composition, puppeteerInstance, concurrency: defaultConcurrency(), overwrite: true, timeoutInMilliseconds: PATIENCE,
            ...pictureOf(setting), audioCodec: "aac", audioBitrate: "256k", frameRange: [first.from, last.to - 1], outputLocation: whole,
            // A file can only be cut where a picture stands on its own.
            ffmpegOverride: ({ args }) => (cuts.length > 0 && args.includes("libx264") ? [...args.slice(0, -1), "-force_key_frames", cuts.map((cut) => ((cut - 0.25) / composition.fps).toFixed(5)).join(","), ...args.slice(-1)] : args),
          });
          shaders.check();
          const sounds = await cutSound(whole, parts.map(({ from, to }) => ({ from: from - first.from, to: to - first.from })), composition.fps);
          const files = await cutVideo(whole, cuts, temporary);
          for (const [i, { output }] of parts.entries()) {
            mkdirSync(path.dirname(output), { recursive: true });
            renameSync(files[i] ?? whole, output);
            const sound = sounds?.[i];
            // Most parts are silent, and silence takes as much room as sound.
            if (sound?.some((byte) => byte !== 0)) writeFileSync(output.replace(/\.mp4$/, ".pcm"), sound);
          }
        } finally {
          rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        }
      },
      /** Renders short samples with several settings, to say how long the whole range would take on this computer, as it is now. */
      estimate: async (id: string, { range, settings, concurrency: chosenTabs }: EstimateRequest): Promise<Estimate[]> => {
        const composition = find(id);
        const { inputProps } = await mix(composition.props.plan as VideoPlan);
        const temporary = mkdtempSync(path.join(cache, "estimate-"));
        const pace = async ({ from, to }: Range, concurrency: number, setting: { scale: number; crf: number } | "sound"): Promise<Pace> => {
          const started = performance.now();
          const progress: { frames: number; seconds: number }[] = [];
          await renderMedia({
            logLevel: "error", serveUrl, composition, concurrency, puppeteerInstance, overwrite: true, timeoutInMilliseconds: PATIENCE, frameRange: [from, to - 1],
            ...(setting === "sound"
              ? { codec: "wav" as const, inputProps: { ...inputProps, soundOnly: true }, outputLocation: path.join(temporary, "sample.wav") }
              : { ...pictureOf(setting), inputProps, muted: true, outputLocation: path.join(temporary, "sample.mp4") }),
            onProgress: ({ renderedFrames }) => {
              if (renderedFrames > (progress.at(-1)?.frames ?? 0)) progress.push({ frames: renderedFrames, seconds: (performance.now() - started) / 1000 });
            },
          });
          return paceOf(progress, concurrency);
        };
        try {
          const [chosen, ...cheaper] = settings;
          if (!chosen) return [];
          const frames = range.to - range.from;
          const usual = chosenTabs ?? defaultConcurrency();
          const samples = samplesOf(range, 4, Math.max(8, usual * 3));
          const paces: Pace[] = [];
          for (const sample of samples) paces.push(await pace(sample, usual, chosen));
          const average = paces.reduce((sum, { perFrame }) => sum + perFrame, 0) / paces.length;
          const startup = paces.reduce((sum, next) => sum + next.startup, 0) / paces.length;
          const pieces = piecesOf(range, composition.fps).length;
          // Pieces need the sound in a run of its own.
          const middle = samplesOf(range, 1, 90)[0] ?? range;
          const sound = pieces > 1 ? await pace(middle, usual, "sound") : { startup: 0, perFrame: 0 };
          const fixed = startup * pieces + sound.startup + sound.perFrame * frames;
          // Other settings are compared at the place that is closest to the average, and only there.
          const typical = paces.reduce((best, { perFrame }, i) => (Math.abs(perFrame - average) < Math.abs((paces[best]?.perFrame ?? Infinity) - average) ? i : best), 0);
          const place = samples[typical] ?? range;
          const compare = async (concurrency: number, setting: { scale: number; crf: number }) => {
            const start = Math.min(place.from, Math.max(range.from, range.to - concurrency * 3));
            const { perFrame } = await pace({ from: start, to: Math.min(range.to, start + Math.max(8, concurrency * 3)) }, concurrency, setting);
            return perFrame / (paces[typical]?.perFrame || 1) * average;
          };
          const estimates: Estimate[] = [{ setting: 0, concurrency: usual, seconds: fixed + average * frames }];
          // Comparing would take longer than it could save.
          if ((estimates[0]?.seconds ?? 0) < WORTH_COMPARING) return estimates;
          for (const concurrency of chosenTabs === undefined ? tabsToTry(usual, GB_PER_TAB).slice(1) : []) {
            estimates.push({ setting: 0, concurrency, seconds: fixed + (await compare(concurrency, chosen)) * frames });
          }
          for (const [i, setting] of cheaper.entries()) {
            estimates.push({ setting: i + 1, concurrency: usual, seconds: fixed + (await compare(usual, setting)) * frames });
          }
          return estimates;
        } finally {
          rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        }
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
        const standing: Standing[] = [];
        let held = 0;
        const onArtifact = ({ filename, content }: { filename: string; content: string | Uint8Array }) => {
          if (filename.startsWith(HEARD)) heard.push(JSON.parse(content.toString()) as HeardSound);
          else if (filename.startsWith(STANDING)) standing.push(JSON.parse(content.toString()) as Standing);
        };
        const shaders = watchShaders();
        const shared = {
          logLevel: "error" as const, onBrowserLog: shaders.onBrowserLog,
          serveUrl, composition, inputProps, concurrency, overwrite: true,
          timeoutInMilliseconds: PATIENCE,
          metadata: { comment: `MotionStudio engine ${engineVersion()}` },
        };
        const picture = pictureOf(options);
        const pieces = piecesOf(options.range, composition.fps, options.pieceFrames);
        const piece = options.pieceFrames ?? Math.round(composition.fps * PIECE_SECONDS);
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
                console.log(`  ${step * 25}%${timeLeft(progress, (performance.now() - started) / 1000)}`);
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
            const once = async (file: string, label: string, make: (output: string) => Promise<unknown>, left: () => string = () => "") => {
              const done = path.join(folder, file);
              if (existsSync(done)) console.log(`  ${label}: ready from an earlier run`);
              else {
                await make(path.join(folder, `new-${file}`));
                shaders.check();
                renameSync(path.join(folder, `new-${file}`), done);
                console.log(`  ${label}${left()}`);
              }
              return done;
            };
            const files: string[] = [];
            const pieceFile = (i: number) => `${String(i).padStart(4, "0")}.mp4`;
            const waiting = pieces.reduce((sum, part, i) => sum + (existsSync(path.join(folder, pieceFile(i))) ? 0 : part.to - part.from), 0);
            let pieceFramesDone = 0;
            for (const [i, part] of pieces.entries()) {
              files.push(await once(pieceFile(i), `piece ${i + 1} of ${pieces.length}`, async (outputLocation) => {
                if (i > 0) puppeteerInstance = await restart();
                await renderMedia({ ...shared, ...picture, puppeteerInstance, muted: true, frameRange: [part.from, part.to - 1], outputLocation });
                pieceFramesDone += part.to - part.from;
              }, () => timeLeft(pieceFramesDone / waiting, (performance.now() - started) / 1000)));
            }
            // Sound is made in one go: joining it in pieces would click.
            const sound = await once("sound.wav", "sound", async (outputLocation) => {
              puppeteerInstance = await restart();
              // Nothing is seen here, so 3D pictures are not drawn (Scene3D).
              await renderMedia({ ...shared, inputProps: { ...inputProps, soundOnly: true }, puppeteerInstance, codec: "wav", frameRange: [from, to - 1], outputLocation, onArtifact });
              writeFileSync(path.join(folder, "heard.json"), JSON.stringify(heard));
              writeFileSync(path.join(folder, "standing.json"), JSON.stringify(standing));
            });
            // Also right if the sound was ready from an earlier run.
            heard.splice(0, heard.length, ...(JSON.parse(readFileSync(path.join(folder, "heard.json"), "utf8")) as HeardSound[]));
            const stood = path.join(folder, "standing.json");
            if (existsSync(stood)) standing.splice(0, standing.length, ...(JSON.parse(readFileSync(stood, "utf8")) as Standing[]));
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
          staging: stagingFindings(standing, settled),
          poses: poseFrames(standing, composition.fps),
          moves: moveFrames(standing, composition.fps),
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
