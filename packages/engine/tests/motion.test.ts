import { describe, expect, it } from "vitest";
import { type Beat, characters, type Motion, performanceAt } from "../src/index";
import { boneOf } from "../src/characters/anchors";
import { bodyOf } from "../src/characters/paint";
import { bendArm, bendLeg, limbsOf } from "../src/characters/limbs";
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
  it("bends the elbow where the person had it, without a snap", () => {
    // Lifts the hand from the hip over the shoulder, with the elbow low beside the ribs.
    const greeting: Motion = { ...reaching, way: 0, right: { ...reaching.right, elbow: rows(() => [0.15, 0.45]), hand: rows((u) => [0.35, 0.8 - 1.1 * u]) } };
    for (const design of everybody) {
      const at = play([{ at: 0 }, { at: 1, motion: greeting }], design);
      const elbow = (t: number) => { const pose = at(t); const { joints, arms: [, arm] } = limbsOf(pose, design); const { control } = bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design }); return { x: control.x - arm.shoulder.x, y: control.y - arm.shoulder.y }; };
      for (let t = 1.05; t < 1.95; t += 1 / 30) {
        expect(elbow(t).y).toBeGreaterThan(20);
        expect(Math.hypot(elbow(t).x - elbow(t + 1 / 30).x, elbow(t).y - elbow(t + 1 / 30).y)).toBeLessThan(6);
      }
    }
  });
  it("bends towards the camera as it was seen: short trunk, own knees, both feet where they stand", () => {
    const flat = (value: number) => rows(() => [value, 0]).map(([one]) => one);
    const limbs = { left: { foot: rows(() => [-0.2, 0]), knee: rows(() => [-0.1, 0.4]), sole: rows(() => [-0.3, 1]) }, right: { foot: rows(() => [0.35, 0.3]), knee: rows(() => [0.4, 0.1]), sole: rows(() => [0.8, 1]) } };
    const bending: Motion = { ...reaching, way: 0, hip: rows(() => [0, 0.75]), lean: flat(-20), turn: flat(0.2), nod: flat(1.5), trunk: rows(() => [0.4, 10]), head: rows(() => [0.1, -5]), skull: rows(() => [-0.2, -0.3]),
      left: { ...limbs.left, hand: reaching.left.hand }, right: { ...limbs.right, hand: reaching.right.hand } };
    for (const design of everybody) {
      const at = play([{ at: 0 }, { at: 1, motion: bending }], design);
      const upright = limbsOf(at(0), design).joints;
      const pose = at(1.5);
      expect(pose.facing).toBeCloseTo(0.2, 1);
      const { joints, legs } = limbsOf(pose, design);
      const long = ({ neck, hip }: typeof joints) => Math.hypot(neck.x - hip.x, neck.y - hip.y);
      expect(long(joints) / long(upright)).toBeGreaterThan(0.3);
      expect(long(joints) / long(upright)).toBeLessThan(0.5);
      const right = bendLeg({ ...legs[1], design });
      expect(Math.atan2(right.knee.y - legs[1].hip.y, right.knee.x - legs[1].hip.x)).toBeCloseTo(Math.atan2(0.1, 0.4), 1);
      // The foot on a higher stone lies flat there. It is not a kick.
      expect(Math.abs(right.pitch)).toBeLessThan(1);
      const places = Array.from({ length: 30 }, (_, i) => limbsOf(at(1.02 + i / 31), design).legs[1].foot.x);
      expect(Math.max(...places) - Math.min(...places)).toBeLessThan(3);
    }
  });
  it("goes down as far as somebody who climbs, and stays there", () => {
    const down: Motion = { ...reaching, way: 0, rise: rows((u) => [-1.5 * u, 0]).map(([one]) => one) };
    for (const design of everybody) {
      const at = play([{ at: 0 }, { at: 1, motion: down }], design);
      expect(at(0.9).y).toBeCloseTo(0, 5);
      expect(at(1.5).y).toBeCloseTo(0.75 * boneOf(design) * 2, 0);
      expect(at(4).y).toBeCloseTo(1.5 * boneOf(design) * 2, 0);
    }
  });
  it("leaves somebody who sits on the chair, and bends the hand at the wrist", () => {
    const bent = rows(() => [30, 0]).map(([one]) => one);
    const elbow = rows(() => [0.1, 0.4]);
    const seated: Motion = { ...reaching, way: 0, seated: true, hip: rows((u) => [0.1 * u, 0]), left: { ...reaching.left, elbow, palm: bent }, right: { ...reaching.right, elbow } };
    for (const design of everybody.filter(({ build }) => build === "natural")) {
      const acting: Beat[] = [{ at: 0, sit: true, facing: "front" }, { at: 1, motion: seated }];
      const [still, at] = [play(acting.slice(0, 1), design), play([...acting, { at: 1.2, action: "laugh" }], design)];
      for (const t of [1.2, 1.5, 1.9]) {
        const [pose, own] = [at(t), still(t)];
        expect(pose.sit).toBe(1);
        expect(pose.footL).toEqual(own.footL);
        // A laugh does not lift the hands off the table.
        expect(pose.bodyY).toBeCloseTo(own.bodyY, 1);
        expect(pose.squash).toBeCloseTo(own.squash, 2);
        expect(pose.elbowL?.palm).toBeCloseTo(30, 5);
        expect(pose.elbowR?.palm).toBeUndefined();
      }
      expect(at(3).x).toBeCloseTo(0, 5);
    }
  });
  it("lets somebody seen from the front be turned a little", () => {
    const at = play([{ at: 0, facing: "left" }, { at: 1, motion: { ...reaching, way: 0 } }], characters.arun);
    expect(at(1.5).facing).toBeCloseTo(-0.42, 1);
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
