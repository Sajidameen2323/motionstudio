import { describe, expect, it } from "vitest";
import {
  createRandom, durations, eases, followThrough, keyframesAt, motionAt, springEase, squashStretch,
  stagger, velocityAt, type EaseName,
} from "../src/index";

describe("easing", () => {
  it.each(Object.keys(eases) as EaseName[])("%s starts at 0 and ends at 1", (name) => {
    expect(eases[name](0)).toBeCloseTo(0, 6);
    expect(eases[name](1)).toBeCloseTo(1, 6);
  });

  it("has no jump at the end of a spring", () => {
    for (const ease of [eases.settle, eases.bouncy, springEase(3, 4)]) {
      expect(Math.abs(ease(0.999) - 1)).toBeLessThan(0.01);
    }
  });

  it("gives overshoot and anticipate the shape they promise", () => {
    const samples = Array.from({ length: 101 }, (_, i) => i / 100);
    expect(Math.max(...samples.map(eases.overshoot))).toBeGreaterThan(1.02);
    expect(Math.min(...samples.map(eases.anticipate))).toBeLessThan(-0.02);
  });
});

describe("motionAt", () => {
  const spec = { from: 10, to: 20, at: 1, duration: 2, ease: "linear" } as const;

  it("holds before, interpolates during and holds after", () => {
    expect([0, 1, 2, 3, 9].map((t) => motionAt(t, spec))).toEqual([10, 10, 15, 20, 20]);
  });

  it("applies tempo to tokens but not to explicit seconds", () => {
    const fast = { tempo: 2, ease: "linear" } as const;
    expect(motionAt(durations.slow / 2, { from: 0, to: 1, duration: "slow" }, fast)).toBe(1);
    expect(motionAt(0.5, { from: 0, to: 1, duration: 1 }, fast)).toBe(0.5);
  });

  it("jumps cleanly when the duration is zero", () => {
    expect(motionAt(1, { from: 0, to: 1, at: 1, duration: 0 })).toBe(1);
  });

  it("names the valid options when given a bad one", () => {
    const bad = { from: 0, to: 1, ease: "boing" as EaseName };
    for (const time of [-1, 0.1, 99]) {
      expect(() => motionAt(time, bad)).toThrow(/Unknown ease "boing"\. Valid: .*overshoot/);
    }
    expect(() => motionAt(0, { from: Number.NaN, to: 1 })).toThrow(/finite/);
    expect(() => motionAt(0, { from: 0, to: 1, duration: -1 })).toThrow(/negative/);
  });
});

describe("keyframesAt", () => {
  it("passes through every keyframe", () => {
    const frames = [{ at: 1, value: 5 }, { at: 2, value: 9 }, { at: 4, value: -3 }];
    expect([0, 1, 2, 4, 10].map((t) => keyframesAt(t, frames))).toEqual([5, 5, 9, -3, -3]);
  });

  it("rejects empty and out-of-order input", () => {
    expect(() => keyframesAt(0, [])).toThrow(/at least one/);
    expect(() => keyframesAt(0, [{ at: 1, value: 0 }, { at: 1, value: 1 }])).toThrow(/increasing/);
  });
});

describe("stagger", () => {
  it("starts from either end or the middle", () => {
    const order = (from: "start" | "center" | "end") =>
      [0, 1, 2].map((i) => stagger(i, { gap: 1, from, count: 3 }));
    expect(order("start")).toEqual([0, 1, 2]);
    expect(order("end")).toEqual([2, 1, 0]);
    expect(order("center")).toEqual([1, 0, 1]);
  });

  it("asks for count when it is needed", () => {
    expect(() => stagger(0, { from: "center" })).toThrow(/needs `count`/);
  });
});

describe("principles", () => {
  it("keeps area constant while squashing", () => {
    for (const amount of [-0.5, 0, 0.4]) {
      const { scaleX, scaleY } = squashStretch(amount);
      expect(scaleX * scaleY).toBeCloseTo(1, 10);
    }
  });

  it("trails by order and measures speed", () => {
    const motion = (t: number) => t * 100;
    expect(followThrough(motion, 1, 2, 0.1)).toBeCloseTo(80);
    expect(velocityAt(motion, 1)).toBeCloseTo(100);
  });
});

describe("createRandom", () => {
  it("repeats for the same seed and differs between seeds", () => {
    expect(createRandom("a").range("x", 0, 1)).toBe(createRandom("a").range("x", 0, 1));
    expect(createRandom("a").range("x", 0, 1)).not.toBe(createRandom("b").range("x", 0, 1));
  });

  it("stays in bounds and reaches both ends", () => {
    const rng = createRandom("bounds");
    const values = Array.from({ length: 300 }, (_, i) => rng.int(i, 1, 3));
    expect(new Set(values)).toEqual(new Set([1, 2, 3]));
  });
});
