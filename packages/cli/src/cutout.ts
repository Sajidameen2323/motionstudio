import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { readAlpha, trimPicture } from "./media.ts";
import { UserError } from "./paths.ts";

/**
 * Always named: without a model rembg takes one that needs a paid licence for commercial use, and it also knows two that send the
 * picture to a company. These run here. The first two are Apache-2.0, the last is MIT.
 */
export const CUTTERS = { thing: "isnet-general-use", anime: "isnet-anime", person: "birefnet-portrait" } as const;
export type Cutter = keyof typeof CUTTERS;

/** The program rembg: the environment variable REMBG, the PATH, an environment of its own in `~/.rembg/venv`, or the place where pipx and uv put it. */
export const findRembg = (): string | undefined => {
  // The first start after an installation took 49 seconds, later ones 2.
  const starts = (file: string) => spawnSync(file, ["--help"], { stdio: "ignore", windowsHide: true, timeout: 180_000 }).status === 0;
  const chosen = process.env.REMBG?.trim();
  if (chosen) {
    if (starts(chosen)) return chosen;
    throw new UserError(`REMBG is "${chosen}", which does not start. Set it to the program file of rembg.`);
  }
  const windows = process.platform === "win32";
  const local = [path.join(homedir(), ".rembg/venv", windows ? "Scripts" : "bin"), path.join(homedir(), ".local/bin")].map((folder) => path.join(folder, windows ? "rembg.exe" : "rembg"));
  return ["rembg", ...local.filter((file) => existsSync(file))].find(starts);
};

/** `-dc` takes the colour of the old background out of soft edges, which would be a dark rim on a light one. */
const runRembg = (program: string, model: string, input: string, output: string) => new Promise<void>((resolve, reject) => {
  const child = spawn(program, ["i", "-m", model, "-dc", input, output], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
  let said = "";
  child.stderr.on("data", (chunk: Buffer) => (said = (said + chunk.toString()).slice(-3000)));
  child.on("error", reject);
  child.on("close", (code) => (code === 0 && existsSync(output) ? resolve() : reject(new UserError(`rembg failed: ${said.trim().split("\n").slice(-4).join(" ") || `code ${code}`}`))));
});

export interface Subject { x: number; y: number; width: number; height: number; share: number }

const SOLID = 128;
/**
 * Keeps the subject and its soft edge, and clears what the cut left lying around: pale smudges of a wall, a piece of a shelf.
 * One such smudge would make the picture taller, and the figure would float above its floor.
 */
export const keepSubject = (alpha: Uint8Array, width: number): { alpha: Uint8Array; subject: Subject } | null => {
  const height = alpha.length / width;
  const neighbours = (i: number) => {
    const x = i % width;
    return [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width].filter((n) => n >= 0 && n < alpha.length);
  };
  const piece = new Int32Array(alpha.length).fill(-1);
  const pieces: { size: number; left: number; right: number; top: number; bottom: number }[] = [];
  const queue = new Int32Array(alpha.length);
  for (let start = 0; start < alpha.length; start++) {
    if ((alpha[start] ?? 0) < SOLID || piece[start] !== -1) continue;
    const found = { size: 0, left: width, right: 0, top: height, bottom: 0 };
    let [head, tail] = [0, 1];
    queue[0] = start;
    piece[start] = pieces.length;
    while (head < tail) {
      const i = queue[head++] ?? 0;
      const [x, y] = [i % width, Math.floor(i / width)];
      found.size++;
      [found.left, found.right, found.top, found.bottom] = [Math.min(found.left, x), Math.max(found.right, x), Math.min(found.top, y), Math.max(found.bottom, y)];
      for (const n of neighbours(i)) {
        if ((alpha[n] ?? 0) < SOLID || piece[n] !== -1) continue;
        piece[n] = pieces.length;
        queue[tail++] = n;
      }
    }
    pieces.push(found);
  }
  if (pieces.length === 0) return null;
  const largest = Math.max(...pieces.map(({ size }) => size));
  const main = pieces.filter(({ size }) => size >= largest * 0.1);
  const near = Math.ceil(Math.max(width, height) * 0.03);
  // A loose lock of hair or a spark beside the head is small, but belongs to it.
  const kept = pieces.map((one) => one.size >= largest * 0.1 || main.some((big) => one.left >= big.left - near && one.right <= big.right + near && one.top >= big.top - near && one.bottom <= big.bottom + near));

  const clean = new Uint8Array(alpha.length);
  const distance = new Int32Array(alpha.length).fill(-1);
  const edge = Math.ceil(Math.max(width, height) * 0.015);
  let [head, tail] = [0, 0];
  for (let i = 0; i < alpha.length; i++) {
    if (!kept[piece[i] ?? -1]) continue;
    distance[i] = 0;
    queue[tail++] = i;
  }
  let [left, top, right, bottom, seen] = [width, height, 0, 0, 0];
  while (head < tail) {
    const i = queue[head++] ?? 0;
    const [far, value] = [distance[i] ?? 0, alpha[i] ?? 0];
    clean[i] = value;
    if (value >= SOLID) {
      const [x, y] = [i % width, Math.floor(i / width)];
      [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
      seen++;
    }
    if (far >= edge) continue;
    for (const n of neighbours(i)) {
      if (distance[n] !== -1 || (alpha[n] ?? 0) === 0 || piece[n] !== -1) continue;
      distance[n] = far + 1;
      queue[tail++] = n;
    }
  }
  return { alpha: clean, subject: { x: left, y: top, width: right - left + 1, height: bottom - top + 1, share: seen / alpha.length } };
};

export type CutOut = (input: string, output: string, cutter: Cutter) => Promise<void>;
export const cutWith = (program: string): CutOut => (input, output, cutter) => runRembg(program, CUTTERS[cutter], input, output);

/** Cuts and trims, so that the lower edge of the file is where the figure stands, as `Plate` expects. Returns a warning if the cut looks wrong. */
export const cutAndTrim = async (cut: CutOut, input: string, output: string, cutter: Cutter): Promise<string | undefined> => {
  await cut(input, output, cutter);
  const { alpha, width } = await readAlpha(output);
  const kept = keepSubject(alpha, width);
  if (!kept) throw new UserError("Nothing was left after cutting out. Use a picture whose subject stands clear of a plain background.");
  await trimPicture(output, kept.alpha, kept.subject);
  if (kept.subject.share > 0.97) return "almost nothing was cut away. Look at it";
  return kept.subject.share < 0.02 ? "almost nothing was left. Look at it" : undefined;
};
