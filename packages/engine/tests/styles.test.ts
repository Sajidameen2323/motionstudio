import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defineVideo, extendStyle, isoPointAt, presets, styles, type PresetName, type VideoInput } from "../src/index";
import { ticksOf } from "../src/charts/chart";
import { tonesOf } from "../src/environments/light";
import { brightness } from "../src/core/color";

const video = (input: Partial<VideoInput>) =>
  defineVideo({ id: "demo", scenes: [{ id: "one", seconds: 3, component: () => null }], ...input });

/** WCAG contrast of two colours. */
const contrast = (a: string, b: string) => {
  const light = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce((sum, share, i) => {
      const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return sum + share * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
  const [high = 0, low = 0] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

describe("styles", () => {
  it("has eleven, each named after its key, with readable text", () => {
    expect(Object.keys(styles)).toHaveLength(11);
    for (const [name, style] of Object.entries(styles)) {
      expect(style.id).toBe(name);
      expect(contrast(style.palette.ink, style.palette.background), name).toBeGreaterThan(5);
      expect(style.type.fonts.map(({ family }) => family)).toContain(style.type.display);
      // Characters are drawn with dark lines, so a style with light text must say which.
      if (brightness(style.palette.ink) > 120) expect(brightness(style.palette.line ?? "#FFFFFF"), name).toBeLessThan(60);
    }
  });

  it("looks different in every style: no two share a background, headline font or accent", () => {
    for (const pick of [
      (s: (typeof styles)[keyof typeof styles]) => s.palette.background, (s: (typeof styles)[keyof typeof styles]) => s.palette.accent,
    ]) expect(new Set(Object.values(styles).map(pick)).size).toBe(11);
    expect(new Set(Object.values(styles).map((s) => s.type.display)).size).toBe(11);
  });

  it("extends medium, scenery and backdrop", () => {
    const own = extendStyle("cartoon", { medium: { texture: "paper" }, backdrop: { pattern: "rays", strength: 0.1 } });
    expect(own.medium).toEqual({ ...styles.cartoon.medium, texture: "paper" });
    expect(own.backdrop?.pattern).toBe("rays");
    expect(extendStyle("isometric", { backdrop: null }).backdrop).toBeNull();
    expect(extendStyle("isometric", {}).backdrop?.pattern).toBe("isometric");
  });

  it("pulls places towards the style, and leaves them alone at 0", () => {
    const plain = tonesOf("day", "clear");
    expect(tonesOf("day", "clear", { shade: "#FF0000", amount: 0 }).sky).toEqual(plain.sky);
    expect(tonesOf("day", "clear", { shade: "#FF0000", amount: 1 }).tone("#123456")).toBe("#ff0000");
  });
});

describe("presets", () => {
  it("fills in everything that the video leaves open", () => {
    for (const name of Object.keys(presets) as PresetName[]) {
      const { plan, style } = video({ preset: name });
      expect(style.id).toBe(presets[name].style);
      expect(plan).toMatchObject({ captions: presets[name].captions, music: presets[name].music, voices: { narrator: presets[name].narrator } });
    }
  });

  it("gives way to what the video says", () => {
    const { plan, style } = video({ preset: "comedy", style: "kinetic", captions: false, music: false, voices: { narrator: { kokoro: "af_heart" } } });
    expect(style.id).toBe("kinetic");
    expect(plan).toMatchObject({ captions: false, music: null, voices: { narrator: { kokoro: "af_heart" } } });
  });

  it("uses its own transition and pause, and warns about long scenes", () => {
    const scenes: VideoInput["scenes"] = [
      { id: "one", seconds: "narration", narration: "Hello there.", component: () => null },
      { id: "two", seconds: 40, component: () => null },
    ];
    const [slow, quick] = [video({ preset: "documentary", scenes }).plan, video({ preset: "comedy", scenes }).plan];
    expect(slow.scenes[0]?.transitionOut?.type).toBe("fade");
    expect(quick.scenes[0]?.transitionOut).toBeNull();
    expect(slow.scenes[0]?.durationInFrames).toBeGreaterThan(quick.scenes[0]?.durationInFrames ?? Infinity);
    expect(quick.warnings.join()).toContain("split it");
  });

  it("needs a preset or a style", () => {
    expect(() => video({})).toThrow("needs a `preset` or a `style`");
    expect(() => video({ preset: "horror" as PresetName })).toThrow("Valid: comedy");
  });
});

describe("charts and blocks", () => {
  it("chooses clean axis steps that cover the data", () => {
    expect(ticksOf(0, 740)).toEqual([0, 200, 400, 600, 800]);
    expect(ticksOf(0, 0.9)).toEqual([0, 0.5, 1]);
    expect(ticksOf(-30, 50)).toEqual([-40, -20, 0, 20, 40, 60]);
  });

  it("places the isometric grid", () => {
    const view = { x: 100, y: 50, tile: 100 };
    expect(isoPointAt([0, 0], view)).toEqual({ x: 100, y: 50 });
    expect(isoPointAt([1, 1], view)).toEqual({ x: 100, y: 150 });
    expect(isoPointAt([1, 1, 1], view)).toEqual({ x: 100, y: 50 });
  });
});

describe("3D letters", () => {
  const folder = new URL("../fonts/", import.meta.url);
  type Point = [number, number];
  /** Every contour as short straight pieces. */
  const contours = (outline: string): Point[][] => {
    const all: Point[][] = [];
    for (const [, kind, numbers = ""] of outline.matchAll(/([mlqb]) ([-\d. ]+)/g)) {
      const [x = 0, y = 0, ...control] = numbers.trim().split(" ").map(Number);
      if (kind === "m") all.push([]);
      const contour = all.at(-1) ?? [];
      const [fromX, fromY] = contour.at(-1) ?? [x, y];
      const [ax = 0, ay = 0, bx = ax, by = ay] = control;
      if (control.length > 0) {
        for (const t of [0.25, 0.5, 0.75]) {
          const s = 1 - t;
          const at = (from: number, a: number, b: number, to: number) =>
            control.length === 2 ? s * s * from + 2 * s * t * a + t * t * to : s ** 3 * from + 3 * s * s * t * a + 3 * s * t * t * b + t ** 3 * to;
          contour.push([at(fromX, ax, bx, x), at(fromY, ay, by, y)]);
        }
      }
      contour.push([x, y]);
    }
    return all;
  };
  const side = (a: Point, b: Point, c: Point) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const crosses = (points: Point[]) => points.some((a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    return points.slice(i + 1).some((c, j) => {
      const d = points[(i + j + 2) % points.length] ?? c;
      return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
    });
  });

  it("have no outline that crosses itself, which would fill in the letter", () => {
    for (const file of readdirSync(folder).filter((name) => name.endsWith(".json"))) {
      const { glyphs } = JSON.parse(readFileSync(new URL(file, folder), "utf8")) as { glyphs: Record<string, { o?: string }> };
      const broken = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].filter((letter) => contours(glyphs[letter]?.o ?? "").some(crosses));
      expect(broken, file).toEqual([]);
    }
  });
});
