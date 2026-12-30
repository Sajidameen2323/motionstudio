import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import type { CharacterDesign, HairName } from "../../engine/src/characters/design.ts";
import { findBlender } from "./blender.ts";
import { CACHE, ENGINE, prepareWorkspace, ROOT, UserError, WORKSPACE } from "./paths.ts";

const SCRIPT = path.resolve(import.meta.dirname, "../blender/character.py");
/** Each one needs about 1 GB and mostly one processor core. */
const AT_ONCE = 3;

const isDesign = (value: unknown): value is CharacterDesign =>
  typeof value === "object" && value !== null && "proportions" in value && "outfit" in value && "id" in value;

/** What the sculpting script needs to know. Drawn hair cannot be sculpted, so the design names a style instead. */
export const jobOf = (design: CharacterDesign, file: string) => {
  const { id, model, colors, proportions, face, outfit } = design;
  if (design.build === "natural") throw new UserError(`"${id}" has the natural build, which is only drawn. Take away \`model\`, or use build: "classic".`);
  const hair: HairName | "swept" | undefined = model?.hair ?? (typeof design.hair === "string" ? design.hair : undefined);
  if (hair === undefined) throw new UserError(`"${id}" has hair of its own drawing. Name the sculpted style that comes closest: model: { src, hair: "swept" }.`);
  return { file, design: { id, colors, proportions, face, outfit, hair }, extras: model?.iris === undefined ? {} : { iris: model.iris } };
};

/** Every character in `cast/` that asks for a model, as the files export them. */
export const castDesigns = async (): Promise<CharacterDesign[]> => {
  const folder = path.join(WORKSPACE, "cast");
  const files = existsSync(folder) ? readdirSync(folder).filter((name) => /\.tsx?$/.test(name)) : [];
  // The files are TypeScript with drawings in them, which Node alone cannot read.
  const server = await createServer({
    root: ROOT, configFile: false, logLevel: "error", appType: "custom", cacheDir: path.join(CACHE, "vite"),
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
    resolve: { alias: { "@motionstudio/engine": path.join(ENGINE, "src/characters/design.ts") } },
  });
  try {
    const found: CharacterDesign[] = [];
    for (const file of files) {
      const module = await server.ssrLoadModule(path.join(folder, file).replaceAll("\\", "/"));
      found.push(...Object.values(module).filter(isDesign).filter(({ model }) => model));
    }
    return found;
  } finally {
    await server.close();
  }
};

const sculpt = (program: string, job: string, log: string[]) => new Promise<boolean>((resolve, reject) => {
  const child = spawn(program, ["--background", "--factory-startup", "--disable-autoexec", "--python-exit-code", "1", "--python", SCRIPT], {
    windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, MOTIONSTUDIO_JOB: job },
  });
  const hear = (chunk: Buffer) => log.push(chunk.toString());
  child.stdout.on("data", hear);
  child.stderr.on("data", hear);
  child.on("error", reject);
  child.on("close", (code) => { resolve(code === 0); });
});

/** Sculpts the characters of `cast/` in Blender: `cast/models/<id>.glb`. */
export const makeCast = async (names: readonly string[]): Promise<void> => {
  const blender = findBlender();
  if (!blender) throw new UserError("Blender was not found. It is free: blender.org. If it is installed, set the environment variable BLENDER to its program file.");
  prepareWorkspace();
  const all = await castDesigns();
  const unknown = names.filter((name) => !all.some(({ id }) => id === name));
  if (unknown.length > 0) throw new UserError(`No character with a \`model\` in cast/ called ${unknown.join(", ")}. There are: ${all.map(({ id }) => id).join(", ") || "none"}.`);
  const waiting = all.filter(({ id }) => names.length === 0 || names.includes(id));
  mkdirSync(CACHE, { recursive: true });
  const folder = mkdtempSync(path.join(CACHE, "cast-"));
  console.log(`Blender ${blender.version}: ${waiting.map(({ id }) => id).join(", ")}`);
  const failed: string[] = [];
  const worker = async () => {
    for (let design = waiting.shift(); design; design = waiting.shift()) {
      const { id } = design;
      const file = path.join(WORKSPACE, "cast/models", `${id}.glb`);
      const job = path.join(folder, `${id}.json`);
      writeFileSync(job, JSON.stringify(jobOf(design, file)));
      const log: string[] = [];
      const started = Date.now();
      const good = await sculpt(blender.file, job, log);
      const text = log.join("");
      if (good && existsSync(file) && statSync(file).mtimeMs >= started - 1000) console.log(`  ${/MOTIONSTUDIO (.*)/.exec(text)?.[1] ?? id}, ${((Date.now() - started) / 1000).toFixed(0)}s`);
      else failed.push(`${id}: ${text.slice(Math.max(0, text.lastIndexOf("Traceback"))).trim().slice(-1500)}`);
    }
  };
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  if (failed.length > 0) throw new UserError(`Blender stopped.\n${failed.join("\n")}`);
};
