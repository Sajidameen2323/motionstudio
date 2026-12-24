import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { accountVoices, audition, pitchOf } from "../src/voice/audition.ts";
import type { VoiceProvider } from "../src/voice/providers.ts";
import { makeVoice } from "../src/voice/voice.ts";

const RATE = 24_000;
/** Like a voice: a low tone with weaker ones above it. */
const hum = (hz: number, seconds = 1) => ({ rate: RATE, data: Float32Array.from({ length: seconds * RATE }, (_, i) => [1, 0.6, 0.4].reduce((sum, loud, k) => sum + loud * 0.2 * Math.sin((2 * Math.PI * hz * (k + 1) * i) / RATE), 0)) });
const line = (id: string, text: string) => ({ id, text, say: text, speaker: "narrator", recording: null });
const plan = { voices: { narrator: { kokoro: "bm_george", like: "own.wav", speed: 0.9 } }, scenes: [{ id: "a", narration: [line("a-1", "Short."), line("a-2", "The longest line of them all.")] }] } as unknown as VideoPlan;
const provider = (paid = false) => ({
  name: paid ? "elevenlabs" : "kokoro", paid, settings: () => ({ voice: "x", model: "m", speed: 1 }), speak: vi.fn<VoiceProvider["speak"]>(() => Promise.resolve({ samples: hum(110), words: [] })),
}) satisfies VoiceProvider;

describe("pitchOf", () => {
  it("finds how high a voice is, and nothing in silence", () => {
    for (const hz of [85, 146, 210]) expect(Math.abs((pitchOf(hum(hz)) ?? 0) / hz - 1)).toBeLessThan(0.05);
    expect(pitchOf({ rate: RATE, data: new Float32Array(RATE) })).toBeNull();
  });
});

describe("audition", () => {
  it("speaks the longest line once in each voice, at the project's pace, and never for money", async () => {
    const folder = mkdtempSync(path.join(os.tmpdir(), "ms-audition-"));
    try {
      const free = provider();
      const { text, candidates } = await audition(plan, folder, free, ["bm_lewis", "am_onyx", "bm_lewis"]);
      expect(text).toBe("The longest line of them all.");
      expect(candidates.map(({ voice }) => voice)).toEqual(["bm_lewis", "am_onyx"]);
      expect(free.speak).toHaveBeenCalledWith(text, { kokoro: "bm_lewis", speed: 0.9 });
      expect(candidates[0]?.wordsPerMinute).toBeCloseTo(360);
      await expect(audition(plan, folder, provider(true), ["a"])).rejects.toThrow("free");
      await expect(audition(plan, folder, free, [])).rejects.toThrow("--voices");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe("a paid voice", () => {
  it("is never spoken by a stock voice that nobody chose", async () => {
    const paid = provider(true);
    await expect(makeVoice(plan, os.tmpdir(), paid, { log: () => undefined })).rejects.toThrow("No elevenlabs voice chosen for narrator");
    expect(paid.speak).not.toHaveBeenCalled();
  });
  it("can be found by what the service says about it", async () => {
    const request = vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify({ voices: [{ voice_id: "v1", name: "Harry", labels: { accent: "american", gender: "male", use_case: "characters_animation" } }, { voice_id: "v2", name: "Own" }] }))));
    expect(await accountVoices("key", request)).toEqual([{ id: "v1", name: "Harry", about: "male, american, characters animation" }, { id: "v2", name: "Own", about: "" }]);
    await expect(accountVoices("", request)).rejects.toThrow("ELEVENLABS_API_KEY");
  });
});
