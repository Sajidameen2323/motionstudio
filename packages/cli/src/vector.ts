import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { getBoundingBox, parsePath, reduceInstructions, type ReducedInstruction } from "@remotion/paths";
import type { ShapeArt } from "../../engine/src/objects/artwork.tsx";
import { assign, backgroundOf, paletteOf } from "./colours.ts";
import { pictureSize, readPixels, writePicture } from "./media.ts";
import { UserError } from "./paths.ts";

/** The longer side of finished art. Its numbers have one decimal, which is finer than a pixel of a 4K video. */
const SIDE = 1000;
/** The longer side while tracing: small logos get smooth curves, large pictures stay quick. */
const TRACED_AT = 1600;
export const MOST_COLOURS = 32;

/** Inkscape 1.3 or later: the environment variable INKSCAPE, the PATH, or where it was installed. */
export const findInkscape = (): { file: string; version: string } | undefined => {
  const version = (file: string) => /Inkscape (\d+\.\d+(?:\.\d+)?)/.exec(spawnSync(file, ["--version"], { encoding: "utf8", windowsHide: true, timeout: 120_000 }).stdout ?? "")?.[1];
  const chosen = process.env.INKSCAPE?.trim();
  if (chosen) {
    const found = version(chosen);
    if (found) return { file: chosen, version: found };
    throw new UserError(`INKSCAPE is "${chosen}", which does not start. Set it to the program file of Inkscape.`);
  }
  const candidates = process.platform === "win32" ? ["inkscape.com", ...["HKLM", "HKCU"].flatMap((root) => {
    // It can be on any drive, and only Windows knows which.
    const { stdout } = spawnSync("reg", ["query", `${root}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall`, "/s", "/v", "InstallLocation"], { encoding: "utf8", windowsHide: true });
    return [...(stdout ?? "").matchAll(/InstallLocation\s+REG_SZ\s+(.*inkscape.*?)\s*$/gim)].map(([, folder = ""]) => path.join(folder.replaceAll('"', ""), "bin/inkscape.com"));
  }), path.join(process.env.ProgramFiles ?? "C:/Program Files", "Inkscape/bin/inkscape.com")] : ["inkscape", "/Applications/Inkscape.app/Contents/MacOS/inkscape"];
  for (const file of candidates) {
    if (path.isAbsolute(file) && !existsSync(file)) continue;
    const found = version(file);
    if (found) return { file, version: found };
  }
  return undefined;
};

/** Runs actions on a file. In its folder and with plain names, because ":" and ";" separate actions. */
const act = (program: string, folder: string, input: string, actions: string[]) => new Promise<void>((resolve, reject) => {
  const child = spawn(program, [input, `--actions=${actions.join(";")}`], { cwd: folder, stdio: ["ignore", "ignore", "pipe"], windowsHide: true, timeout: 300_000 });
  let said = "";
  child.stderr.on("data", (chunk: Buffer) => (said = (said + chunk.toString()).slice(-2000)));
  child.on("error", reject);
  child.on("close", (code) => (code === 0 ? resolve() : reject(new UserError(`Inkscape failed: ${said.trim().split("\n").at(-1) ?? `code ${code}`}`))));
});

type Matrix = [number, number, number, number, number, number];
const times = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
const matrixOf = (text: string): Matrix => {
  let result: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name = "", list = ""] of text.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const [a = 0, b, c, d = 0, e = 0, f = 0] = list.trim().split(/[\s,]+/).map(Number);
    const turn = (a * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const next: Matrix | undefined = name === "matrix" ? [a, b ?? 0, c ?? 0, d, e, f] : name === "translate" ? [1, 0, 0, 1, a, b ?? 0] : name === "scale" ? [a, 0, 0, b ?? a, 0, 0]
      : name === "rotate" ? times(times([1, 0, 0, 1, b ?? 0, c ?? 0], [cos, sin, -sin, cos, 0, 0]), [1, 0, 0, 1, -(b ?? 0), -(c ?? 0)])
      : name === "skewX" ? [1, 0, Math.tan(turn), 1, 0, 0] : name === "skewY" ? [1, Math.tan(turn), 0, 1, 0, 0] : undefined;
    if (next) result = times(result, next);
  }
  return result;
};

interface Piece { fill: string; steps: ReducedInstruction[] }
const move = (steps: readonly ReducedInstruction[], [a, b, c, d, e, f]: Matrix): ReducedInstruction[] => {
  const at = (x: number, y: number): [number, number] => [a * x + c * y + e, b * x + d * y + f];
  return steps.map((step) => {
    if (step.type === "Z") return step;
    const [x, y] = at(step.x, step.y);
    if (step.type !== "C") return { ...step, x, y };
    const [[cp1x, cp1y], [cp2x, cp2y]] = [at(step.cp1x, step.cp1y), at(step.cp2x, step.cp2y)];
    return { ...step, cp1x, cp1y, cp2x, cp2y, x, y };
  });
};
const write = (steps: readonly ReducedInstruction[]): string => {
  const n = (value: number) => String(Math.round(value * 10) / 10);
  return steps.map((step) => (step.type === "Z" ? "Z" : step.type === "C" ? `C ${[step.cp1x, step.cp1y, step.cp2x, step.cp2y, step.x, step.y].map(n).join(" ")}` : `${step.type} ${n(step.x)} ${n(step.y)}`)).join(" ");
};

const attributesOf = (text: string) => Object.fromEntries([...text.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name = "", a, b]) => [name, a ?? b ?? ""]));
const rulesOf = (text: string) => Object.fromEntries(text.split(";").map((rule) => rule.split(":").map((part) => part.trim())).filter((rule) => rule.length === 2)) as Record<string, string>;
const HIDDEN = new Set(["defs", "clipPath", "mask", "symbol", "pattern", "marker", "metadata"]);

/** The filled shapes of an SVG that Inkscape has written, back to front, with every group's place and colour worked in. */
export const piecesOf = (svg: string): { pieces: Piece[]; notes: string[] } => {
  const notes = new Set<string>();
  const classes = new Map<string, Record<string, string>>();
  for (const [, css = ""] of svg.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    for (const [, names = "", body = ""] of css.replaceAll(/<!\[CDATA\[|\]\]>|\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^}]*)\}/g)) for (const name of names.split(",")) classes.set(name.trim(), { ...classes.get(name.trim()), ...rulesOf(body) });
  }
  const gradients = new Map<string, string>();
  for (const [, , head = "", body = ""] of svg.matchAll(/<(linear|radial)Gradient([^>]*[^/])>([\s\S]*?)<\/\1Gradient>/g)) {
    const stop = attributesOf(/<stop([^>]*)>/.exec(body)?.[1] ?? "");
    const colour = rulesOf(stop.style ?? "")["stop-color"] ?? stop["stop-color"];
    const { id } = attributesOf(head);
    if (id && colour) gradients.set(id, colour);
  }
  const linked = (id: string): string | undefined => {
    const own = gradients.get(id);
    const next = own ? undefined : attributesOf(new RegExp(`<(?:linear|radial)Gradient[^>]*\\bid="${id.replaceAll(/[^\w-]/g, ".")}"[^>]*>`).exec(svg)?.[0] ?? "")["xlink:href"];
    return own ?? (next ? gradients.get(next.slice(1)) : undefined);
  };

  const pieces: Piece[] = [];
  interface State { tag: string; matrix: Matrix; fill: string; hidden: boolean }
  const open: State[] = [{ tag: "", matrix: [1, 0, 0, 1, 0, 0], fill: "#000000", hidden: false }];
  for (const [, closing, tag = "", inside = ""] of svg.replaceAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>/g, "").matchAll(/<(\/?)([\w:-]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    if (closing) {
      if (open.length > 1 && open.at(-1)?.tag === tag) open.pop();
      continue;
    }
    const parent = open.at(-1) as State;
    const attributes = attributesOf(inside);
    const look = { ...attributes, ...classes.get(tag), ...Object.assign({}, ...(attributes.class ?? "").split(/\s+/).map((name) => classes.get(`.${name}`))), ...classes.get(`#${attributes.id ?? ""}`), ...rulesOf(attributes.style ?? "") } as Record<string, string>;
    const own: State = {
      tag, matrix: times(parent.matrix, matrixOf(attributes.transform ?? "")),
      fill: look.fill === undefined || look.fill === "inherit" ? parent.fill : look.fill,
      hidden: parent.hidden || HIDDEN.has(tag) || look.display === "none" || look.visibility === "hidden" || Number(look.opacity ?? 1) === 0,
    };
    if (!inside.endsWith("/")) open.push(own);
    if (own.hidden) continue;
    if (look["clip-path"]?.startsWith("url") || look.mask?.startsWith("url")) notes.add("it uses clipping or masks, which are left out");
    if (tag === "image") notes.add("it contains a photo or picture, which is left out");
    const number = (name: string) => Number.parseFloat(attributes[name] ?? "0") || 0;
    const [cx, cy, rx, ry] = [number("cx"), number("cy"), number(attributes.r ? "r" : "rx"), number(attributes.r ? "r" : "ry")];
    const [x, y, w, h] = [number("x"), number("y"), number("width"), number("height")];
    const d = tag === "path" ? attributes.d : tag === "circle" || tag === "ellipse" ? `M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 0 1 ${cx - rx} ${cy} Z`
      : tag === "rect" ? `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z` : tag === "polygon" ? `M ${attributes.points} Z` : undefined;
    if (!d || own.fill === "none" || own.fill === "transparent") continue;
    let { fill } = own;
    const id = /^url\(["']?#([^"')]+)/.exec(fill)?.[1];
    if (id) {
      fill = linked(id) ?? "#808080";
      notes.add("colour gradients became one colour");
    }
    // Several places share one colour in an SVG that says nothing: "currentColor" is black then.
    if (/currentcolor/i.test(fill)) fill = "#000000";
    pieces.push({ fill, steps: move(reduceInstructions(parsePath(d)), own.matrix) });
  }
  return { pieces, notes: [...notes] };
};

/** Moves art to 0,0 and gives its longer side 1000 units, so that every picture is placed in the same way. */
export const toArt = (pieces: readonly Piece[]): ShapeArt => {
  const seen = pieces.filter(({ steps }) => steps.length > 1);
  if (seen.length === 0) throw new UserError("Nothing was left to draw. Use a picture with clear shapes, or an SVG with filled ones.");
  const boxes = seen.map(({ steps }) => getBoundingBox(write(move(steps, [1000, 0, 0, 1000, 0, 0]))));
  const [left, top] = [Math.min(...boxes.map(({ x1 }) => x1)) / 1000, Math.min(...boxes.map(({ y1 }) => y1)) / 1000];
  const [width, height] = [Math.max(...boxes.map(({ x2 }) => x2)) / 1000 - left, Math.max(...boxes.map(({ y2 }) => y2)) / 1000 - top];
  const scale = SIDE / Math.max(width, height);
  const round = (value: number) => Math.round(value * scale * 10) / 10;
  return { width: round(width), height: round(height), shapes: seen.map(({ fill, steps }) => ({ fill, d: write(move(steps, [scale, 0, 0, scale, -left * scale, -top * scale])) })) };
};

export const svgOf = ({ width, height, shapes }: ShapeArt): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n${shapes.map(({ d, fill }) => `<path fill="${fill}" stroke="${fill}" stroke-width="0.8" stroke-linejoin="round" d="${d}"/>`).join("\n")}\n</svg>\n`;

/** Colours that Inkscape cannot take for each other. The picture's own come back afterwards. */
const STAND_INS = [...[16, 80, 144, 208].flatMap((r) => [16, 80, 144, 208].flatMap((g) => [32, 176].map((b): [number, number, number] => [r, g, b])))];

export interface Vectors { art: ShapeArt; notes: string[] }
export interface Vectorise {
  /** Turns a picture into flat shapes, one for each colour. */
  trace: (picture: string, colours: number) => Promise<Vectors>;
  /** Turns everything in an SVG into filled shapes: letters, lines, copies and groups. */
  convert: (svg: string) => Promise<Vectors>;
  /** Draws the result, to be looked at. */
  look: (art: ShapeArt, output: string) => Promise<void>;
}

export const vectoriseWith = (program: string): Vectorise => {
  const inFolder = async <T>(use: (folder: string) => Promise<T>): Promise<T> => {
    const folder = mkdtempSync(path.join(os.tmpdir(), "motionstudio-vector-"));
    try {
      return await use(folder);
    } finally {
      rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  };
  const read = (folder: string) => {
    const file = path.join(folder, "made.svg");
    if (!existsSync(file)) throw new UserError("Inkscape wrote nothing. Open the file in Inkscape to see whether it is whole.");
    return piecesOf(readFileSync(file, "utf8"));
  };
  const save = ["export-plain-svg", "export-filename:made.svg", "export-do"];
  return {
    trace: (picture, colours) => inFolder(async (folder) => {
      const { width, height } = await pictureSize(picture);
      const [own, larger] = [Math.min(TRACED_AT, Math.max(width, height)), Math.min(TRACED_AT, Math.max(width, height) * 4)];
      // Enlarging makes new colours along the edges. So the colours are those of the picture at its own size.
      const plain = await readPixels(picture, own);
      const palette = paletteOf(plain, backgroundOf(plain), colours);
      const pixels = larger === own ? plain : await readPixels(picture, larger);
      const numbers = assign(pixels, backgroundOf(pixels), palette, Math.ceil((larger / own) * 1.5) + 1);
      const used = [...new Set(numbers)].toSorted((a, b) => a - b);
      if (palette.length === 0 || used.every((number) => number === 255)) throw new UserError("Nothing can be traced here: there are no even areas of colour. Tracing is for logos, icons and flat drawings.");
      const standIn = (number: number) => STAND_INS[number === 255 ? STAND_INS.length - 1 : number] ?? [0, 0, 0];
      const flat = new Uint8Array(numbers.length * 3);
      numbers.forEach((number, i) => flat.set(standIn(number), i * 3));
      await writePicture(flat, pixels.width, pixels.height, path.join(folder, "flat.png"));
      const steps = "false,false,false,12,1,0.2"; // Not smoothed, not stacked, nothing removed. Specks below 12 pixels go.
      // Exactly as many scans as there are colours: with one more, Inkscape leaves colours out without a word.
      await act(program, folder, "flat.png", ["select-by-element:image", `object-trace:${used.length},${steps}`, "select-clear", "select-by-element:image", "delete", ...save]);
      const { pieces } = read(folder);
      const made: Piece[] = [];
      const found = new Set<number>();
      for (const { fill, steps } of pieces) {
        const rgb = [1, 3, 5].map((at) => Number.parseInt(fill.slice(at, at + 2), 16));
        const number = used.reduce((best, one) => {
          const gap = (index: number) => standIn(index).reduce((sum, value, k) => sum + Math.abs(value - (rgb[k] ?? 0)), 0);
          return gap(one) < gap(best) ? one : best;
        });
        found.add(number);
        if (number !== 255) made.push({ fill: `#${(palette[number] ?? [0, 0, 0]).map((value) => value.toString(16).padStart(2, "0")).join("")}`, steps });
      }
      // Specks are left out on purpose. A colour that covers something is not.
      const lost = used.filter((number) => number !== 255 && !found.has(number) && numbers.reduce((sum, one) => sum + (one === number ? 1 : 0), 0) > numbers.length * 0.001);
      if (lost.length > 0) throw new UserError(`Inkscape left out ${lost.length} of ${palette.length} colours. Try another number for \`trace\`.`);
      const art = toArt(made);
      const size = art.shapes.reduce((sum, { d }) => sum + d.length, 0);
      return { art, notes: size > 400_000 ? ["the picture has very many small shapes, so it renders slowly. Tracing is for logos, icons and flat drawings"] : [] };
    }),
    convert: (svg) => inFolder(async (folder) => {
      copyFileSync(svg, path.join(folder, "logo.svg"));
      await act(program, folder, "logo.svg", ["select-all:all", "object-unlink-clones", "select-all:all", "object-to-path", "select-all:all", "object-stroke-to-path", "export-text-to-path", ...save]);
      const { pieces, notes } = read(folder);
      return { art: toArt(pieces), notes };
    }),
    look: (art, output) => inFolder(async (folder) => {
      writeFileSync(path.join(folder, "art.svg"), svgOf(art));
      await act(program, folder, "art.svg", ["export-background:#c8c8c8", "export-background-opacity:1", "export-type:png", "export-filename:look.png", "export-do"]);
      copyFileSync(path.join(folder, "look.png"), output);
    }),
  };
};
