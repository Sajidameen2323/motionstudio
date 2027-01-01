import { describe, expect, it } from "vitest";
import { characters, extendCharacter, performanceAt, type Beat, type CharacterDesign, type FacingName } from "../src/index";
import { jointsOf, palmOf } from "../src/characters/anchors";
import { bodyOf } from "../src/characters/paint";
import { armOverCloth, behind, bendArm, bendLeg, bendOwnArm, bendOwnLeg, besideHead, farArmInFront, limbsOf } from "../src/characters/limbs";
import { neutral, type Pose } from "../src/characters/pose";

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

describe("arms that a person could hold like that", () => {
  const FEET = { x: 500, y: 900 };
  /** Hands in drawing units from the feet, as somebody holds a load on the head. */
  const raised = (design: CharacterDesign, facing: FacingName, x: number, y: number) =>
    performanceAt(2, { design, origin: { ...FEET, scale: 1 }, acting: [{ at: 0, facing, reach: { left: { x: FEET.x - x, y: FEET.y + y }, right: { x: FEET.x + x, y: FEET.y + y } } }] });
  const bent = (design: CharacterDesign, pose: Pose) => {
    const { arms, joints } = limbsOf(behind(pose), design);
    return arms.map((arm) => ({ arm, joints, ...bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design }) }));
  };

  it("keeps the elbows outside under a load on the head, and the arms apart, from every side that shows both", () => {
    for (const design of [characters.arun, characters.mira]) {
      for (const facing of ["front", "left", "right", "back", "back-right", "back-left"] as const) {
        const [left, right] = bent(design, raised(design, facing, 60, -610));
        if (!left || !right) throw new Error("Two arms.");
        const name = `${design.id} ${facing}`;
        expect(left.end.x, name).toBeLessThan(right.end.x);
        expect(left.control.x, name).toBeLessThan(Math.min(left.arm.shoulder.x, left.end.x) + 4);
        expect(right.control.x, name).toBeGreaterThan(Math.max(right.arm.shoulder.x, right.end.x) - 4);
      }
    }
  });

  it("hides the far hand behind a classic head where it goes up beside it or to its own ear, and shows one that goes to the face", () => {
    const design = characters.juno;
    const far = (beat: Partial<Beat>) => {
      const pose = performanceAt(2, { design, origin: { ...FEET, scale: 1 }, acting: [{ at: 0, facing: "side-right", ...beat }] });
      const { arms, joints } = limbsOf(pose, design);
      return arms.map((arm) => besideHead(arm, joints, design));
    };
    const to = (place: "ear" | "mouth" | "forehead") => far({ reach: { left: { to: place }, right: { to: place } } });
    expect(to("ear")).toEqual([false, true]);
    expect(to("mouth")).toEqual([false, false]);
    expect(to("forehead")).toEqual([false, false]);
    expect(far({ reach: { left: { x: 410, y: 210 }, right: { x: 590, y: 210 } } })).toEqual([false, true]);
  });

  it("gives figures with a drawing of their own the same elbows and knees, with bones that never stretch", () => {
    const from = { x: 0, y: 0 };
    const lengths = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    for (const side of [-1, 1] as const) {
      // Both hands on the head, seen from the front: elbows outside.
      const { joint, end } = bendOwnArm({ from, to: { x: -side * 60, y: -200 }, upper: 190, lower: 170, side, way: 0 });
      expect(joint.x * side).toBeGreaterThan(60);
      // Shorter where the elbow points at the viewer, never longer.
      expect(lengths(from, joint)).toBeLessThan(190 * 1.02);
      expect(lengths(joint, end)).toBeLessThan(170 * 1.02);
      // Too far away: the arm is stretched, not longer.
      expect(lengths(from, bendOwnArm({ from, to: { x: 900, y: 0 }, upper: 190, lower: 170, side }).end)).toBeLessThanOrEqual(360);
      for (const way of [-1, 1]) expect(bendOwnLeg({ from, to: { x: 0, y: 300 }, upper: 186, lower: 190, side, way }).joint.x * way).toBeGreaterThan(50);
    }
    expect(() => bendOwnArm({ from, to: from, upper: 0, lower: 1, side: 1 })).toThrow(/longer than 0/);
  });

  it("lets a raised arm come out over a scarf, and a hanging one stay under it", () => {
    const shoulder = { x: 10, y: -100 };
    const at = (degrees: number, way = 1) => armOverCloth({ shoulder, elbow: { x: 10 + way * 35 * Math.sin((degrees * Math.PI) / 180), y: -100 + 35 * Math.cos((degrees * Math.PI) / 180) } });
    for (const way of [-1, 1]) {
      expect(at(0, way)).toBe(1);
      expect(at(20, way)).toBe(1);
      for (const raised of [60, 90, 150, 180]) expect(at(raised, way)).toBeCloseTo(0, 6);
      // Nothing jumps on the way up.
      for (let degrees = 1; degrees <= 180; degrees++) expect(at(degrees - 1, way) - at(degrees, way)).toBeLessThan(0.04);
    }
    expect(armOverCloth({ shoulder, elbow: shoulder })).toBe(1);
    expect(() => armOverCloth({ shoulder, elbow: { x: Number.NaN, y: 0 } })).toThrow(/finite|number/);
  });
});
