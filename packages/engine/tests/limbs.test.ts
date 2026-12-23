import { describe, expect, it } from "vitest";
import { characters, performanceAt } from "../src/index";
import { bendArm, limbsOf } from "../src/characters/limbs";

describe("limbs", () => {
  it("puts the middle of the hand exactly on what it touches, on every body and from every side", () => {
    for (const design of Object.values(characters)) {
      for (const yaw of [-1, 0, 1]) {
        const shoulder = { x: 60, y: -300 };
        const hand = { x: 120, y: -230 };
        const { control, end } = bendArm({ shoulder, hand, side: 1, reach: 260, yaw, exact: 1, design });
        const [dx, dy] = [end.x - control.x, end.y - control.y];
        const palm = (34 * (0.4 + 0.6 * design.proportions.limbs)) / Math.hypot(dx, dy);
        expect(Math.hypot(end.x + dx * palm - hand.x, end.y + dy * palm - hand.y), design.id).toBeLessThan(1.5);
      }
    }
  });

  it("knows which arm is on the side of the viewer, and hangs the other one behind the body", () => {
    const pose = performanceAt(2, { acting: [{ at: 0, facing: "side-right" }] });
    const [left, right] = limbsOf(pose, characters.juno).arms;
    expect([left.tucked, right.tucked]).toEqual([false, true]);
  });
});
