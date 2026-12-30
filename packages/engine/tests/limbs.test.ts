import { describe, expect, it } from "vitest";
import { characters, extendCharacter, performanceAt } from "../src/index";
import { jointsOf, palmOf } from "../src/characters/anchors";
import { bodyOf } from "../src/characters/paint";
import { bendArm, bendLeg, farArmInFront, limbsOf } from "../src/characters/limbs";
import { neutral } from "../src/characters/pose";

describe("limbs", () => {
  it("puts the middle of the hand exactly on what it touches, on every body and from every side", () => {
    for (const design of Object.values(characters)) {
      for (const yaw of [-1, 0, 1]) {
        const shoulder = { x: 60, y: -300 };
        const hand = { x: 120, y: -230 };
        const { control, end } = bendArm({ shoulder, hand, side: 1, reach: 260, yaw, exact: 1, design });
        const [dx, dy] = [end.x - control.x, end.y - control.y];
        const palm = palmOf(design) / Math.hypot(dx, dy);
        expect(Math.hypot(end.x + dx * palm - hand.x, end.y + dy * palm - hand.y), design.id).toBeLessThan(1.5);
      }
    }
  });

  it("bends natural arms at an elbow, with two equal bones that never stretch", () => {
    const design = characters.arun;
    for (const gesture of ["relaxed", "hips", "think", "point-up", "to-self", "open-arms"] as const) {
      const pose = performanceAt(2, { acting: [{ at: 0, gesture }], design });
      const { arms, joints } = limbsOf(pose, design);
      for (const arm of arms) {
        const { control, end } = bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design });
        const [upper, fore] = [Math.hypot(control.x - arm.shoulder.x, control.y - arm.shoulder.y), Math.hypot(end.x - control.x, end.y - control.y)];
        expect(fore, gesture).toBeCloseTo(upper, 0);
        // Shorter only where the elbow points at the viewer.
        expect(upper, gesture).toBeLessThan(joints.body.reach / 2 + 0.5);
        expect(upper, gesture).toBeGreaterThan(joints.body.reach / 5);
      }
    }
  });

  it("bends natural knees forwards and hardly stretches the legs, however wide the step", () => {
    for (const design of [characters.arun, characters.mira]) {
      const { stance, step } = bodyOf(design);
      const whole = 122 * design.proportions.legs - 28;
      for (let time = 0.1; time < 3; time += 1 / 30) {
        const pose = performanceAt(time, { acting: [{ at: 0, walkTo: 700 }], design, stance, step });
        for (const leg of limbsOf(pose, design).legs) {
          const { ankle, knee } = bendLeg({ ...leg, design });
          // Walking to the right, a knee never bends to the left.
          if (leg.heading > 0.9) expect(knee.x).toBeGreaterThanOrEqual((ankle.x + leg.hip.x) / 2 - 0.01);
          expect(Math.hypot(ankle.x - leg.hip.x, ankle.y - leg.hip.y) / whole, `${design.id} ${time}`).toBeLessThan(1.1);
        }
      }
    }
  });

  it("keeps a design classic unless it asks for the natural build", () => {
    expect(extendCharacter("juno", {}).build).toBeUndefined();
    expect(extendCharacter("arun", {}).build).toBe("natural");
    const natural = extendCharacter("bea", { build: "natural" });
    expect(natural.proportions.head).toBeLessThan(characters.bea.proportions.head);
    expect(extendCharacter(natural, { id: "again" }).proportions).toEqual(natural.proportions);
  });

  it("knows which arm is on the side of the viewer, and hangs the other one behind the body", () => {
    const pose = performanceAt(2, { acting: [{ at: 0, facing: "side-right" }] });
    const [left, right] = limbsOf(pose, characters.juno).arms;
    expect([left.tucked, right.tucked]).toEqual([false, true]);
  });
});

describe("the far arm of a turned body", () => {
  const at = (facing: number, hand: { x: number; y: number }, holds = false, moving = 0) => farArmInFront(hand, jointsOf({ ...neutral, facing }, characters.arun), 0, holds, moving);
  const { hip, neck } = jointsOf(neutral, characters.arun);
  const low = { x: 0, y: hip.y };
  const high = { x: 0, y: (neck.y + hip.y) / 2 };
  it("is hidden by the chest from the side, or both arms would grow from one shoulder", () => {
    for (const facing of [-0.85, -0.7, 0.7, 0.85]) {
      expect(at(facing, low)).toBe(false);
      expect(at(facing, high, true, 1)).toBe(false);
      expect(at(facing, high)).toBe(true);
      expect(at(facing, high, true)).toBe(true);
    }
  });
  it("is in front in a three-quarter view, unless it swings empty in a move", () => {
    for (const facing of [-0.42, 0.42]) {
      expect(at(facing, low)).toBe(true);
      expect(at(facing, low, true, 1)).toBe(true);
      expect(at(facing, low, false, 1)).toBe(false);
    }
  });
});
