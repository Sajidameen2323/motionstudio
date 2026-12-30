import { describe, expect, it } from "vitest";
import { performanceAt, type Beat, type Performance } from "../src/characters/acting";
import { fingerOf, jointsOf } from "../src/characters/anchors";
import { characters, extendCharacter, type CharacterDesign } from "../src/characters/design";
import { doings, type DoingName, type Thing, type ThingPoint } from "../src/characters/doing";
import { bodyOf } from "../src/characters/paint";
import { checkReach, partOf } from "../src/characters/pouring";
import { things } from "../src/objects/things";
import { adaeze } from "../../../cast/adaeze";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { marcus } from "../../../cast/marcus";
import { percival } from "../../../cast/percival";

const CAST: CharacterDesign[] = [characters.juno, characters.otto, characters.bea, characters.arun, characters.mira, adaeze, dave, isla, marcus, percival, extendCharacter("juno", { id: "tiny", proportions: { arms: 0.9, head: 0.7 } })];
const at = (design: CharacterDesign, time: number, acting: Beat[], held: { left?: Thing; right?: Thing } = {}, rest: Performance = {}) =>
  performanceAt(time, { acting, design, things: held, manner: { energy: 1, pace: 1, posture: {} }, ...rest });
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("doing", () => {
  for (const [what, held, part, place] of [
    ["drink", things.mug(), "rim", "mouth"], ["drink", things.mug({ by: "cup" }), "rim", "mouth"], ["eat", things.snack(), "bite", "mouth"], ["call", things.phone(), "ear", "ear"],
  ] as [DoingName, Thing, ThingPoint, "mouth" | "ear"][]) {
    it(`${what}: the ${part} meets the ${place} on every body, in both hands and directions`, () => {
      for (const design of CAST) for (const hand of ["left", "right"] as const) for (const facing of ["front", "left", "right", "side-right"] as const) {
        // Moving the body and head must not shake it off.
        const pose = at(design, 1.45, [{ at: 0, facing }, { at: 0.3, expression: "happy", doing: { do: what, seconds: 2 } }], { [hand]: held });
        const point = partOf(pose, hand, held.points[part] ?? { x: 0, y: 0 });
        const spot = jointsOf(pose, design).place(place, hand === "left" ? -1 : 1);
        expect(gap(point, { x: spot.x + pose.x, y: spot.y + pose.y }), `${design.id} ${hand} ${facing}`).toBeLessThan(8);
      }
    });
  }

  it("keeps the rim at the lips for the whole sip, and tips the cup only there", () => {
    const acting: Beat[] = [{ at: 0, facing: "right", doing: { do: "hold" } }, { at: 1, doing: { do: "drink", seconds: 2 } }];
    for (let time = 0; time < 6; time += 0.05) {
      const pose = at(percival, time, acting, { right: things.mug() });
      const lips = jointsOf(pose, percival).place("mouth", 1);
      const distance = gap(partOf(pose, "right", things.mug().points.rim ?? { x: 0, y: 0 }), lips);
      if (Math.abs(pose.tiltR) > 2) expect(distance, `at ${time}`).toBeLessThan(8);
      if (time > 1.95 && time < 3.75) expect(distance, `at ${time}`).toBeLessThan(8);
    }
    expect(at(percival, 2.8, acting, { right: things.mug() }).tiltR).toBeLessThan(-25);
  });

  it("pours from above the place, and only while the spout is tipped", () => {
    for (const way of [-1, 1]) {
      const place = { x: way * 330, y: -200 };
      const pose = at(isla, 2.4, [{ at: 0, doing: { do: "pour", at: place } }], { right: things.kettle() });
      const spout = partOf(pose, "right", things.kettle().points.spout ?? { x: 0, y: 0 });
      expect(spout.y).toBeCloseTo(place.y - 62, 0);
      expect(Math.abs(spout.x - place.x)).toBeLessThan(8);
      expect(pose.flow).toBeGreaterThan(0.9);
      expect(Math.sign(pose.facing)).toBe(way);
    }
    expect(at(isla, 0.5, [{ at: 0, doing: { do: "pour", at: { x: 330, y: -200 } } }], { right: things.kettle() }).flow).toBe(0);
  });

  it("presses with the fingertip", () => {
    for (const design of CAST) {
      const place = { x: 60 + bodyOf(design).reach, y: bodyOf(design).shoulder + 30 };
      const pose = at(design, 0.95, [{ at: 0, doing: { do: "press", at: place } }]);
      const shoulder = jointsOf(pose, design).shoulder(1);
      const far = gap(pose.targetR, shoulder);
      const tip = { x: pose.targetR.x + ((pose.targetR.x - shoulder.x) / far) * fingerOf(design), y: pose.targetR.y + ((pose.targetR.y - shoulder.y) / far) * fingerOf(design) };
      expect(gap(tip, place), design.id).toBeLessThan(3);
    }
  });

  it("moves hands without jumps through every action", () => {
    const held: Partial<Record<ThingPoint, Thing>> = { rim: things.mug(), bite: things.snack(), spout: things.kettle(), tip: things.pen(), ear: things.phone(), other: things.book() };
    for (const [name, rule] of Object.entries(doings) as [DoingName, { needs?: ThingPoint; place?: boolean }][]) {
      const thing = rule.needs ? held[rule.needs] : undefined;
      const doing = { do: name, ...(rule.place ? { at: { x: 300, y: -220 } } : {}) };
      const acting: Beat[] = [{ at: 0, facing: "right" }, { at: 0.5, doing }, { at: 4, doing: null }];
      let before = at(dave, 0, acting, thing ? { right: thing } : {});
      for (let time = 1 / 120; time < 5; time += 1 / 120) {
        const pose = at(dave, time, acting, thing ? { right: thing } : {});
        if (before.reachR > 0.05 && pose.reachR > 0.05) expect(gap(pose.targetR, before.targetR), `${name} at ${time.toFixed(2)}`).toBeLessThan(45);
        before = pose;
      }
    }
  });

  it("looks at the work, unless told otherwise", () => {
    const place = { x: 320, y: -100 };
    const busy = at(dave, 1.5, [{ at: 0, doing: { do: "press", at: place } }]);
    expect(busy.lookX).toBeGreaterThan(0.2);
    expect(busy.lookY).toBeGreaterThan(0.3);
    expect(at(dave, 1.5, [{ at: 0, doing: { do: "press", at: place }, look: "left" }]).lookX).toBeLessThan(-0.5);
  });

  it("explains what is missing", () => {
    const run = (doing: Beat["doing"], held = {}) => () => at(dave, 1, [{ at: 0, doing: doing ?? null }], held);
    expect(run({ do: "drink" })).toThrow(/`rim` point/);
    expect(run({ do: "press" })).toThrow(/needs `at`/);
    expect(run({ do: "juggle" as DoingName })).toThrow(/Unknown action.*drink/);
    const acting: Beat[] = [{ at: 0, doing: { do: "press", at: { x: 900, y: -200 } } }];
    expect(() => checkReach(at(dave, 1, acting), dave, 1, acting)).toThrow(/dave cannot reach.*Stand closer/);
  });
});
