import { describe, expect, it } from "vitest";
import { resolveCharacter } from "../src/characters/design";
import { isClosing } from "../src/characters/hands";
import { bendArm, limbsOf } from "../src/characters/limbs";
import { performanceAt } from "../src/characters/acting";
import { fastestStep } from "../src/characters/staging";
import { gestures, neutral } from "../src/characters/pose";

const arun = resolveCharacter("arun");
const armsOf = (gesture: keyof typeof gestures, facing = 0) => limbsOf({ ...neutral, ...gestures[gesture], facing }, arun).arms;

describe("hands of the natural build", () => {
  it("lie on the hip and the heart, and nowhere else by themselves", () => {
    expect(armsOf("hips").map(({ lies }) => lies)).toEqual([true, true]);
    expect(armsOf("to-self").map(({ lies }) => lies)).toEqual([false, true]);
    for (const gesture of ["open-arms", "point-up", "present"] as const) expect(armsOf(gesture)[1].lies, gesture).toBe(false);
  });
  it("on the far hip stay behind the body when it turns", () => {
    const far = (gesture: "hips" | "explain") => Math.abs(armsOf(gesture, 0.42)[1].hand.x);
    expect(far("hips")).toBeLessThan(75);
    expect(far("explain")).toBeGreaterThan(100);
  });
  it("think right under the chin with the elbow down, from every side", () => {
    for (const facing of [-0.42, 0, 0.42]) {
      const { arms: [, arm], joints } = limbsOf({ ...neutral, ...gestures.think, facing }, arun);
      const chin = joints.place("chin", 1);
      expect(Math.hypot(arm.hand.x - chin.x, arm.hand.y - chin.y), String(facing)).toBeLessThan(35);
      const { control } = bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design: arun });
      expect(control.y, String(facing)).toBeGreaterThan(arm.shoulder.y + 30);
    }
  });
  it("gesture to the side the body is turned to, and the arm crosses neither face nor back", () => {
    for (const who of ["arun", "mira"] as const) for (const facing of [-0.85, -0.42, 0.42, 0.85]) for (const gesture of ["point-up", "cheer", "startle", "open-arms", "explain", "shrug", "peace", "present"] as const) {
      const design = resolveCharacter(who);
      const { arms, joints } = limbsOf({ ...neutral, ...gestures[gesture], facing }, design);
      const head = { x: joints.neck.x, y: joints.neck.y - 124 * design.proportions.headHeight * design.proportions.head };
      const face = 139 * 0.76 * design.proportions.headWidth * design.proportions.head;
      for (const arm of arms.filter(({ hand }) => hand.y < joints.hip.y - 60)) {
        const { control, end } = bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design });
        const what = `${who} ${gesture} ${arm.side} at ${facing}`;
        expect(Math.sign(facing) * (end.x - joints.neck.x), what).toBeGreaterThan(0);
        for (let t = 0; t <= 1; t += 0.1) {
          const on = { x: control.x + (end.x - control.x) * t, y: control.y + (end.y - control.y) * t };
          expect(Math.hypot(on.x - head.x, on.y - head.y), what).toBeGreaterThan(face * 0.85);
        }
      }
    }
  });
  it("still point backwards when that is asked for", () => {
    const { arms: [, arm], joints } = limbsOf({ ...neutral, ...gestures["point-right"], facing: -0.42 }, arun);
    expect(arm.hand.x - joints.neck.x).toBeGreaterThan(150);
  });
  it("on the own chest keep the far elbow in front", () => {
    for (const side of [-1, 1] as const) {
      const chest = limbsOf({ ...neutral, facing: side * 0.42 }, arun).joints.place("chest", side);
      const at = side < 0 ? { reachL: 1, targetL: chest } : { reachR: 1, targetR: chest };
      const { arms, joints } = limbsOf({ ...neutral, ...at, facing: side * 0.42 }, arun);
      const arm = arms[side < 0 ? 0 : 1];
      expect(side * bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design: arun }).control.x).toBeGreaterThan(60);
    }
  });
  it("flow from one gesture to any other, also when they are interrupted or the body turns", () => {
    const names = Object.keys(gestures) as (keyof typeof gestures)[];
    for (const [i, from] of names.entries()) for (const to of [names[(i + 3) % names.length], names[(i + 7) % names.length]]) for (const [a, b] of [["front", "front"], ["left", "right"]] as const) {
      const acting = [{ at: 0, gesture: from, facing: a }, { at: 0.5, gesture: to ?? from, facing: b }, { at: 0.75, gesture: "to-self" as const }];
      for (const time of [0.65, 0.8, 0.95, 1.1, 1.25]) expect(fastestStep((t) => performanceAt(t, { acting, design: arun }), time, arun), `${from} to ${to} ${a} ${b} at ${time}`).toBeLessThan(62);
    }
  });
  it("change their shape finger by finger, not from one frame to the next", () => {
    const acting = [{ at: 0, gesture: "relaxed" as const }, { at: 1, gesture: "point-up" as const }];
    const share = (time: number) => performanceAt(time, { acting, design: arun }).armR?.shapes.point ?? 0;
    expect(share(0.9)).toBe(0);
    expect(share(2)).toBeCloseTo(1);
    for (let time = 1; time < 2; time += 1 / 30) expect(share(time + 1 / 30) - share(time)).toBeLessThan(0.3);
  });
  it("close round small things too", () => {
    expect(isClosing("pinch")).toBe(true);
    expect(isClosing("relaxed")).toBe(false);
  });
});
