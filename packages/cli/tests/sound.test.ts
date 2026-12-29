import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { measureLoudness } from "../src/media.ts";
import { makeSounds, soundJobs, soundService } from "../src/sound.ts";

const KEY = "secret-key";
let directory = "";
beforeEach(() => { directory = mkdtempSync(path.join(os.tmpdir(), "motionstudio-test-")); });
afterEach(() => { rmSync(directory, { recursive: true, force: true }); });

const wish = (wishes: unknown) => { writeFileSync(path.join(directory, "sounds.json"), JSON.stringify(wishes)); };
/** Half a second of silence, then a tone for one second. */
const tone = () => {
  const file = path.join(directory, "tone.mp3");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=d=1", "-af", "volume=-20dB,adelay=500:all=1", file]);
  return readFileSync(file);
};

describe("soundJobs", () => {
  it("asks for models that stay, and for music without a singer", () => {
    const [door, rain, theme, story] = soundJobs({
      door: { effect: "a door", seconds: 2 }, rain: { effect: "rain", seconds: 20, loop: true }, theme: { music: "calm piano", seconds: 40 },
      story: { music: "strings", parts: [{ name: "Calm", seconds: 10, styles: ["soft"] }, { name: "Storm", seconds: 5, styles: ["drums"] }] },
    });
    expect(door?.body).toEqual({ text: "a door", duration_seconds: 2, model_id: "eleven_text_to_sound_v3" });
    expect(rain).toMatchObject({ kind: "loop", body: { loop: true } });
    expect(theme?.body).toMatchObject({ model_id: "music_v2_5", music_length_ms: 40_000, force_instrumental: true });
    expect(story).toMatchObject({ seconds: 15, body: { composition_plan: { chunks: [{ duration_ms: 10_000, positive_styles: ["strings", "soft", "instrumental"] }, { duration_ms: 5000 }] } } });
  });

  it("explains what is wrong with a wish", () => {
    expect(() => soundJobs({ Door: { effect: "a", seconds: 1 } })).toThrow("lower-case");
    expect(() => soundJobs({ a: { effect: "a", music: "b", seconds: 5 } })).toThrow("either");
    expect(() => soundJobs({ a: { effect: "a", seconds: 31 } })).toThrow("0.5 to 30");
    expect(() => soundJobs({ a: { effect: "a", second: 3 } })).toThrow("unknown: second");
    expect(() => soundJobs({ a: { music: "a", parts: [{ name: "x", seconds: 2, styles: ["y"] }, { name: "z", seconds: 9, styles: ["y"] }] } })).toThrow('"x" must be from 3');
  });
});

describe("soundService", () => {
  it("says whether ElevenLabs can be used, without the key", async () => {
    const answer = (body: unknown, status = 200) => vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
    expect(await soundService("", answer({}))).toMatchObject({ available: false });
    expect(await soundService(KEY, answer({ tier: "starter", character_count: 100, character_limit: 400 }))).toEqual({ available: true, message: expect.stringContaining("300 of 400") as string });
    expect((await soundService(KEY, answer({ tier: "free", character_count: 0, character_limit: 9 }))).message).toContain("Effects only");
    expect(await soundService(KEY, answer({ tier: "starter", character_count: 9, character_limit: 9 }))).toMatchObject({ available: false });
    const refused = await soundService(KEY, answer({ detail: `bad ${KEY}` }, 401));
    expect(refused.available).toBe(false);
    expect(refused.message).not.toContain(KEY);
  });
});

describe("makeSounds", () => {
  it("spends nothing on a check, pays once for each take, and starts effects at once", async () => {
    const sound = tone();
    const request = vi.fn<typeof fetch>(() => Promise.resolve(new Response(new Uint8Array(sound))));
    const options = { key: KEY, request, log: () => undefined };
    wish({ hit: { effect: "a hit", seconds: 1.5 } });
    expect(await makeSounds(directory, { ...options, check: true })).toEqual({ made: 0, reused: 0, missing: 1 });
    expect(request).not.toHaveBeenCalled();
    const said: string[] = [];
    expect(await makeSounds(directory, { ...options, log: (line) => said.push(line) })).toEqual({ made: 1, reused: 0, missing: 0 });
    const seconds = Number(/: ([\d.]+)s$/.exec(said.at(-1) ?? "")?.[1]);
    expect(seconds).toBeGreaterThan(0.9);
    expect(seconds).toBeLessThan(1.15);
    // It came 38 dB below full, and can be heard now.
    const { peak } = await measureLoudness(path.join(directory, "public/sound/hit.wav"));
    expect(peak).toBeGreaterThan(-5);
    expect(peak).toBeLessThan(-1);
    // Another take, then back to the first: only the new one is paid for.
    wish({ hit: { effect: "a hit", seconds: 1.5, take: 2 } });
    await makeSounds(directory, options);
    wish({ hit: { effect: "a hit", seconds: 1.5 } });
    expect(await makeSounds(directory, { ...options, key: undefined })).toEqual({ made: 0, reused: 1, missing: 0 });
    expect(request).toHaveBeenCalledTimes(2);
    expect(readdirSync(path.join(directory, "sounds"))).toHaveLength(2);
    expect(readdirSync(path.join(directory, "public/sound"))).toEqual(["hit.wav"]);
  });

  it("pays once for a sound of the user's library, whichever video asks first", async () => {
    const sound = tone();
    const request = vi.fn<typeof fetch>(() => Promise.resolve(new Response(new Uint8Array(sound))));
    const library = path.join(directory, "library");
    const options = { key: KEY, request, library, log: () => undefined };
    wish({ ping: { from: "phone-message" } });
    expect(await makeSounds(directory, options)).toMatchObject({ made: 1 });
    expect(readdirSync(path.join(directory, "public/sound"))).toEqual(["ping.wav"]);
    wish({ other: { from: "phone-message" } });
    expect(await makeSounds(directory, { ...options, key: undefined })).toEqual({ made: 0, reused: 1, missing: 0 });
    expect(request).toHaveBeenCalledTimes(1);
    // The library itself finds the same file.
    expect(await makeSounds(library, { ...options, check: true })).toMatchObject({ reused: 1 });
    wish({ a: { from: "nothing-like-it" } });
    await expect(makeSounds(directory, options)).rejects.toThrow("water-drop");
    wish({ a: { from: "match", seconds: 3 } });
    await expect(makeSounds(directory, options)).rejects.toThrow("only");
  });

  it("keeps the key out of messages, and leaves no half file", async () => {
    wish({ theme: { music: "calm", seconds: 10 } });
    const request = vi.fn<typeof fetch>(() => Promise.resolve(new Response(`no ${KEY}`, { status: 402 })));
    const failed = makeSounds(directory, { key: KEY, request, log: () => undefined });
    await expect(failed).rejects.toThrow("Music needs a paid one");
    await expect(failed).rejects.not.toThrow(KEY);
    expect(existsSync(path.join(directory, "public/sound/theme.wav"))).toBe(false);
  });
});
