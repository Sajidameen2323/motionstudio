import { describe, expect, it } from "vitest";
import { definePack } from "../src/packs/pack";
import { resolveCharacter } from "../src/characters/design";
import { gestures, neutral } from "../src/characters/pose";
import { standingOf } from "../src/characters/staging";

describe("standingOf", () => {
  const arun = resolveCharacter("arun");
  it("is in pixels of the stage, wherever the character walks to", () => {
    const [here, there] = [0, 200].map((x) => standingOf({ ...neutral, x }, arun, { x: 500, y: 1000, scale: 0.5 }));
    expect(here?.body.x).toBeCloseTo(500, -1);
    expect(there?.body.x).toBe((here?.body.x ?? 0) + 100);
    expect(here?.body.bottom).toBeLessThan(1000);
    expect(here?.head.y).toBeLessThan(here?.body.top ?? 0);
  });
  it("keeps raised hands out of the own face when the body is turned", () => {
    for (const facing of [-0.42, 0, 0.42]) for (const gesture of ["startle", "cheer", "open-arms", "point-up"] as const) {
      const { head, arms } = standingOf({ ...neutral, ...gestures[gesture], facing }, arun, { x: 500, y: 1000, scale: 1 });
      for (const { points } of arms) {
        const hand = points[2] ?? { x: 0, y: 0 };
        expect(Math.hypot(hand.x - head.x, hand.y - head.y), `${gesture} at ${facing}`).toBeGreaterThan(head.radius * 0.85);
      }
    }
  });
});

it("a pack can say that there is no music under its stories", () => {
  expect(definePack({ id: "quiet", title: "Quiet", style: "cartoon", music: false }).video.music).toBe(false);
  expect("music" in definePack({ id: "usual", title: "Usual", style: "cartoon" }).video).toBe(false);
});
