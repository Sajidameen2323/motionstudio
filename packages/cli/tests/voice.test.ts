import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlannedLine, VideoPlan, VoiceTrack } from "../../engine/src/timeline/plan.ts";
import { soundFindings } from "../src/inspect.ts";
import { chooseProvider, elevenlabs, settle, softenEnd, wordsFromAlignment, type VoiceProvider } from "../src/voice/providers.ts";
import { join, levelVoice, tighten, toWav, trimSilence, voicedSpans, type Samples } from "../src/voice/samples.ts";
import { checkVoiceFiles, makeVoice } from "../src/voice/voice.ts";

const RATE = 8000;
/** A tone with silence around it, as [silence, tone, silence, ...] lengths in seconds. */
const sound = (...lengths: number[]): Samples =>
  join(
    lengths.map((seconds, i) => ({
      data: Float32Array.from({ length: seconds * RATE }, (_, n) => (i % 2 ? 0.2 * Math.sin(n) : 0)),
      rate: RATE,
    })),
    0,
  );

describe("samples", () => {
  it("finds speech between pauses and ignores short gaps", () => {
    const spans = voicedSpans(sound(0.5, 1, 0.4, 0.5, 0.05, 0.5, 0.3));
    expect(spans).toHaveLength(2);
    expect(spans[0]?.[0]).toBeCloseTo(0.5, 1);
    expect(spans[1]?.[1]).toBeCloseTo(2.95, 1);
  });

  it("trims silence and reports how much was removed", () => {
    const { samples, removed } = trimSilence(sound(0.5, 1, 0.5));
    expect(removed).toBeCloseTo(0.46, 2);
    expect(samples.data.length / RATE).toBeCloseTo(1.12, 1);
  });

  it("brings quiet and loud voices to the same level", () => {
    const rms = ({ data }: Samples) => Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
    const quiet = sound(0, 1);
    const loud = { ...quiet, data: quiet.data.map((v) => v * 4) };
    expect(rms(levelVoice(quiet))).toBeCloseTo(rms(levelVoice(loud)), 3);
  });

  it("shortens long pauses inside a line and leaves the short ones", () => {
    const seconds = (samples: Samples) => tighten(samples).data.length / RATE;
    expect(seconds(sound(0, 1, 0.9, 1))).toBeCloseTo(2.24, 1);
    expect(seconds(sound(0, 1, 0.2, 1))).toBeCloseTo(2.2, 2);
  });
});

const line = (id: string, text: string, extra: Partial<PlannedLine> = {}): PlannedLine => ({
  id, text, say: text, speaker: "narrator", at: 0, seconds: 1, measured: false, file: null, recording: null, space: null, words: [], mouth: [], ...extra,
});
const planOf = (...lines: PlannedLine[]) =>
  ({ fps: 30, voices: { narrator: { kokoro: "af_heart" } }, scenes: [{ id: "a", from: 0, durationInFrames: 90, narration: lines }] }) as unknown as VideoPlan;

describe("makeVoice", () => {
  let directory = "";
  beforeEach(() => (directory = mkdtempSync(path.join(os.tmpdir(), "motionstudio-"))));
  afterEach(() => rmSync(directory, { recursive: true, force: true }));
  const fake = () => {
    const speak = vi.fn((text: string) => Promise.resolve({ samples: sound(0, 1), words: [{ text, start: 0, end: 1 }] }));
    const provider: VoiceProvider = { name: "kokoro", paid: true, settings: ({ speed = 1 }) => ({ voice: "v", model: "m", speed }), speak };
    return { speak, provider };
  };
  const quiet = { log: () => undefined };
  const track = () => JSON.parse(readFileSync(path.join(directory, "voice.json"), "utf8")) as VoiceTrack;

  it("makes each line once, even if it moves, repeats or comes back", async () => {
    const { speak, provider } = fake();
    await makeVoice(planOf(line("a-1", "hello"), line("a-2", "world")), directory, provider, quiet);
    expect(speak).toHaveBeenCalledTimes(2);
    await makeVoice(planOf(line("a-1", "world")), directory, provider, quiet);
    const again = await makeVoice(planOf(line("a-1", "new"), line("a-2", "hello"), line("a-3", "hello")), directory, provider, quiet);
    expect(speak).toHaveBeenCalledTimes(3);
    expect(again).toMatchObject({ made: 1, reused: 2 });
    expect(track().lines["a-2"]).toMatchObject({ text: "hello", seconds: 1, source: "kokoro:v" });
  });

  it("makes a line again when the voice settings change", async () => {
    const { speak, provider } = fake();
    const plan = planOf(line("a-1", "hello"));
    await makeVoice(plan, directory, provider, quiet);
    await makeVoice({ ...plan, voices: { narrator: { kokoro: "af_heart", speed: 1.1 } } }, directory, provider, quiet);
    expect(speak).toHaveBeenCalledTimes(2);
  });

  it("speaks `say` while the line keeps its text", async () => {
    const { speak, provider } = fake();
    await makeVoice(planOf(line("a-1", "hello", { say: "[sigh] hello" })), directory, provider, quiet);
    expect(speak.mock.calls[0]?.[0]).toBe("[sigh] hello");
    expect(track().lines["a-1"]?.text).toBe("hello");
  });

  it("only counts with check, and writes nothing", async () => {
    const { speak, provider } = fake();
    const result = await makeVoice(planOf(line("a-1", "hello")), directory, provider, { ...quiet, check: true });
    expect(result).toMatchObject({ missing: 1, paidCharacters: 5 });
    expect(speak).not.toHaveBeenCalled();
    expect(readdirSync(directory)).toEqual([]);
  });

  it("uses a supplied recording instead of the provider", async () => {
    const { speak, provider } = fake();
    mkdirSync(path.join(directory, "public"));
    writeFileSync(path.join(directory, "public/take.wav"), toWav(sound(0.5, 1, 0.5)));
    await makeVoice(planOf(line("a-1", "hello there", { recording: "take.wav" })), directory, provider, quiet);
    expect(speak).not.toHaveBeenCalled();
    expect(track().lines["a-1"]?.source).toBe("recording:take.wav");
    expect(track().lines["a-1"]?.seconds).toBeCloseTo(1.12, 1);
    expect(track().lines["a-1"]?.words).toHaveLength(2);
  });

  it("rejects recordings that are missing or outside public/", async () => {
    const { provider } = fake();
    const make = (recording: string) => makeVoice(planOf(line("a-1", "x", { recording })), directory, provider, quiet);
    await expect(make("nope.wav")).rejects.toThrow(/does not exist/);
    await expect(make("../secret.wav")).rejects.toThrow(/inside public/);
  });

  it("reports planned audio that is not on disk", () => {
    expect(checkVoiceFiles(planOf(line("a-1", "x", { file: "voice/gone.wav" })), directory)[0]).toMatchObject({ level: "error" });
  });
});

describe("elevenlabs", () => {
  const KEY = "secret-key-123";
  const alignment = (text: string) => ({
    characters: [...text],
    character_start_times_seconds: [...text].map((_, i) => 0.5 + i * 0.1),
    character_end_times_seconds: [...text].map((_, i) => 0.6 + i * 0.1),
  });
  const answer = (body: unknown, status = 200) =>
    vi.fn<typeof fetch>(() => Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body), { status })));

  it("turns character times into words, or gives up if the text differs", () => {
    const words = wordsFromAlignment("Hi you", alignment("Hi you"));
    expect(words?.map(({ text }) => text)).toEqual(["Hi", "you"]);
    expect(words?.[1]?.start).toBeCloseTo(0.8);
    expect(wordsFromAlignment("Hi you", alignment("Hi me"))).toBeNull();
  });

  it("sends the key in a header only, and moves word times with the trimmed audio", async () => {
    const request = answer({ audio_base64: toWav(sound(0.5, 1, 0.5)).toString("base64"), alignment: alignment("Hi you") });
    const { words, samples } = await elevenlabs(KEY, request).speak("Hi you", { elevenlabs: "voice-1", speed: 1.1 });
    const [url, options] = request.mock.calls[0] ?? [];
    expect(String(url)).toContain("/v1/text-to-speech/voice-1/with-timestamps");
    expect(String(url)).not.toContain(KEY);
    expect(String(options?.body)).not.toContain(KEY);
    expect((options?.headers as Record<string, string>)["xi-api-key"]).toBe(KEY);
    expect(JSON.parse(String(options?.body))).toMatchObject({ text: "Hi you", voice_settings: { speed: 1.1 } });
    expect(words[0]?.start).toBeLessThan(0.1);
    expect(samples.data.length / samples.rate).toBeCloseTo(1.12, 1);
  });

  it("moves a word to where it is heard, and shortens a hole between sentences", () => {
    const { samples, words } = settle({
      samples: sound(0, 1, 0.9, 1),
      words: [{ text: "One.", start: 0, end: 1.1 }, { text: "Two", start: 1.1, end: 2.4 }, { text: "three.", start: 2.4, end: 2.9 }],
    });
    expect(samples.data.length / RATE).toBeCloseTo(2.5, 1);
    expect(words.map(({ start }) => Math.round(start * 10) / 10)).toEqual([0, 1.5, 2]);
    expect(words[0]?.end).toBeCloseTo(1, 1);
  });

  it("softens a take that stops in the middle of a sound", () => {
    const samples = { data: new Float32Array(1000).fill(0.5), rate: 1000 };
    softenEnd(samples);
    expect([samples.data[900], samples.data[999]]).toEqual([0.5, 0]);
  });
  it("reads several lines in one take and cuts it between them", async () => {
    // Two tones, 1.0 s apart. The letters lie on them.
    const text = "Hi you. Go now.";
    const starts = [...text].map((_, i) => (i < 8 ? 0.5 + i * 0.1 : 2.3 + (i - 8) * 0.1));
    const request = answer({
      audio_base64: toWav(sound(0.5, 0.8, 1, 0.8, 0.5)).toString("base64"),
      alignment: { characters: [...text], character_start_times_seconds: starts, character_end_times_seconds: starts.map((at) => at + 0.1) },
    });
    const parts = await elevenlabs(KEY, request).together?.(["Hi you.", "Go now."], { elevenlabs: "voice-1", expressive: true });
    expect(request).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(request.mock.calls[0]?.[1]?.body))).toMatchObject({ text, model_id: "eleven_v3" });
    expect(parts?.map(({ words }) => words.map((word) => word.text))).toEqual([["Hi", "you."], ["Go", "now."]]);
    for (const { samples, words } of parts ?? []) {
      expect(samples.data.length / samples.rate).toBeCloseTo(0.92, 1);
      expect(words[0]?.start).toBeLessThan(0.1);
      expect(words[1]?.end).toBeLessThanOrEqual(samples.data.length / samples.rate);
    }
  });

  it.each([[401, /key was refused/], [404, /was not found/], [429, /Too many/], [500, /\[key\]/]])(
    "explains a %i answer without leaking the key",
    async (status, message) => {
      const failure = await elevenlabs(KEY, answer(`bad ${KEY}`, status)).speak("Hi", {}).catch((error: Error) => error);
      expect((failure as Error).message).toMatch(message);
      expect((failure as Error).message).not.toContain(KEY);
    },
  );

  it("is used only when a key is set, unless told otherwise", () => {
    expect(chooseProvider(undefined, "").name).toBe("kokoro");
    expect(chooseProvider(undefined, KEY).name).toBe("elevenlabs");
    expect(chooseProvider("kokoro", KEY).name).toBe("kokoro");
    expect(() => chooseProvider("elevenlabs", "")).toThrow(/ELEVENLABS_API_KEY/);
    expect(() => chooseProvider("other", KEY)).toThrow(/Valid/);
  });
});

describe("soundFindings", () => {
  const record = { plan: planOf(line("a-1", "x", { file: "voice/x.wav" })), range: { from: 0, to: 90 }, scale: 1 };
  it("catches silent narration, distortion and wrong levels", () => {
    expect(soundFindings(null, record)[0]?.level).toBe("error");
    expect(soundFindings(null, undefined)).toEqual([]);
    expect(soundFindings({ integrated: -16, peak: -1.5 }, record)).toEqual([]);
    expect(soundFindings({ integrated: -16, peak: 0.4 }, record)[0]?.message).toMatch(/distort/);
    expect(soundFindings({ integrated: -30, peak: -9 }, record)[0]?.message).toMatch(/quiet/);
    expect(soundFindings({ integrated: -16, peak: -1.5, gaps: [[2, 3.1]] }, record)[0]?.message).toMatch(/from 2\.0s to 3\.1s/);
  });
});
