import { describe, expect, it } from "vitest";
import { type Beat, characters, type Motion, performanceAt } from "../src/index";
import { boneOf } from "../src/characters/anchors";
import { bodyOf } from "../src/characters/paint";
import { limbsOf } from "../src/characters/limbs";
import type { CharacterDesign } from "../src/characters/design";

const FRAMES = 61;
const rows = (at: (u: number) => [number, number]) => Array.from({ length: FRAMES }, (_, i) => at(i / (FRAMES - 1)));
/** A made-up person, turned to the left: goes one leg length ahead, bends the knees and stretches the right hand out. */
const reaching: Motion = {
  fps: 60, way: -1, lean: rows((u) => [-20 * u, 0]).map(([one]) => one), hip: rows((u) => [-u, 0.93 - 0.25 * Math.sin(Math.PI * u)]),
  left: { foot: rows((u) => [0.2 - u, 0.15 * Math.sin(Math.PI * u)]), hand: rows((u) => [0.4 * u, 0.8]) },
  right: { foot: rows(() => [-0.5, 0]), hand: rows((u) => [-0.95 * u, 0.9 * (1 - u)]) },
};
const play = (acting: Beat[], design: CharacterDesign) => {
  const { stance, step } = bodyOf(design);
  return (t: number) => performanceAt(t, { acting, design, stance, step, origin: { x: 0, y: 0, scale: 1 }, seed: "one" });
};
const everybody = [characters.juno, characters.arun, characters.mira];

describe("a motion read from a clip", () => {
  it("puts hands and feet where the person had them, on every body", () => {
    for (const design of everybody) {
      const at = play([{ at: 0, facing: "side-left" }, { at: 1, motion: reaching }], design);
      const end = at(2);
      const { arms: [, arm] } = limbsOf(end, design);
      expect(arm.hand.x - arm.shoulder.x).toBeLessThan(-0.85 * limbsOf(end, design).joints.body.reach);
      expect(Math.abs(arm.hand.y - arm.shoulder.y)).toBeLessThan(8);
      expect(end.lean).toBeCloseTo(-20, 0);
      expect(end.x).toBeCloseTo(-boneOf(design) * 2, 0);
    }
  });
  it("keeps a standing foot at one place of the ground", () => {
    for (const design of everybody) {
      const at = play([{ at: 0, facing: "side-left" }, { at: 1, motion: reaching }], design);
      const places = Array.from({ length: 30 }, (_, i) => { const pose = at(1.02 + i / 31); return pose.x + pose.footR.x; });
      expect(Math.max(...places) - Math.min(...places)).toBeLessThan(2);
    }
  });
  it("is mirrored by who is turned the other way", () => {
    const [left, right] = (["side-left", "side-right"] as const).map((facing) => play([{ at: 0, facing }, { at: 1, motion: reaching }], characters.arun)(1.6));
    if (!left || !right) throw new Error("no pose");
    expect(right.x).toBeCloseTo(-left.x, 3);
    expect(right.footL.x).toBeCloseTo(-left.footR.x, 3);
    // Breathing sways the body a little, and that is not mirrored.
    expect(Math.abs(right.targetL.x + left.targetR.x)).toBeLessThan(8);
  });
  it("runs into the acting and out of it without a jump, and leaves the body where it ended", () => {
    for (const design of everybody) {
      const at = play([{ at: 0, facing: "side-left" }, { at: 1, motion: reaching }, { at: 3, walkTo: 300 }], design);
      let last = at(0);
      for (let t = 1 / 60; t < 3; t += 1 / 60) {
        const now = at(t);
        for (const side of ["footL", "footR"] as const) expect(Math.hypot(now.x + now[side].x - last.x - last[side].x, now[side].y - last[side].y)).toBeLessThan(boneOf(design) * 0.35);
        expect(Math.abs(now.bodyY - last.bodyY)).toBeLessThan(boneOf(design) * 0.16);
        last = now;
      }
      expect(at(2.9).x).toBeCloseTo(-boneOf(design) * 2, 0);
      expect(at(2.9).moving).toBe(0);
      expect(at(9).x).toBeCloseTo(300, 0);
    }
  });
  it("can be played in part and at another speed", () => {
    const at = play([{ at: 0, facing: "side-left" }, { at: 1, motion: { of: reaching, from: 0.5, speed: 0.5 } }], characters.arun);
    expect(at(1.5).x).toBeCloseTo(-0.25 * boneOf(characters.arun) * 2, 0);
    expect(at(2).x).toBeCloseTo(-0.5 * boneOf(characters.arun) * 2, 0);
  });
  it("says what is wrong", () => {
    expect(() => play([{ at: 1, motion: { of: reaching, speed: 0 } }], characters.arun)(0)).toThrow("speed");
    expect(() => play([{ at: 1, motion: { of: reaching, to: 5 } }], characters.arun)(0)).toThrow("1.00 seconds long");
    expect(() => play([{ at: 1, motion: reaching }, { at: 1.5, motion: reaching }], characters.arun)(0)).toThrow("before the last one is done");
  });
});
