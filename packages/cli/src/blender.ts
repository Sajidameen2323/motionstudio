import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, globSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import type { Finding } from "./analyse.ts";
import { encodeFootage, stillSheet } from "./media.ts";
import { CACHE, ID, OUT, UserError } from "./paths.ts";
import { requireTool } from "./settings.ts";

const HELPER = path.resolve(import.meta.dirname, "../blender");
/** Blender ignores PYTHONPATH. Also keeps Python from leaving compiled files beside the scripts. */
const FIND_HELPER = "import os, sys; sys.dont_write_bytecode = True; sys.path[:0] = [os.environ['MOTIONSTUDIO_HELPER'], os.getcwd()]";
const OLDEST = [4, 2] as const;

export interface Blender { file: string; version: string }

const versionOf = (file: string): string | undefined => {
  const { status, stdout } = spawnSync(file, ["--version"], { encoding: "utf8", windowsHide: true });
  return status === 0 ? /Blender (\d+\.\d+(?:\.\d+)?)/.exec(stdout)?.[1] : undefined;
};

const newest = (a: string, b: string) => b.localeCompare(a, "en", { numeric: true });

/** Blender on this computer: the environment variable BLENDER, the PATH, or the usual places. The newest one wins. */
export const findBlender = (): Blender | undefined => {
  const chosen = process.env.BLENDER;
  if (chosen) {
    const version = versionOf(chosen);
    if (!version) throw new UserError(`BLENDER is "${chosen}", which does not start. Set it to the program file of Blender.`);
    return { file: chosen, version };
  }
  const folders = [process.env.ProgramFiles ?? "C:/Program Files", path.join(homedir(), "AppData/Local/Programs")].filter((folder) => existsSync(folder));
  const usual = process.platform === "win32"
    ? [
        ...folders.flatMap((folder) => globSync("Blender Foundation/Blender */blender.exe", { cwd: folder }).toSorted(newest).map((file) => path.join(folder, file))),
        path.join(process.env["ProgramFiles(x86)"] ?? "C:/Program Files (x86)", "Steam/steamapps/common/Blender/blender.exe"),
      ]
    : ["/Applications/Blender.app/Contents/MacOS/Blender", "/usr/local/bin/blender", "/snap/bin/blender"];
  for (const file of ["blender", ...usual.filter((candidate) => existsSync(candidate))]) {
    const version = versionOf(file);
    if (version) return { file, version };
  }
  return undefined;
};

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 12);

/** Everything about a scene that a script can read. */
const timesOf = (plan: VideoPlan) => plan.scenes.map(({ id, durationInFrames, narration }) => ({
  id, seconds: durationInFrames / plan.fps, words: narration.flatMap(({ words }) => words.map(({ text, start }) => ({ text, start }))),
}));
const formatOf = ({ width, height, fps }: VideoPlan) => digest([width, height, fps]);

/** What was made, with what it was made from, in `blender/made.json` of the project. */
interface Made { script: string; draft: boolean; format?: string; scenes: Record<string, string> }
const recordOf = (directory: string) => path.join(directory, "blender/made.json");
const readMade = (directory: string): Record<string, Made> =>
  existsSync(recordOf(directory)) ? JSON.parse(readFileSync(recordOf(directory), "utf8")) as Record<string, Made> : {};

/** Finds shots that are only drafts, or were made for other words or another format. */
export const checkBlenderFiles = (plan: VideoPlan, directory: string): Finding[] => {
  const now = new Map(timesOf(plan).map((scene) => [scene.id, digest(scene)]));
  return Object.entries(readMade(directory)).flatMap(([file, { script, draft, format, scenes }]) => {
    if (!existsSync(path.join(directory, "public", file))) return [];
    const again = `Run: blender ${path.basename(directory)} ${script}`;
    const changed = Object.entries(scenes).filter(([id, was]) => now.get(id) !== was).map(([id]) => id);
    const messages = [
      draft ? `public/${file} is only a draft. ${again}` : "",
      changed.length > 0 ? `public/${file} was made before the times of scene ${changed.join(", ")} changed, so it no longer fits the words. ${again}` : "",
      format !== undefined && format !== formatOf(plan) ? `public/${file} was made for another size or frame rate. ${again}` : "",
    ];
    return messages.filter(Boolean).map((message): Finding => ({ level: "warning", message }));
  });
};

/** What a script has made. The Python side writes it. */
type Result = { name: string; scenes: string[] } & (
  | { kind: "model"; file: string }
  | { kind: "still"; file: string; at: number }
  | { kind: "film"; folder: string; count: number; transparent: boolean; ready: boolean });

/** Runs a script without a window and passes on only what matters. Everything else goes to a log. */
const run = (blender: Blender, script: string, job: string, log: string) => new Promise<void>((resolve, reject) => {
  const child = spawn(blender.file, ["--background", "--factory-startup", "--disable-autoexec", "--python-exit-code", "1", "--python-expr", FIND_HELPER, "--python", script], {
    cwd: path.dirname(script), windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, MOTIONSTUDIO_JOB: job, MOTIONSTUDIO_HELPER: HELPER },
  });
  const file = createWriteStream(log);
  let tail = "";
  let told = Date.now();
  let rest = "";
  const hear = (chunk: Buffer) => {
    const text = chunk.toString();
    file.write(text);
    tail = (tail + text).slice(-6000);
    const lines = (rest + text).split(/\r?\n/);
    rest = lines.pop() ?? "";
    for (const line of lines) {
      if (line.startsWith("MOTIONSTUDIO ")) console.log(`  ${line.slice(13)}`);
      const saved = /^Saved: '.*[\\/](\d{5})\.png'/.exec(line)?.[1];
      if (saved && Date.now() - told > 15_000) {
        console.log(`  Frame ${Number(saved)}`);
        told = Date.now();
      }
    }
  };
  child.stdout.on("data", hear);
  child.stderr.on("data", hear);
  child.on("error", reject);
  child.on("close", (code) => {
    file.end();
    if (code === 0) resolve();
    else {
      const at = tail.lastIndexOf("Traceback (most recent call last)");
      reject(new UserError(`Blender stopped with code ${code}. Log: ${log}\n${at >= 0 ? tail.slice(at).trim() : tail.trim().split("\n").slice(-12).join("\n")}`));
    }
  });
});

export interface BlenderRequest { script: string | undefined; draft: boolean; at: number[] }

/** Runs `blender/<script>.py` of a project. Returns the files made, and a sheet of the stills if there were any. */
export const runBlender = async (plan: VideoPlan, directory: string, { script, draft, at }: BlenderRequest): Promise<{ made: string[]; look: string[] }> => {
  requireTool(directory, "blender");
  const scripts = path.join(directory, "blender");
  const available = globSync("*.py", { cwd: scripts }).map((file) => path.basename(file, ".py")).toSorted();
  const name = script ?? (available.length === 1 ? available[0] : undefined);
  if (name === undefined || !available.includes(name)) {
    throw new UserError(`${script === undefined ? "Name a script." : `No script "${script}".`} In ${scripts}: ${available.join(", ") || "none yet"}.`);
  }
  if (!ID.test(name)) throw new UserError(`Name scripts in lower-case words with dashes, got "${name}".`);
  const blender = findBlender();
  if (!blender) throw new UserError("Blender was not found. It is free: blender.org. If it is installed, set the environment variable BLENDER to its program file.");
  const [major = 0, minor = 0] = blender.version.split(".").map(Number);
  if (major < OLDEST[0] || (major === OLDEST[0] && minor < OLDEST[1])) throw new UserError(`Blender ${blender.version} is too old. This needs ${OLDEST.join(".")} or later.`);
  console.log(`Blender ${blender.version}: ${name}.py`);

  const project = path.basename(directory);
  const frames = path.join(CACHE, "blender", project);
  const stills = path.join(OUT, project, "blender");
  const output = path.join(directory, "public/blender");
  mkdirSync(frames, { recursive: true });
  if (at.length > 0) mkdirSync(stills, { recursive: true });
  const scenes = timesOf(plan);
  const format = formatOf(plan);
  // Any file beside the script may be one that it reads.
  const sources = globSync("**/*", { cwd: scripts, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== "made.json" && !/\.(blend\d+|pyc)$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name)).toSorted()
    .map((file) => [path.relative(scripts, file), createHash("sha256").update(readFileSync(file)).digest("hex")]);
  const helper = readdirSync(HELPER).filter((file) => file.endsWith(".py")).map((file) => readFileSync(path.join(HELPER, file), "utf8"));

  const temporary = mkdtempSync(path.join(CACHE, "blender-job-"));
  const [job, results] = [path.join(temporary, "job.json"), path.join(temporary, "results.json")];
  try {
    writeFileSync(job, JSON.stringify({
      width: plan.width, height: plan.height, fps: plan.fps, scenes, draft, at, scripts, frames, stills, results, public: output,
      state: digest([sources, helper, scenes, format, draft, blender.version]),
    }));
    await run(blender, path.join(scripts, `${name}.py`), job, path.join(frames, `${name}.log`));
    const list = existsSync(results) ? JSON.parse(readFileSync(results, "utf8")) as Result[] : [];
    if (list.length === 0) {
      throw new UserError(at.length > 0
        ? "Nothing to look at: --at shows shots made with ms.film, at times inside them. To see a model, use it in a scene and run still."
        : "The script made nothing. End it with ms.model(...) or ms.film(...).");
    }
    const record = readMade(directory);
    const made: string[] = [];
    const seen: { file: string; at: number }[] = [];
    for (const result of list) {
      if (result.kind === "still") {
        seen.push(result);
        continue;
      }
      const file = path.join(output, `${result.name}.${result.kind === "model" ? "glb" : "webm"}`);
      if (result.kind === "film" && !result.ready) {
        mkdirSync(output, { recursive: true });
        const missing = Array.from({ length: result.count }, (_, i) => `${String(i).padStart(5, "0")}.png`).filter((frame) => !existsSync(path.join(result.folder, frame)));
        if (missing.length > 0) throw new UserError(`Blender left out ${missing.length} frames of ${result.name}. Run the command again: it continues.`);
        await encodeFootage(path.join(result.folder, "%05d.png"), plan.fps, result.transparent, file);
        // The film is safe now, and its frames are large.
        for (const frame of globSync("*.png", { cwd: result.folder })) rmSync(path.join(result.folder, frame));
        writeFileSync(path.join(result.folder, "done"), "");
      }
      const used = Object.fromEntries(scenes.filter(({ id }) => result.scenes.includes(id)).map((scene) => [scene.id, digest(scene)]));
      record[`blender/${path.basename(file)}`] = { script: name, draft: draft && result.kind === "film", ...(result.kind === "film" ? { format } : {}), scenes: used };
      made.push(file);
    }
    if (made.length > 0) writeFileSync(recordOf(directory), `${JSON.stringify(record, null, 2)}\n`);
    const look = seen.map(({ file }) => file);
    if (seen.length > 1) look.unshift(await stillSheet(seen, plan.height > plan.width, path.join(stills, "stills.png")));
    return { made, look };
  } finally {
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
};
