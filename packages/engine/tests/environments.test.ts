import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { groundOf, places, screenPointAt, styles, type PlaceSetting, type Shot3D } from "../src/index";
import { tonesOf } from "../src/environments/light";
import { viewAt } from "../src/three/view";

const frame = { width: 1920, height: 1080 };

describe("environments", () => {
  it("keeps feet above the captions and the app's buttons in vertical videos", () => {
    expect(groundOf({ width: 1920, height: 1080 })).toBe(886);
    expect(groundOf({ width: 1080, height: 1920 })).toBe(1344);
  });

  it("darkens at night, fades with distance, and hides the sun in bad weather", () => {
    const [day, night] = [tonesOf("day", "clear"), tonesOf("night", "clear")];
    expect(day.tone("#E08E6D")).toBe("#e08e6d");
    expect(day.cast).toEqual([1, 1, 1]);
    expect(night.cast.every((value) => value < 1)).toBe(true);
    expect(day.tone("#000000", 1)).toBe(day.sky[2].toLowerCase());
    expect(tonesOf("day", "leaves").clear).toBe(true);
    expect(tonesOf("day", "rain").clear).toBe(false);
  });

  it("draws every place in every format, back to front", () => {
    for (const [name, draw] of Object.entries(places)) {
      for (const [width, height] of [[1920, 1080], [1080, 1920], [1080, 1080]] as const) {
        const setting: PlaceSetting = { ...tonesOf("night", "clear"), clock: 1.5, width, height, ground: groundOf({ width, height }), unit: 1, id: "t" };
        const depths = draw(setting).map(({ depth }) => depth);
        expect(depths, name).toEqual([...depths].sort((a, b) => a - b));
      }
    }
  });
});

describe("3D view", () => {
  const shots: Shot3D[] = [{ at: 0, position: [0, 0, 10] }, { at: 2, position: [4, 0, 10], target: [4, 0, 0], fov: 50 }];

  it("travels between shots", () => {
    expect(viewAt(0, [])).toEqual({ position: [0, 2, 10], target: [0, 0, 0], fov: 35 });
    expect(viewAt(5, shots)).toEqual({ position: [4, 0, 10], target: [4, 0, 0], fov: 50 });
    expect(() => viewAt(0, [{ at: 0, fov: 0 }])).toThrow("fov");
  });

  it("finds 3D points on the screen", () => {
    expect(screenPointAt(0, shots, [0, 0, 0], frame)).toMatchObject({ x: 960, y: 540, visible: true });
    const right = screenPointAt(0, shots, [1, 1, 0], frame);
    expect(right.x).toBeGreaterThan(960);
    expect(right.y).toBeLessThan(540);
    expect(right.x - 960).toBeCloseTo(right.size, 3);
    expect(screenPointAt(0, shots, [0, 0, 20], frame).visible).toBe(false);
  });

  it("has solid letters for the fonts of the built-in styles", () => {
    const folder = path.join(import.meta.dirname, "../fonts");
    const fonts = readdirSync(folder).filter((name) => name.endsWith(".json"));
    expect(fonts).toHaveLength(Object.keys(styles).length);
    for (const font of fonts) {
      const { glyphs } = JSON.parse(readFileSync(path.join(folder, font), "utf8")) as { glyphs: object };
      for (const letter of "AZaz09!?&%é") expect(Object.hasOwn(glyphs, letter), `${font} ${letter}`).toBe(true);
    }
  });
});
