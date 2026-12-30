import { describe, expect, it } from "vitest";
import type { Standing } from "../../engine/src/characters/staging.tsx";
import { clashOf, stagingFindings } from "../src/staging.ts";

type Point = { x: number; y: number };
/** Somebody whose arms hang, on the ground at 1000. */
const person = (name: string, x: number, change: Partial<Standing> = {}): Standing => ({
  frame: 0, key: name, name, scale: 1, ground: 1000,
  body: { x, top: 640, bottom: 870, half: 80 }, head: { x, y: 520, radius: 95 },
  arms: [-1, 1].map((side) => ({ led: false, points: [{ x: x + side * 80, y: 690 }, { x: x + side * 95, y: 790 }, { x: x + side * 100, y: 880 }] })),
  ...change,
});
const arm = (led: boolean, ...points: Point[]) => ({ led, points });
const plan = { fps: 30, scenes: [{ id: "court", from: 0 }] } as Parameters<typeof stagingFindings>[1];
const during = (frames: number, people: Standing[]) => Array.from({ length: frames / 5 + 1 }, (_, i) => people.map((one) => ({ ...one, frame: i * 5 }))).flat();

describe("stagingFindings", () => {
  it("accepts people side by side, and a crowd or a thought behind them", () => {
    expect(clashOf(person("a", 300), person("b", 520))).toBeNull();
    expect(clashOf(person("a", 300), person("b", 330, { ground: 800 }))).toBeNull();
    expect(clashOf(person("a", 300), person("b", 330, { scale: 0.4 }))).toBeNull();
  });
  it("lets somebody stand in front of somebody else, and hide them partly or fully", () => {
    for (const x of [300, 340, 400, 460]) expect(clashOf(person("behind", 300), person("front", x, { ground: 1050 })), String(x)).toBeNull();
    // The same places without depth are a fault.
    expect(clashOf(person("a", 300), person("b", 340, { ground: 1010 }))).toMatch(/inside each other/);
    // Depth does not excuse a gesture that hits a neighbour.
    const waving = person("a", 300, { ground: 1050, arms: [arm(false, { x: 380, y: 690 }, { x: 450, y: 760 }, { x: 540, y: 740 })] });
    expect(clashOf(waving, person("b", 560))).toBe(": an arm of a is on b");
  });
  it("finds bodies in one place, an arm on somebody else and crossing arms", () => {
    expect(clashOf(person("a", 300), person("b", 400))).toMatch(/inside each other/);
    const reaching = person("a", 300, { arms: [arm(true, { x: 380, y: 690 }, { x: 450, y: 760 }, { x: 560, y: 760 })] });
    expect(clashOf(reaching, person("b", 560))).toBe(": an arm of a is on b");
    const [left, right] = [person("a", 300, { arms: [arm(false, { x: 380, y: 690 }, { x: 440, y: 740 }, { x: 500, y: 640 })] }), person("b", 640, { arms: [arm(false, { x: 560, y: 690 }, { x: 510, y: 740 }, { x: 440, y: 640 })] })];
    expect(clashOf(left, right)).toMatch(/arms cross/);
  });
  it("reports what lasts, once and with its time, and not somebody who passes", () => {
    const both = [person("a", 300), person("b", 400)];
    expect(stagingFindings(during(5, both), plan)).toEqual([]);
    const found = stagingFindings(during(60, both), plan);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toMatch(/^A and b stand inside each other from 0\.0s to 2\.0s \(court\)/);
  });
  it("finds a gesture in the own face, but not a hand that was sent there", () => {
    const hand = (led: boolean) => [person("king", 300, { arms: [arm(led, { x: 220, y: 690 }, { x: 180, y: 700 }, { x: 290, y: 540 })] })];
    expect(stagingFindings(during(30, hand(false)), plan)[0]?.message).toMatch(/own face/);
    expect(stagingFindings(during(30, hand(true)), plan)).toEqual([]);
  });
});
