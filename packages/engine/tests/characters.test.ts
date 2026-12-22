import { describe, expect, it } from "vitest";
import { actions, characters, expressions, extendCharacter, gestures, landmarksOf, performanceAt, type Beat, type MouthCue } from "../src/index";
import { cuesFromWords, mouthAt, type Speech } from "../src/characters/lipsync";
import { bodyOf, placeHand, stretch } from "../src/characters/paint";
import { brightness, tint } from "../src/core/color";

const numbers = (pose: object): number[] =>
  Object.values(pose).flatMap((value: unknown) =>
    typeof value === "number" ? [value] : typeof value === "object" && value !== null ? numbers(value) : []);
const times = (until: number, step = 1 / 30) => Array.from({ length: Math.round(until / step) }, (_, i) => i * step);

describe("landmarksOf", () => {
  it("orders the parts of every character from head to feet, at any size", () => {
    for (const name of Object.keys(characters) as (keyof typeof characters)[]) {
      const { top, eyes, mouth, chin, shoulders, hips } = landmarksOf(name, { y: 1000, scale: 0.8 });
      const order = [top, eyes, mouth, chin, shoulders, hips, 1000];
      expect(order, name).toEqual(order.toSorted((a, b) => a - b));
    }
    const [large, small] = [landmarksOf("bea", { y: 0 }), landmarksOf("bea", { y: 0, scale: 0.5 })];
    expect(Math.abs(large.mouth / 2 - small.mouth)).toBeLessThanOrEqual(1);
  });
});

describe("acting", () => {
  it("gives finite, repeatable values for every expression, gesture and action", () => {
    const acting: Beat[] = [
      ...Object.keys(expressions).map((expression) => ({ expression })),
      ...Object.keys(gestures).map((gesture) => ({ gesture })),
      ...Object.keys(actions).map((action) => ({ action })),
    ].map((beat, index) => ({ at: index * 0.4, ...beat }) as Beat);
    for (const time of times(acting.length * 0.4 + 1, 0.05)) {
      const pose = performanceAt(time, { acting });
      expect(numbers(pose).every(Number.isFinite)).toBe(true);
      expect(performanceAt(time, { acting })).toEqual(pose);
    }
  });

  it("keeps what a beat does not mention, and drops exact values at the next beat", () => {
    const acting: Beat[] = [{ at: 0, expression: "angry", gesture: "hips", pose: { lean: 30 } }, { at: 1, look: "right" }];
    const pose = performanceAt(3, { acting });
    expect(pose.browAngle).toBe(expressions.angry.browAngle);
    expect(pose.shapeL).toBe("fist");
    expect(pose.lean).toBe(expressions.angry.lean);
    expect(pose.turn).toBeCloseTo(0.7);
  });

  it("turns the body with facing, and keeps it until it changes", () => {
    const facing = (time: number) => performanceAt(time, { acting: [{ at: 0, facing: "right" }, { at: 2, expression: "happy" }, { at: 4, facing: "left" }] }).facing;
    expect(facing(1.5)).toBeGreaterThan(0.3);
    expect(facing(3.5)).toBeCloseTo(facing(1.5));
    expect(facing(6)).toBeCloseTo(-facing(1.5));
  });

  it("moves without jumps, even when a beat interrupts another", () => {
    const acting: Beat[] = [{ at: 0.5, gesture: "cheer" }, { at: 0.6, gesture: "hips" }, { at: 0.75, gesture: "point-right" }];
    const hand = (time: number) => performanceAt(time, { acting }).handR;
    for (const time of times(2, 1 / 240)) {
      expect(Math.hypot(hand(time + 1 / 240).x - hand(time).x, hand(time + 1 / 240).y - hand(time).y)).toBeLessThan(25);
    }
  });

  it("blinks", () => {
    expect(Math.min(...times(8).map((time) => performanceAt(time).lidL))).toBeLessThan(0.4);
  });

  it("keeps glasses where they were put until told otherwise", () => {
    const acting: Beat[] = [{ at: 0, glasses: "up" }, { at: 1, expression: "happy" }, { at: 2, glasses: "on" }];
    expect(performanceAt(1.9, { acting }).glasses).toBeCloseTo(1);
    expect(performanceAt(4, { acting }).glasses).toBeCloseTo(0);
    expect(() => performanceAt(0, { acting: [{ at: 0, glasses: "off" as never }] })).toThrow(/down/);
  });

  it("gives each manner its own pace and posture", () => {
    const acting: Beat[] = [{ at: 0 }, { at: 1, gesture: "cheer" }];
    const at = (pace: number) => performanceAt(1.3, { acting, manner: { energy: 1, pace, posture: { nod: -0.2 } } });
    expect(at(1.5).handR.y).toBeLessThan(at(0.7).handR.y);
    expect(at(1).nod - performanceAt(1.3, { acting }).nod).toBeCloseTo(-0.2);
    expect(() => extendCharacter("juno", { manner: { energy: 9 } })).toThrow(/energy/);
  });

  it("names the problem in wrong directions", () => {
    const play = (...acting: Beat[]) => () => performanceAt(0, { acting });
    expect(play({ at: 9, expression: "hapy" as never })).toThrow(/happy/);
    expect(play({ at: 2 }, { at: 1 })).toThrow(/time order/);
    expect(play({ at: 0, walkTo: 900, speed: 0 })).toThrow(/above 0/);
    expect(play({ at: 0, walkTo: 3000 }, { at: 0.5, walkTo: 0 })).toThrow(/arrives/);
  });
});

describe("walking", () => {
  for (const to of [900, -900, 60, 333]) {
    it(`never slides a foot that stands, and arrives exactly (${to})`, () => {
      const acting: Beat[] = [{ at: 0, walkTo: to }];
      const at = (time: number) => performanceAt(time, { acting });
      for (const time of times(6, 1 / 120)) {
        const [a, b] = [at(time), at(time + 1 / 120)];
        for (const foot of ["footL", "footR"] as const) {
          if (a[foot].y === 0 && b[foot].y === 0) {
            expect(Math.abs(a.x + a[foot].x - b.x - b[foot].x)).toBeLessThan(1);
          }
        }
        expect(Math.abs(a.x - b.x)).toBeLessThan(6);
      }
      expect(at(6).x).toBeCloseTo(to);
      expect(at(6).footR.x).toBeCloseTo(62);
    });
  }
});

describe("lip sync", () => {
  const line = (cues: readonly MouthCue[]): Speech[] => [{ start: 1, end: 2, cues }];
  const cues: MouthCue[] = [{ at: 1, shape: "open", open: 1 }, { at: 1.4, shape: "closed", open: 0.1 }, { at: 1.6, shape: "wide", open: 0.5 }];

  it("opens for vowels, closes for m, b and p, and rests in silence", () => {
    expect(mouthAt(1.2, line(cues))?.mouthOpen).toBeGreaterThan(25);
    expect(mouthAt(1.5, line(cues))?.mouthOpen).toBe(0);
    expect(mouthAt(0.5, line(cues))).toBeNull();
    expect(performanceAt(3, { speech: line(cues) }).mouthOpen).toBe(0);
  });

  it("moves from spelling until there is audio, and closes in pauses", () => {
    const made = cuesFromWords([{ text: "Mama,", start: 0, end: 0.4 }, { text: "wow", start: 1, end: 1.3 }]);
    expect(made.map(({ shape }) => shape)).toEqual(["closed", "open", "closed", "open", "rest", "round", "rest"]);
    expect(made.every(({ at }, index) => index === 0 || at >= (made[index - 1]?.at ?? 0))).toBe(true);
  });
});

describe("designs", () => {
  it("keeps hands at the same part of every body", () => {
    for (const design of Object.values(characters)) {
      const body = bodyOf(design);
      expect(placeHand({ x: 0, y: -338 }, design, body).y).toBeCloseTo(body.neck);
      expect(placeHand({ x: 0, y: -590 }, design, body).y).toBeCloseTo(body.crown);
    }
    const same = placeHand({ x: 218, y: -412 }, characters.juno, bodyOf(characters.juno));
    expect(same.x).toBeCloseTo(218);
    expect(same.y).toBeCloseTo(-412);
  });

  it("changes only what is named, and rejects values that cannot be drawn", () => {
    const mo = extendCharacter("juno", { id: "mo", colors: { top: "#F2B134" }, proportions: { legs: 1.3 } });
    expect(mo).toMatchObject({ id: "mo", hair: "quiff", colors: { top: "#F2B134", skin: characters.juno.colors.skin }, proportions: { legs: 1.3, arms: 1 } });
    expect(() => extendCharacter("juno", { proportions: { legs: 0 } })).toThrow(/legs/);
    expect(() => extendCharacter("juno", { colors: { top: "red" } })).toThrow(/#3BCEAC/);
    expect(() => extendCharacter("jun" as never, {})).toThrow(/juno/);
  });

  it("mixes colours and stretches paths", () => {
    expect(tint("#000000", "#FFFFFF", 0.5)).toBe("#808080");
    expect(brightness("#FFFFFF")).toBeCloseTo(255);
    expect(stretch("M 10 20 L -5 4", 2, 0.5)).toBe("M 20 10 L -10 2");
    expect(stretch(`M ${3e-7} 20 L ${-2.5e-9} 4`, 2, 0.5)).toBe("M 0 10 L 0 2");
  });
});
