import { describe, expect, it } from "vitest";
import { defineVideo, extendStyle, styles, type SceneInput, type VideoInput } from "../src/index";

const scene = (id: string, seconds: number, extra: Partial<SceneInput> = {}): SceneInput => ({
  id, seconds, component: () => null, ...extra,
});
const plan = (scenes: SceneInput[], extra: Partial<VideoInput> = {}) =>
  defineVideo({ id: "test", style: "minimal-vector", scenes, ...extra }).plan;

describe("defineVideo", () => {
  it("places scenes back to back for cuts", () => {
    const result = plan([scene("a", 2), scene("b", 3)]);
    expect(result.scenes.map(({ from }) => from)).toEqual([0, 60]);
    expect(result.durationInFrames).toBe(150);
  });

  it("overlaps scenes during a transition", () => {
    const fade = { transitionOut: { type: "fade", duration: 0.5 } } as const;
    const result = plan([scene("a", 2, fade), scene("b", 3)]);
    expect(result.scenes[1]?.from).toBe(45);
    expect(result.durationInFrames).toBe(135);
  });

  it("keeps the same seconds at another frame rate", () => {
    expect(plan([scene("a", 2)], { fps: 60 }).durationInFrames).toBe(120);
  });

  it.each([
    ["no scenes", () => plan([]), /no scenes/],
    ["duplicate ids", () => plan([scene("a", 1), scene("a", 1)]), /share the id "a"/],
    ["bad ids", () => plan([scene("My Scene", 1)]), /kebab-case/],
    ["zero length", () => plan([scene("a", 0)]), /at least one frame/],
    ["a transition after the last scene", () => plan([scene("a", 1, { transitionOut: { type: "fade" } })]), /nothing to transition to/],
    ["transitions longer than a scene", () => plan([scene("a", 1, { transitionOut: { type: "fade", duration: 2 } }), scene("b", 3)]), /transitions need/],
    ["odd frame sizes", () => plan([scene("a", 1)], { format: { width: 101, height: 100, safe: { top: 0, right: 0, bottom: 0, left: 0 } } }), /even whole numbers/],
  ])("rejects %s", (_, run, message) => {
    expect(run).toThrow(message);
  });
});

describe("narration", () => {
  it("queues lines one after another and defaults the speaker", () => {
    const lines = [{ text: "one two three four" }, { text: "five six", speaker: "robot" }];
    const [first, second] = plan([scene("a", 5, { narration: lines })]).scenes[0]?.narration ?? [];
    expect(first).toMatchObject({ id: "a-1", speaker: "narrator", at: 0 });
    expect(second).toMatchObject({ id: "a-2", speaker: "robot", at: first?.seconds });
  });

  it("warns when the words do not fit the scene", () => {
    const { warnings } = plan([scene("a", 1, { narration: "far too many words for one single second" })]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/needs about 3\.1s/);
  });

  it("warns when two lines overlap", () => {
    const narration = [{ text: "one two three four five" }, { text: "six", at: 0.5 }];
    expect(plan([scene("a", 5, { narration })]).warnings[0]).toMatch(/before the previous line ends/);
  });
});

describe("extendStyle", () => {
  it("changes only what is named and leaves the original alone", () => {
    const night = extendStyle("cartoon", { id: "night", palette: { background: "#000000" } });
    expect(night.palette).toEqual({ ...styles.cartoon.palette, background: "#000000" });
    expect(night.motion).toEqual(styles.cartoon.motion);
    expect(styles.cartoon.palette.background).not.toBe("#000000");
  });
});
