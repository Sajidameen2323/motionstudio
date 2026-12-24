import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { readStereo } from "../src/media.ts";
import { makeRoom, placeVoice } from "../src/mixing.ts";
import { heldFindings } from "../src/renderer.ts";
import { toWav } from "../src/voice/samples.ts";

const RATE = 48_000;
const folder = mkdtempSync(path.join(tmpdir(), "motionstudio-mixing-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
const file = (name: string) => path.join(folder, name);
const tones = (seconds: number, pitches: number[], until = seconds) =>
  new Float32Array(seconds * RATE).map((_, i) => (i < until * RATE ? pitches.reduce((sum, hz) => sum + 0.1 * Math.sin((2 * Math.PI * hz * i) / RATE), 0) : 0));
/** How loud one tone is on the left side, in dB, between two seconds. */
const toneAt = (data: Float32Array, hz: number, from: number, to: number) => {
  let [a, b] = [0, 0];
  const [start, end] = [Math.round(from * RATE), Math.round(to * RATE)];
  for (let i = start; i < end; i++) {
    a += (data[i * 2] ?? 0) * Math.sin((2 * Math.PI * hz * i) / RATE);
    b += (data[i * 2] ?? 0) * Math.cos((2 * Math.PI * hz * i) / RATE);
  }
  return 20 * Math.log10((2 * Math.hypot(a, b)) / (end - start) + 1e-9);
};
const powerOf = (data: Float32Array, from: number, to: number) => {
  const part = data.subarray(Math.round(from * RATE) * 2, Math.round(to * RATE) * 2);
  return 10 * Math.log10(part.reduce((sum, value) => sum + value ** 2, 0) / part.length + 1e-12);
};

describe("makeRoom", () => {
  it("takes the range of the voice out of the music only while somebody speaks, and repeats a short track", async () => {
    writeFileSync(file("music.wav"), toWav({ data: tones(3, [200, 2500]), rate: RATE }));
    await makeRoom({ music: file("music.wav"), seconds: 8, speech: [[2, 5]], decibels: 6, output: file("room.wav") });
    const [before, after] = [await readStereo(file("music.wav"), RATE), await readStereo(file("room.wav"), RATE)];
    expect(after.length).toBe(8 * RATE * 2);
    // One channel becomes two without a loss: the tone was made with 0.1, which is -20 dB.
    expect(toneAt(after, 200, 0.5, 1)).toBeCloseTo(-20, 1);
    const change = (hz: number, from: number, original: number) => toneAt(after, hz, from, from + 0.5) - toneAt(before, hz, original, original + 0.5);
    expect(change(2500, 3.5, 0.5)).toBeCloseTo(-6, 0);
    expect(Math.abs(change(200, 3.5, 0.5))).toBeLessThan(0.5);
    for (const [at, original] of [[0.5, 0.5], [6.5, 0.5]] as const) expect(Math.abs(change(2500, at, original))).toBeLessThan(0.1);
  });
});

describe("placeVoice", () => {
  it("keeps the words in place and as loud, and lets the echo ring after them", async () => {
    writeFileSync(file("voice.wav"), toWav({ data: tones(1, [300, 700, 1500]), rate: RATE }));
    const dry = await readStereo(file("voice.wav"), RATE);
    expect(toneAt(dry, 700, 0, 1)).toBeCloseTo(-20, 1);
    const tails: number[] = [];
    for (const space of ["room", "hall", "cave"] as const) {
      await placeVoice(file("voice.wav"), space, file(`${space}.wav`));
      const wet = await readStereo(file(`${space}.wav`), RATE);
      // Before the first echo arrives, it is exactly the voice.
      expect(Math.max(...Array.from({ length: 300 }, (_, i) => Math.abs((wet[i] ?? 0) - (dry[i] ?? 0))))).toBeLessThan(1e-3);
      expect(Math.abs(powerOf(wet, 0, 1) - powerOf(dry, 0, 1))).toBeLessThan(1.5);
      expect(powerOf(wet, 1.02, 1.12)).toBeLessThan(powerOf(dry, 0, 1) - 6);
      tails.push(powerOf(wet, 1.35, 1.4));
    }
    // A small room is quiet again soon, a cave is not.
    expect(tails).toEqual(tails.toSorted((a, b) => a - b));
    expect((tails[2] ?? 0) - (tails[0] ?? 0)).toBeGreaterThan(15);
  });
});

it("warns when one hit pushes the whole mix down", () => {
  expect(heldFindings(3)).toEqual([]);
  expect(heldFindings(11)[0]?.message).toMatch(/11 dB too loud/);
});
