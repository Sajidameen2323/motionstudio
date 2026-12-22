import { describe, expect, it } from "vitest";
import { mouthCues, shapesOf } from "../src/voice/mouth.ts";

describe("mouth shapes", () => {
  const names = (phonemes: string) => shapesOf(phonemes).map(({ shape }) => shape);

  it("turns sounds into what the lips do, ignoring stress marks", () => {
    expect(names("bˈʌtən")).toEqual(["closed", "open", "narrow", "mid", "narrow"]);
    expect(names("fˈoːɹ")).toEqual(["teeth", "round", "narrow"]);
  });

  it("follows the loudness of the audio and closes after the last word", async () => {
    const rate = 16_000;
    const data = Float32Array.from({ length: rate }, (_, i) => Math.sin(i / 8) * (i < rate / 2 ? 0.5 : 0.02));
    const cues = await mouthCues([{ text: "mama", start: 0, end: 0.5 }, { text: "papa", start: 0.5, end: 1 }], { data, rate });
    const open = (from: number, to: number) => Math.max(...cues.filter(({ at }) => at >= from && at < to).map((cue) => cue.open));
    expect(open(0, 0.5)).toBeGreaterThan(open(0.5, 1) * 5);
    expect(cues.at(-1)).toEqual({ at: 1, shape: "rest", open: 0 });
  });

  it("still moves for words with no known sounds", async () => {
    const cues = await mouthCues([{ text: "…", start: 0, end: 0.4 }], { data: new Float32Array(8000).fill(0.2), rate: 16_000 });
    expect(cues.length).toBeGreaterThan(2);
  });
});
