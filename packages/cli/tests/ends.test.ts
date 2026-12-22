import { describe, expect, it } from "vitest";
import type { HeardSound } from "../../engine/src/audio/heard.tsx";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { Recording } from "../src/balance.ts";
import { measureEnds, stopsIn } from "../src/ends.ts";

const RATE = 1000;
/** A tone that small speakers can play, shaped over time. */
const tone = (seconds: number, shape: (t: number) => number) =>
  new Recording(new Float32Array(seconds * RATE).map((_, i) => (i % 2 ? -1 : 1) * shape(i / RATE)), RATE);
const files: Record<string, Recording> = {
  "voice.wav": tone(4, () => 0.1), "steady.wav": tone(10, () => 0.05), "chopped.wav": tone(10, (t) => (t < 6 ? 0.05 : 0.004)),
  "ringing.wav": tone(10, (t) => (t < 6 ? 0.05 : Math.max(0.004, 0.05 * Math.exp((6 - t) * 2)))),
  "hit.wav": tone(3, (t) => 0.3 * Math.exp(-t * 3)), "short.wav": tone(0.5, () => 0.1),
};
const load = (src: string) => Promise.resolve(files[src] ?? null);
const plan = (music: string | null = null) => ({
  fps: 10, durationInFrames: 100, music: music && { src: music, volume: 1, duckTo: 1, fadeIn: 0, fadeOut: 1 },
  scenes: [
    { id: "a", from: 0, durationInFrames: 50, hush: [], narration: [{ id: "a-1", text: "one", at: 0, seconds: 4, file: "voice.wav", words: [] }] },
    { id: "b", from: 50, durationInFrames: 50, hush: [], narration: [] },
  ],
}) as unknown as VideoPlan;
const play = (src: string, from: number, to: number, volume = 0.5): HeardSound[] =>
  Array.from({ length: to - from }, (_, i) => ({ src, ambience: false, volume, frame: from + i, start: from, second: i / 10, rate: 1 }));
const messages = async (heard: HeardSound[], music: string | null = null) => (await measureEnds(plan(music), heard, load)).findings.map(({ message }) => message);

describe("measureEnds", () => {
  it("finds music that stops dead, and accepts music that rings out", async () => {
    expect((await messages([], "chopped.wav"))[0]).toMatch(/chopped\.wav stops dead at 6\.0s.*ring/);
    expect(await messages([], "ringing.wav")).toEqual([]);
    expect(await messages([], "steady.wav")).toEqual([]);
    // Short notes with gaps are music.
    expect(stopsIn(Array.from({ length: 200 }, (_, i) => (i % 6 < 2 ? 1 : 0.001)))).toEqual([]);
  });
  it("accepts an effect that was faded out before its own end", async () => {
    const faded = play("hit.wav", 43, 47).map((sound, i) => ({ ...sound, volume: [0.5, 0.25, 0.05, 0.002][i] ?? 0 }));
    expect((await messages(faded)).filter((message) => message.includes("cut off"))).toEqual([]);
  });
  it("finds effects that the end of their scene cuts off, and says where to put them", async () => {
    expect((await messages(play("hit.wav", 46, 50)))[0]).toMatch(/hit\.wav is cut off at 5\.0s, where scene "a" ends.*`sounds`/);
    expect((await messages(play("hit.wav", 96, 100)))[0]).toMatch(/end of the video/);
    expect(await messages(play("hit.wav", 55, 85))).toEqual([]);
  });
  it("finds files that stop abruptly", async () => {
    expect((await messages(play("short.wav", 55, 60)))[0]).toMatch(/file short\.wav stops abruptly/);
    // Rendered later than its own end, as in a preview of one scene.
    expect(await messages(play("short.wav", 55, 80).slice(10))).toEqual([]);
  });
  it("measures single effects against the voice", async () => {
    const { effects } = await measureEnds(plan(), play("hit.wav", 60, 90, 0.5), load);
    expect(effects[0]).toMatchObject({ name: "hit.wav", at: 6 });
    expect(effects[0]?.above).toBeCloseTo(1, 0);
    expect((await messages(play("hit.wav", 10, 40, 1)))[0]).toMatch(/covers the voice: 7 dB louder/);
    expect((await messages(play("hit.wav", 60, 90, 0.01)))[0]).toMatch(/cannot be heard on a phone/);
  });
});
