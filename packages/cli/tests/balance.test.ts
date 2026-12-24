import { describe, expect, it } from "vitest";
import type { HeardSound } from "../../engine/src/audio/heard.tsx";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { balanceFindings, measureBalance, Recording, settleMusic } from "../src/balance.ts";

const RATE = 1000;
/** A steady sound of this length and level in dB. */
const steady = (seconds: number, level: number) =>
  new Recording(new Float32Array(seconds * RATE).map((_, i) => (i % 2 ? -1 : 1) * 10 ** (level / 20)), RATE);
const files: Record<string, Recording> = {
  "voice/a.wav": steady(4, -20), "wind.wav": steady(10, -20), "loop.wav": steady(1, -20), "music.wav": steady(3, -16),
  "hit.wav": new Recording(new Float32Array(4 * RATE).map((_, i) => (i % 2 ? -1 : 1) * Math.exp(-i / 150)), RATE),
};
const load = (src: string) => Promise.resolve(files[src] ?? null);
const plan = (music: Partial<VideoPlan["music"]> | null = null) => ({
  fps: 10, durationInFrames: 100, music: music && { src: "music.wav", volume: 0.4, duckTo: 0.35, fadeIn: 0, fadeOut: 0, ...music },
  scenes: [{ id: "a", from: 10, durationInFrames: 90, hush: [], narration: [{ id: "a-1", text: "one two", at: 1, seconds: 4, file: "voice/a.wav", words: [] }] }],
}) as unknown as VideoPlan;
/** The voice is heard from frame 20 to 60. */
const playing = (src: string, volume: number, { from = 0, to = 100, ambience = false } = {}): HeardSound[] =>
  Array.from({ length: to - from }, (_, i) => ({ src, ambience, volume, frame: from + i, start: from, second: i / 10, rate: 1 }));
const messages = async (heard: HeardSound[], music: Parameters<typeof plan>[0] = null) =>
  balanceFindings(await measureBalance(plan(music), heard, load)).map(({ message }) => message);

describe("measureBalance", () => {
  it("measures how far a background stays below the voice", async () => {
    const [wind] = await measureBalance(plan(), playing("wind.wav", 0.1), load);
    expect(wind).toMatchObject({ kind: "background", name: "wind.wav", below: 20, at: 2, text: "one two" });
  });
  it("catches wind that covers the voice, also if it is played as a Sound", async () => {
    const [message] = await messages(playing("wind.wav", 0.7));
    expect(message).toMatch(/wind\.wav is only 3 dB below the voice at 2\.0s \("one two"\).*multiply its volume by 0\.14.*Ambience/);
    expect((await messages(playing("wind.wav", 1).map((sound) => ({ ...sound, volume: 2 }))))[0]).toContain("6 dB louder than the voice");
  });
  it("accepts soft ambience, short hits, and noise between the lines", async () => {
    expect(await messages(playing("loop.wav", 0.1, { ambience: true }))).toEqual([]);
    expect(await messages(playing("hit.wav", 1, { from: 30, to: 70 }))).toEqual([]);
    expect(await messages(playing("wind.wav", 1, { from: 62 }))).toEqual([]);
  });
  it("adds up one file that plays several times, and repeats ambience", async () => {
    const twice = [...playing("wind.wav", 0.1), ...playing("wind.wav", 0.1, { from: 1 })];
    expect((await measureBalance(plan(), twice, load))[0]?.below).toBeCloseTo(17, 0);
    expect((await measureBalance(plan(), playing("loop.wav", 0.1, { ambience: true }), load))[0]?.below).toBe(20);
  });
  it("compares ducked music without a render, and only lines inside the range", async () => {
    expect((await measureBalance(plan({}), [], load))[0]).toMatchObject({ kind: "music", below: 13.1 });
    expect((await messages([], { volume: 1, duckTo: 1 }))[0]).toMatch(/Music music\.wav is 4 dB louder.*duckTo/);
    expect(await measureBalance(plan({}), playing("wind.wav", 1), load, { from: 0, to: 40 })).toEqual([]);
  });
  it("warns about music that nobody hears: too quiet, or too deep for a phone", async () => {
    expect((await messages([], { volume: 0.2, duckTo: 0.2 }))[0]).toMatch(/can hardly be heard on a phone: usually 24 dB/);
    files["deep.wav"] = new Recording(new Float32Array(3 * RATE).map((_, i) => 0.35 * Math.sin((2 * Math.PI * 45 * i) / RATE)), RATE);
    const deep = await measureBalance(plan({ src: "deep.wav", volume: 0.5, duckTo: 0.7 }), [], load);
    expect(deep[0]?.below).toBeLessThan(12);
    expect(balanceFindings(deep)[0]?.message).toMatch(/middle range/);
    expect(await messages([], { volume: 0.5, duckTo: 0.4 })).toEqual([]);
  });
  it("sets the music line by line, whatever the loudness of the track or the voice", async () => {
    const steps = (levels: number[]) => new Recording(new Float32Array(levels.length * 4 * RATE).map((_, i) => (i % 2 ? -1 : 1) * 10 ** ((levels[Math.floor(i / 4 / RATE)] ?? 0) / 20)), RATE);
    files["quiet.wav"] = steady(4, -26);
    files["uneven.wav"] = steps([-20, -23, -20, -40]);
    const spoken = (track: string, under = 10, measured = true) => ({
      ...plan({ src: track, measured, under, ducks: null }), durationInFrames: 160,
      scenes: [0, 1, 2, 3].map((n) => ({ id: `s${n}`, from: n * 40, durationInFrames: 40, hush: [], narration: [{ id: `s${n}-1`, text: "one", at: 0, seconds: 4, file: n === 1 ? "quiet.wav" : "voice/a.wav", words: [] }] })),
    }) as unknown as VideoPlan;
    const below = async (one: VideoPlan) => {
      const level = await settleMusic(one, load);
      const music = one.music && { ...one.music, ...level };
      return (await measureBalance({ ...one, music }, [], load))[0];
    };
    // A steady track 20 dB louder or quieter ends at the same place, also under the quiet voice.
    files["loud.wav"] = steady(16, -10);
    files["soft.wav"] = steady(16, -30);
    for (const track of ["loud.wav", "soft.wav"]) {
      for (const under of [10, 14]) {
        const found = await below(spoken(track, under));
        for (const value of [found?.usual ?? 0, found?.below ?? 0]) expect(Math.abs(value - under), `${track} ${under}`).toBeLessThan(1);
      }
    }
    // One faint passage is raised, but not turned into a loud one, and never above what the engine can play.
    const uneven = await settleMusic(spoken("uneven.wav"), load);
    expect(uneven?.ducks).toHaveLength(4);
    expect(uneven?.volume).toBeLessThanOrEqual(2);
    const usual = (uneven?.ducks ?? []).toSorted((a, b) => a - b)[2] ?? 0;
    expect((uneven?.ducks[3] ?? 0) / usual).toBeLessThanOrEqual(10 ** (4 / 20) + 0.01);
    expect(await settleMusic(spoken("loud.wav", 10, false), load)).toBeNull();
  });
  it("ignores sounds it cannot read", async () => {
    expect(await messages(playing("https://example.com/a.mp3", 1))).toEqual([]);
  });
});
