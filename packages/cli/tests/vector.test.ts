import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShapeArt } from "../../engine/src/objects/artwork.tsx";
import { artJobs, makeArt } from "../src/art.ts";
import { assign, backgroundOf, paletteOf, type Pixels } from "../src/colours.ts";
import { allowTool } from "../src/settings.ts";
import { findInkscape, piecesOf, svgOf, toArt, vectoriseWith } from "../src/vector.ts";

let directory = "";
beforeEach(() => { directory = mkdtempSync(path.join(os.tmpdir(), "motionstudio-vector-test-")); });
afterEach(() => { vi.unstubAllEnvs(); rmSync(directory, { recursive: true, force: true }); });

type Rgb = [number, number, number];
const [WHITE, RED, BLUE]: [Rgb, Rgb, Rgb] = [[255, 255, 255], [230, 20, 30], [20, 40, 200]];
const picture = (size: number, colourAt: (x: number, y: number) => Rgb): Pixels => {
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) data.set(colourAt(i % size, Math.floor(i / size)), i * 4);
  return { data, width: size, height: size };
};
const within = (x: number, y: number, from: number, to: number) => x >= from && x < to && y >= from && y < to;

describe("colours", () => {
  it("leaves out the background, but not the same colour inside, and gives no edge a colour of its own", () => {
    const pink: Rgb = [242, 138, 142];
    const pixels = picture(60, (x, y) => (within(x, y, 25, 35) ? WHITE : within(x, y, 11, 49) ? RED : within(x, y, 10, 50) ? pink : WHITE));
    const outside = backgroundOf(pixels);
    expect([outside[0], outside[30 * 60 + 30]]).toEqual([1, 0]);
    const palette = paletteOf(pixels, outside, 6);
    expect(palette.toSorted((a, b) => a[1] - b[1])).toEqual([RED, WHITE]);
    const numbers = assign(pixels, outside, palette);
    expect(palette[numbers[30 * 60 + 30] ?? 9]).toEqual(WHITE);
    expect(palette[numbers[12 * 60 + 30] ?? 9]).toEqual(RED);
    for (let i = 0; i < numbers.length; i++) if (numbers[i] !== 255 && palette[numbers[i] ?? 9]?.[1] === 255) expect(within(i % 60, Math.floor(i / 60), 25, 35)).toBe(true);
  });

  it("keeps a thin outline against the background", () => {
    const pixels = picture(60, (x, y) => (within(x, y, 12, 48) ? RED : within(x, y, 10, 50) ? BLUE : WHITE));
    const numbers = assign(pixels, backgroundOf(pixels), [RED, BLUE]);
    expect([...numbers.slice(30 * 60 + 9, 30 * 60 + 13)]).toEqual([255, 1, 1, 0]);
  });

  it("keeps a small strong colour when there are few to give", () => {
    const greens = (x: number): Rgb => [90, 160 + Math.floor(x / 10) * 6, 90];
    expect(paletteOf(picture(60, (x, y) => (within(x, y, 4, 9) ? RED : greens(x))), new Uint8Array(3600), 2)).toContainEqual(RED);
  });
});

it("reads the shapes of an SVG with places, classes and gradients, and says what it left out", () => {
  const { pieces, notes } = piecesOf(`<svg viewBox="0 0 9 9"><style>.a, .b{fill:#e63946}</style><defs><linearGradient id="g"><stop style="stop-color:#123456"/></linearGradient><path d="M0 0H9V9Z"/></defs>
    <g transform="translate(10 20)" fill="teal"><g transform="scale(2)"><path d="M 0,0 h 5 v 5 z"/></g><path class="b" d="M0 0H1V1Z"/><path fill="none" d="M0 0H1V1Z"/></g>
    <circle cx="5" cy="5" r="2" style="fill:url(#g)"/><g style="display:none"><path d="M0 0H1V1Z"/></g><image href="a.png"/><path transform="rotate(90)" d="M 0 0 L 1 0 L 1 1 Z"/></svg>`);
  expect(pieces.map(({ fill }) => fill)).toEqual(["teal", "#e63946", "#123456", "#000000"]);
  expect(pieces[0]?.steps.slice(0, 3)).toMatchObject([{ x: 10, y: 20 }, { x: 20, y: 20 }, { x: 20, y: 30 }]);
  expect(pieces[3]?.steps[1]).toMatchObject({ type: "L", x: expect.closeTo(0) as number, y: expect.closeTo(1) as number });
  expect(notes).toEqual(["colour gradients became one colour", "it contains a photo or picture, which is left out"]);
  const art = toArt(pieces.slice(0, 1));
  expect(art).toEqual({ width: 1000, height: 1000, shapes: [{ fill: "teal", d: "M 0 0 L 1000 0 L 1000 1000 Z" }] });
  expect(() => toArt([])).toThrow("clear shapes");
});

describe("art.json", () => {
  const art: ShapeArt = { width: 1000, height: 500, shapes: [{ d: "M 0 0 L 1000 0 L 1000 500 Z", fill: "#ff0000" }] };
  const wish = (wishes: unknown) => { writeFileSync(path.join(directory, "art.json"), JSON.stringify(wishes)); };

  it("explains what is wrong with a wish for shapes", () => {
    writeFileSync(path.join(directory, "a.svg"), svgOf(art));
    writeFileSync(path.join(directory, "a.png"), "");
    expect(() => artJobs({ a: { from: "a.svg", trace: 4 } }, directory)).toThrow("has shapes already");
    expect(() => artJobs({ a: { from: "a.png" } }, directory)).toThrow("`cutout` or `trace`");
    expect(() => artJobs({ a: { from: "a.png", trace: 1 } }, directory)).toThrow("from 2 to 32");
  });

  it("makes shapes once, and only with the user's permission", async () => {
    writeFileSync(path.join(directory, "project.json"), "{}");
    writeFileSync(path.join(directory, "logo.svg"), svgOf(art));
    wish({ "my-logo": { from: "logo.svg" } });
    const convert = vi.fn(() => Promise.resolve({ art, notes: ["a note"] }));
    const vectorise = { convert, trace: vi.fn(), look: (_: ShapeArt, output: string) => { writeFileSync(output, ""); return Promise.resolve(); } };
    const said: string[] = [];
    const run = () => makeArt(directory, { vectorise, log: (line) => said.push(line) });
    await expect(run()).rejects.toThrow("Inkscape needs the user's permission");
    allowTool(directory, "inkscape", true);
    expect(await run()).toMatchObject({ made: 1, missing: 0 });
    expect(await run()).toMatchObject({ made: 0, reused: 1 });
    expect(convert).toHaveBeenCalledTimes(1);
    expect(JSON.parse(readFileSync(path.join(directory, "art/my-logo.json"), "utf8"))).toEqual(art);
    expect(existsSync(path.join(directory, "public/art/my-logo.svg"))).toBe(true);
    expect(said.join("\n")).toContain('import myLogo from "../art/my-logo.json"');
    expect(said.join("\n")).toContain("a note");
  });
});

const inkscape = findInkscape();
describe.skipIf(!inkscape)("Inkscape itself", () => {
  it("traces every colour, and turns letters, lines and copies into shapes", { timeout: 120_000 }, async () => {
    const [png, svg] = [path.join(directory, "a.png"), path.join(directory, "a.svg")];
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=white:s=200x200", "-vf", "drawbox=40:40:120:120:0xE6141E:fill,drawbox=60:60:30:30:0x1428C8:fill,drawbox=110:110:30:30:white:fill", "-frames:v", "1", png]);
    writeFileSync(svg, '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 50"><defs><circle id="c" r="3" fill="#ff0"/></defs><use xlink:href="#c" x="70" y="30"/><path d="M 5 40 H 50" stroke="#00f" stroke-width="4"/><text x="5" y="25" font-size="14" fill="#111">Hey</text></svg>');
    const { trace, convert } = vectoriseWith(inkscape?.file ?? "");
    const [traced, converted] = await Promise.all([trace(png, 5), convert(svg)]);
    const near = (fill: string, [r, g, b]: Rgb) => [r, g, b].every((value, i) => Math.abs(Number.parseInt(fill.slice(1 + i * 2, 3 + i * 2), 16) - value) < 8);
    expect(traced.art.width / traced.art.height).toBeCloseTo(1, 2);
    expect(traced.art.shapes).toHaveLength(3);
    for (const colour of [WHITE, RED, BLUE]) expect(traced.art.shapes.some(({ fill }) => near(fill, colour))).toBe(true);
    expect(converted.art.shapes.map(({ fill }) => fill)).toEqual(expect.arrayContaining(["#ffff00", "#0000ff", "#111111"]));
  });
});
