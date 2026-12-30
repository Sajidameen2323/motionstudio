import { describe, expect, it } from "vitest";
import { resolveCharacter } from "../src/characters/design";
import { isClosing } from "../src/characters/hands";
import { bendArm, limbsOf } from "../src/characters/limbs";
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
  it("close round small things too", () => {
    expect(isClosing("pinch")).toBe(true);
    expect(isClosing("relaxed")).toBe(false);
  });
});
