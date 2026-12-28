import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ShapeArt } from "../../engine/src/objects/artwork.tsx";
import { CUTTERS, cutAndTrim, cutWith, findRembg, type CutOut, type Cutter } from "./cutout.ts";
import { fillWorkflow, findComfy, recipeFor, type PictureOrder, type Recipe, type Shape } from "./comfy.ts";
import { spokenTime } from "./estimate.ts";
import { ffmpeg } from "./media.ts";
import { ID, UserError } from "./paths.ts";
import { DESTINATIONS, readSettings, requireTool } from "./settings.ts";
import { findInkscape, MOST_COLOURS, svgOf, vectoriseWith, type Vectorise } from "./vector.ts";

/** One entry of the project's `art.json`. Its name becomes the file: `public/art/<name>.png`. */
interface ArtWish {
  /** What is in the picture, how it is drawn, its light and its shot. ComfyUI paints it. */
  prompt?: string;
  /** What must not be in it. Only some models listen to this. */
  avoid?: string;
  /** Or a picture that is already in the project, to be cut out or traced, or an SVG to be made ready for scenes: a path from the project's folder. */
  from?: string;
  shape?: Shape;
  /** Takes the background away: a thing, an anime figure or a real person. */
  cutout?: Cutter;
  /** Turns the picture into flat shapes in this many colours, which scenes can move, draw and make solid. */
  trace?: number;
  /** A checkpoint of the user's ComfyUI, by name. */
  model?: string;
  /** A workflow of the user, exported with "Export (API)": a path from the project's folder. */
  workflow?: string;
  /** Another number gives another picture of the same description. Earlier ones are kept. */
  take?: number;
}
export interface ArtJob extends ArtWish { name: string; shape: Shape; key: string; workflowFile?: unknown; /** The wish is an SVG, which has shapes already. */ svg?: boolean }

const KNOWN = new Set(["prompt", "avoid", "from", "shape", "cutout", "trace", "model", "workflow", "take"]);
const AVOID = "text, letters, logo, watermark, signature, border, extra fingers, deformed hands, blurry";
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

const readJson = (file: string, name: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new UserError(`${name} cannot be read: ${error instanceof Error ? error.message : "unknown error"}.`);
  }
};

/** Checks the wishes. `usual` is the shape of the video. */
export const artJobs = (wishes: unknown, directory: string, usual?: Shape): ArtJob[] => {
  if (typeof wishes !== "object" || wishes === null || Array.isArray(wishes)) throw new UserError('art.json must be an object: { "valley": { "prompt": "..." } }.');
  return Object.entries(wishes as Record<string, ArtWish>).map(([name, wish]) => {
    const wrong = (what: string) => new UserError(`art.json, "${name}": ${what}`);
    if (!ID.test(name)) throw wrong("the name must be lower-case words with dashes.");
    if (typeof wish !== "object" || wish === null) throw wrong("must be an object with `prompt` or `from`.");
    const unknown = Object.keys(wish).filter((key) => !KNOWN.has(key));
    if (unknown.length > 0) throw wrong(`unknown: ${unknown.join(", ")}. Valid: ${[...KNOWN].join(", ")}.`);
    const { prompt, from, cutout, trace, workflow, model, take = 1 } = wish;
    if (!prompt?.trim() === !from?.trim()) throw wrong("needs either `prompt`, to paint it, or `from`, a picture that is there.");
    if (cutout !== undefined && !Object.hasOwn(CUTTERS, cutout)) throw wrong(`\`cutout\` must be one of ${Object.keys(CUTTERS).join(", ")}.`);
    if (trace !== undefined && !(Number.isInteger(trace) && trace >= 2 && trace <= MOST_COLOURS)) throw wrong(`\`trace\` is a number of colours from 2 to ${MOST_COLOURS}.`);
    /** Only files of the project, so a list from somewhere else cannot reach the rest of the computer. */
    const inside = (file: string) => {
      const full = path.resolve(directory, file);
      if (path.relative(directory, full).startsWith("..") || path.isAbsolute(path.relative(directory, full))) throw wrong(`${file} is outside the project. Copy it there first.`);
      if (!existsSync(full)) throw wrong(`${file} does not exist.`);
      return full;
    };
    if (from) {
      const svg = /\.svg$/i.test(from);
      if (svg && (cutout || trace !== undefined)) throw wrong("an SVG has shapes already. Leave out `cutout` and `trace`.");
      if (!svg && !cutout && trace === undefined) throw wrong("`from` needs `cutout` or `trace`. A picture that stays as it is belongs in public/.");
      return { name, from: inside(from), ...(cutout ? { cutout } : {}), ...(trace === undefined ? {} : { trace }), ...(svg ? { svg } : {}), shape: "square", key: digest([readFileSync(inside(from)).toString("base64")]).slice(0, 12) };
    }
    if (workflow && model) throw wrong("a `workflow` names its own model. Leave out `model`.");
    const shape = wish.shape ?? usual;
    if (shape === undefined || !["landscape", "reel", "square"].includes(shape)) throw wrong("needs `shape`: landscape, reel or square.");
    const workflowFile = workflow ? readJson(inside(workflow), workflow) : undefined;
    const avoid = wish.avoid ?? AVOID;
    return {
      name, prompt: prompt ?? "", avoid, shape, take, ...(cutout ? { cutout } : {}), ...(trace === undefined ? {} : { trace }), ...(model ? { model } : {}), ...(workflowFile === undefined ? {} : { workflowFile }),
      key: digest([prompt, avoid, shape, model, workflowFile, take]).slice(0, 12),
    };
  });
};

/** What is there to make pictures with. Costs nothing and starts nothing. */
export const artService = async (request: typeof fetch = fetch): Promise<string[]> => {
  const comfy = await findComfy(request);
  const recipe = typeof comfy === "string" ? undefined : recipeFor(comfy.files);
  const program = findRembg();
  const inkscape = findInkscape();
  return [
    typeof comfy === "string" ? comfy : comfy.about,
    ...(typeof comfy === "string" ? [] : [recipe
      ? `  Paints with ${recipe.name}`
      : `  No model that is taken by itself (Z-Image Turbo, FLUX.1 schnell, Stable Diffusion XL). Name one with \`model\`, or give a \`workflow\`. Checkpoints: ${comfy.files.checkpoints.join(", ") || "none"}`]),
    program ? `rembg: ${program}` : "rembg was not found. It cuts figures out of their background. It is optional and free: github.com/danielgatis/rembg. REMBG sets another place.",
    inkscape ? `Inkscape ${inkscape.version}: ${inkscape.file}` : "Inkscape was not found. It turns logos and flat drawings into shapes. It is optional and free: inkscape.org. INKSCAPE sets another place.",
  ];
};

export interface ArtResult { made: number; reused: number; missing: number; look: string[] }

/** Makes what `art.json` asks for. Every picture is kept in `art/`. The chosen one is `public/art/<name>.png`, or for shapes `art/<name>.json` and `public/art/<name>.svg`. */
export const makeArt = async (
  directory: string,
  { check = false, request = fetch, cut, vectorise, pause, log = console.log }: { check?: boolean; request?: typeof fetch; cut?: CutOut; vectorise?: Vectorise; pause?: number; log?: (message: string) => void } = {},
): Promise<ArtResult> => {
  const list = path.join(directory, "art.json");
  if (!existsSync(list)) throw new UserError('This project has no art.json. Write one: { "valley": { "prompt": "a misty valley at dawn, hand-painted anime background" } }');
  const { destination } = readSettings(directory);
  const jobs = artJobs(readJson(list, "art.json"), directory, destination && DESTINATIONS[destination].format);
  const painted = ({ name, key }: ArtJob) => path.join(directory, "art", `${name}-${key}.png`);
  const picture = (job: ArtJob) => (job.cutout ? painted(job).replace(/\.png$/, `-${job.cutout}.png`) : painted(job));
  const isShapes = (job: ArtJob) => job.svg === true || job.trace !== undefined;
  const finished = (job: ArtJob) => (isShapes(job) ? picture(job).replace(/\.png$/, `-${job.trace === undefined ? "shapes" : `trace${job.trace}`}.json`) : picture(job));
  const toPaint = jobs.filter((job) => !job.from && !existsSync(painted(job)));
  const toCut = jobs.filter((job) => job.cutout && !existsSync(picture(job)));
  const waiting = jobs.filter((job) => !existsSync(finished(job)));
  const toShape = waiting.filter(isShapes);
  for (const job of jobs) log(`  ${job.name}: ${[job.from ? "" : `painted, ${job.shape}`, job.cutout ? `cut out as ${job.cutout}` : "", job.svg ? "shapes of an SVG" : job.trace === undefined ? "" : `traced in ${job.trace} colours`].filter(Boolean).join(", ")}, ${waiting.includes(job) ? "to make" : "ready"}`);
  const result: ArtResult = { made: 0, reused: jobs.length - waiting.length, missing: waiting.length, look: [] };
  if (check) return result;

  // Everything that can stop the work is asked before the first picture, which can take minutes.
  if (toPaint.length > 0) requireTool(directory, "comfyui");
  if (toCut.length > 0) requireTool(directory, "rembg");
  if (toShape.length > 0) requireTool(directory, "inkscape");
  const comfy = toPaint.length > 0 ? await findComfy(request, undefined, pause) : undefined;
  if (typeof comfy === "string") throw new UserError(comfy);
  const recipes = new Map<string, Recipe>();
  for (const { name, model, workflowFile } of toPaint) {
    if (!comfy || workflowFile !== undefined) continue;
    const recipe = recipeFor(comfy.files, model);
    if (!recipe) throw new UserError(`art.json, "${name}": ${model ? `ComfyUI has no model "${model}"` : "ComfyUI has no model that is taken by itself"}. Checkpoints: ${comfy.files.checkpoints.join(", ") || "none"}.`);
    recipes.set(name, recipe);
  }
  let cutter = cut;
  if (toCut.length > 0 && !cutter) {
    const program = findRembg();
    if (!program) throw new UserError("rembg was not found, and some pictures need to be cut out. See: github.com/danielgatis/rembg");
    cutter = cutWith(program);
  }
  let vectors = vectorise;
  if (toShape.length > 0 && !vectors) {
    const inkscape = findInkscape();
    if (!inkscape) throw new UserError("Inkscape was not found, and some pictures need it. It is free: inkscape.org. If it is installed, set INKSCAPE to its program file.");
    if (Number.parseFloat(inkscape.version) < 1.3) throw new UserError(`Inkscape ${inkscape.version} is too old. This needs 1.3 or later.`);
    vectors = vectoriseWith(inkscape.file);
  }
  if (comfy) log(comfy.about);

  for (const folder of ["art", "public/art"]) mkdirSync(path.join(directory, folder), { recursive: true });
  let left = toPaint.length;
  try {
    for (const job of jobs) {
      const [plain, cutFile, final] = [painted(job), picture(job), finished(job)];
      const part = `${final}.part.png`;
      const isNew = !existsSync(final);
      try {
        if (toPaint.includes(job) && comfy) {
          const recipe = recipes.get(job.name);
          const [width, height] = (recipe?.sizes ?? { landscape: [1920, 1088], reel: [1088, 1920], square: [1440, 1440] })[job.shape] as [number, number];
          const order: PictureOrder = { prompt: job.prompt ?? "", avoid: job.avoid ?? "", width, height, seed: parseInt(job.key, 16) };
          if (recipe?.note) log(`  ${job.name}: ${recipe.name}. ${recipe.note}`);
          const started = performance.now();
          const raw = `${plain}.raw`;
          try {
            writeFileSync(raw, await comfy.make(recipe ? recipe.build(order) : fillWorkflow(job.workflowFile, order)));
            // Always PNG, and without the workflow that ComfyUI writes into its files.
            await ffmpeg(["-i", raw, "-frames:v", "1", "-map_metadata", "-1", part]);
            renameSync(part, plain);
          } finally {
            rmSync(raw, { force: true });
          }
          const seconds = (performance.now() - started) / 1000;
          left -= 1;
          log(`  ${job.name}: ${width}x${height}, ${seconds.toFixed(0)}s${left > 0 ? `. ${left} more: ${spokenTime(seconds * left)}` : ""}`);
        }
        if (toCut.includes(job) && job.cutout && cutter) {
          const warning = await cutAndTrim(cutter, job.from ?? plain, part, job.cutout);
          renameSync(part, cutFile);
          if (warning) log(`  WARNING ${job.name}: ${warning}.`);
        }
        if (toShape.includes(job) && vectors) {
          const source = job.cutout || !job.from ? cutFile : job.from;
          const { art, notes } = job.trace === undefined ? await vectors.convert(source) : await vectors.trace(source, job.trace);
          await vectors.look(art, final.replace(/\.json$/, ".png"));
          writeFileSync(final, JSON.stringify(art));
          for (const note of notes) log(`  WARNING ${job.name}: ${note}.`);
        }
      } finally {
        rmSync(part, { force: true });
      }
      if (isShapes(job)) {
        const { shapes, ...size } = JSON.parse(readFileSync(final, "utf8")) as ShapeArt;
        copyFileSync(final, path.join(directory, "art", `${job.name}.json`));
        writeFileSync(path.join(directory, "public/art", `${job.name}.svg`), svgOf({ ...size, shapes }));
        log(`  import ${job.name.replaceAll(/-(.)/g, (_, letter: string) => letter.toUpperCase())} from "../art/${job.name}.json": ${size.width}x${size.height}, back to front ${shapes.map(({ fill }, i) => `${i} ${fill}`).slice(0, 40).join(", ")}`);
        if (isNew) {
          result.made += 1;
          result.missing -= 1;
          result.look.push(final.replace(/\.json$/, ".png"));
        }
        continue;
      }
      const file = path.join(directory, "public/art", `${job.name}.png`);
      copyFileSync(final, file);
      if (isNew) {
        result.made += 1;
        result.missing -= 1;
        result.look.push(file);
      }
      log(`  asset("art/${job.name}.png")`);
    }
  } finally {
    await comfy?.release();
  }
  return result;
};
