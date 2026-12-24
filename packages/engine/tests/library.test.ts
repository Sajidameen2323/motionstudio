import { describe, expect, it } from "vitest";
import { cameraAt, defineVideo, type PlannedLine, type SceneInput, type VideoInput, type VoiceClip } from "../src/index";
import { ambienceAt, HEADROOM, hushSpans, musicVolumeAt, speechSpans, tailAt } from "../src/audio/mix";
import { cueIn } from "../src/timeline/context";
import { timeWords, wordsOf } from "../src/timeline/speech";
import { captionPages } from "../src/typography/captions";

const scene = (id: string, extra: Partial<SceneInput> = {}): SceneInput => ({
  id, seconds: 5, component: () => null, ...extra,
});
const plan = (scenes: SceneInput[], extra: Partial<VideoInput> = {}) =>
  defineVideo({ id: "test", style: "minimal-vector", scenes, ...extra }).plan;
const clip = (text: string, seconds: number, extra: Partial<VoiceClip> = {}): VoiceClip => ({
  text, seconds, speaker: "narrator", file: "voice/x.wav", source: "test",
  words: timeWords(text, [[0, seconds]]), ...extra,
});

describe("word timing", () => {
  it("keeps lone punctuation with the word before it", () => {
    expect(wordsOf("wait - what?")).toEqual(["wait -", "what?"]);
  });

  it("places each phrase between its own pauses", () => {
    const words = timeWords("One, two three.", [[0.1, 0.5], [1, 2]]);
    expect(words[0]).toMatchObject({ start: 0.1, end: 0.5 });
    expect(words[1]?.start).toBe(1);
    expect(words[2]?.end).toBeCloseTo(2);
  });

  it("never starts a word inside a pause when the pauses do not match the punctuation", () => {
    const words = timeWords("alpha beta gamma delta", [[0, 1], [3, 4]]);
    expect(words.every(({ start }) => start < 1 || start >= 3)).toBe(true);
    expect(words.at(-1)?.end).toBeCloseTo(4);
  });
});

describe("voice in the plan", () => {
  const spoken = scene("a", { narration: "one two", seconds: "narration" });

  it("uses measured lengths, and sizes the scene from them", () => {
    const result = plan([spoken], { voice: { lines: { "a-1": clip("one two", 3) } } });
    expect(result.scenes[0]?.narration[0]).toMatchObject({ seconds: 3, measured: true, file: "voice/x.wav" });
    expect(result.durationInFrames).toBe(Math.round(3.8 * 30));
    expect(result.warnings).toEqual([]);
  });

  it("never plays audio that belongs to other words or another speaker", () => {
    for (const stale of [clip("one three", 3), clip("one two", 3, { speaker: "robot" })]) {
      const result = plan([spoken], { voice: { lines: { "a-1": stale } } });
      expect(result.scenes[0]?.narration[0]).toMatchObject({ file: null, measured: false });
      expect(result.warnings[0]).toMatch(/changed since its audio was made/);
    }
  });

  it("starts speech after an incoming transition", () => {
    const fade = { transitionOut: { type: "fade", duration: 0.5 } } as const;
    expect(plan([scene("z", fade), spoken]).scenes[1]?.narration[0]?.at).toBe(0.5);
  });

  it("rejects a narration length without narration, and music volumes out of range", () => {
    expect(() => plan([scene("a", { seconds: "narration" })])).toThrow(/has none/);
    expect(() => plan([scene("a")], { music: { src: "x", volume: 3 } })).toThrow(/from 0 to 1/);
  });
});

describe("cues", () => {
  const lines = plan([scene("a", { narration: "The ball falls. The ball bounces!" })]).scenes[0]?.narration as PlannedLine[];
  it("finds words and phrases whatever their case and punctuation", () => {
    expect(cueIn(lines, "bounces")).toBe(lines[0]?.words[5]?.start);
    expect(cueIn(lines, "the ball", 2)).toBe(lines[0]?.words[3]?.start);
  });
  it("lists what is spoken when a cue is missing", () => {
    expect(() => cueIn(lines, "rocket")).toThrow(/The ball falls/);
  });
});

describe("captions", () => {
  const pages = (text: string, max: number) =>
    captionPages(timeWords(text, [[0, 5]]), max).map((page) => page.map((word) => word.text).join(" "));
  it("breaks at punctuation, keeps every word and respects the limit", () => {
    const text = "Every picture on a screen is standing still. Motion begins.";
    const result = pages(text, 7);
    expect(result.join(" ")).toBe(text);
    expect(result).toContain("Motion begins.");
    expect(result.every((page) => page.split(" ").length <= 7)).toBe(true);
  });
  it("does not end a page on an article or preposition", () => {
    expect(pages("Every picture on a screen is standing still.", 7)[0]).toBe("Every picture");
  });
});

describe("cameraAt", () => {
  const frame = { width: 1000, height: 500 };
  it("rests in the middle without shots, and blends zoom by ratio", () => {
    expect(cameraAt(3, [], frame)).toEqual({ x: 500, y: 250, zoom: 1, rotate: 0 });
    const shots = [{ at: 0, zoom: 1 }, { at: 2, zoom: 4, ease: "linear" as const }];
    expect(cameraAt(1, shots, frame).zoom).toBeCloseTo(2);
  });
  it("shakes only between the impact and its end", () => {
    const shaken = (time: number) => cameraAt(time, [], frame, [{ at: 1, duration: 0.5 }]).y;
    expect(shaken(0.9)).toBe(250);
    expect(shaken(1)).not.toBe(250);
    expect(shaken(1.5)).toBe(250);
  });
  it("rejects a zoom of zero", () => {
    expect(() => cameraAt(0, [{ at: 0, zoom: 0 }], frame)).toThrow(/above 0/);
  });
});

describe("music", () => {
  const music = { src: "", volume: 0.4, duckTo: 0.25, ducks: null, fadeIn: 1, fadeOut: 1 };
  const at = (time: number, speech: [number, number][] = [[4, 6], [6.8, 8]]) => musicVolumeAt(time, 20, music, speech);
  it("fades at both ends and ducks under speech without pumping between lines", () => {
    expect(at(0)).toBe(0);
    expect(at(20)).toBe(0);
    expect(at(2)).toBeCloseTo(0.4);
    expect(at(5)).toBeCloseTo(0.1);
    expect(at(6.4)).toBeCloseTo(0.1);
    expect(at(12)).toBeCloseTo(0.4);
  });
  it("gives each line its own level, and glides from one to the next", () => {
    const own = (time: number) => musicVolumeAt(time, 20, { ...music, ducks: [0.5, 0.25] }, [[4, 6], [6.8, 8]]);
    expect([own(5), own(7.4)]).toEqual([expect.closeTo(0.2), expect.closeTo(0.1)]);
    expect(own(6.4)).toBeCloseTo(0.15);
    expect(own(12)).toBeCloseTo(0.4);
  });
  it("is measured, unless the video sets its level by hand", () => {
    const musicOf = (music?: Parameters<typeof plan>[1]) => plan([scene("a")], { preset: "science", ...music }).music;
    expect(musicOf()).toMatchObject({ measured: true, under: 10, makeRoom: 0, ducks: null });
    expect(musicOf({ music: { src: "x", under: 14 } })).toMatchObject({ measured: true, under: 14 });
    expect(musicOf({ music: { src: "x", volume: 1, duckTo: 1 } })).toMatchObject({ measured: false, volume: 1, duckTo: 1 });
    expect(() => musicOf({ music: { src: "x", volume: 1, under: 10 } })).toThrow(/not both/);
    expect(() => musicOf({ music: { src: "x", under: 3 } })).toThrow(/6 to 20/);
    expect(() => musicOf({ music: { src: "x", makeRoom: 20 } })).toThrow(/0 to 12/);
  });
  it("puts characters into the space of their scene, and leaves the narrator outside", () => {
    const narration = [{ text: "One." }, { text: "Two.", speaker: "bea" }, { text: "Three.", speaker: "bea", space: "none" as const }, { text: "Four.", space: "cave" as const }];
    expect(plan([scene("a", { seconds: 9, space: "hall", narration })]).scenes[0]?.narration.map(({ space }) => space)).toEqual([null, "hall", null, "cave"]);
    expect(plan([scene("a", { space: "hall", narration: "One." })]).warnings.join()).toContain("the narrator stays outside");
    expect(() => plan([scene("a", { space: "moon" as "hall" })])).toThrow(/Valid: room, hall, cave/);
  });
  it("almost stops in a hush, from a time or a spoken word", () => {
    const planned = plan([scene("a"), scene("b", { seconds: 8, narration: "one two three", hush: [{ from: "two", to: 5 }, { from: 6 }] })]);
    const [first, second] = hushSpans(planned);
    const start = (planned.scenes[1]?.from ?? 0) / planned.fps;
    expect(first).toEqual([start + (planned.scenes[1]?.narration[0]?.words[1]?.start ?? 0), start + 5]);
    expect(second).toEqual([start + 6, start + 8]);
    const volume = (time: number) => musicVolumeAt(time, 20, music, [], [[8, 10]]);
    expect([volume(7.9), volume(12)]).toEqual([0.4, 0.4]);
    // Never to nothing: a silent room sounds like a fault.
    expect([volume(8.6), volume(9.9)]).toEqual([expect.closeTo(0.04), expect.closeTo(0.04)]);
    expect(() => plan([scene("a", { hush: { from: 2, to: 1 } })])).toThrow(/ends before/);
  });
  it("never jumps: every change of the music is gradual", () => {
    const volume = (time: number) => musicVolumeAt(time, 20, { ...music, duckTo: 0.1 }, [[4, 6]], [[8, 10]]);
    const steps = Array.from({ length: 599 }, (_, i) => Math.abs(volume((i + 1) / 30) - volume(i / 30)));
    expect(Math.max(...steps)).toBeLessThan(0.06);
    // It goes down before the first word, and comes back slower.
    expect(volume(4)).toBeCloseTo(0.04);
    expect(volume(6.35)).toBeLessThan(0.3);
  });
  it("lets an effect end softly", () => {
    expect([tailAt(2), tailAt(0.25), tailAt(0)]).toEqual([1, 0.5, 0]);
  });
  it("carries sounds of a scene over its cuts, on a word or before it starts", () => {
    const planned = plan([scene("a"), scene("b", { narration: "one two", sounds: [{ name: "thud", at: -0.5 }, { name: "chime", at: "two" }] })]);
    expect(planned.scenes[1]?.sounds).toEqual([{ name: "thud", at: -0.5 }, { name: "chime", at: planned.scenes[1]?.narration[0]?.words[1]?.start }]);
  });
  it("keeps ambience soft at its ends and below speech", () => {
    const sea = { start: 2, seconds: 10, volume: 0.3, duckTo: 0.4, fade: 1 };
    const volume = (time: number) => ambienceAt(time, sea, [[6, 8]]);
    expect([volume(0), volume(10)]).toEqual([0, 0]);
    expect(volume(2)).toBeCloseTo(0.3);
    expect(volume(5)).toBeCloseTo(0.12);
    expect(volume(8)).toBeCloseTo(0.3);
  });
  it("leaves headroom for voice and music together", () => {
    expect(HEADROOM * (1 + 0.4)).toBeLessThan(1);
  });
  it("finds speech in video time", () => {
    const voice = { lines: { "b-1": clip("one two", 2) } };
    expect(speechSpans(plan([scene("a"), scene("b", { narration: "one two" })], { voice }))).toEqual([[5, 7]]);
  });
});
