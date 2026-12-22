// Playing and mixing recorded instruments. Used for the built-in tunes, and for a score of your own (see projects/two-bombs/score.ts).
import { writeFileSync } from "node:fs";
import { instrument, RATE, type InstrumentName } from "./instruments.ts";

/** Writes a sound file. */
export const wav = (file: string, channels: Float32Array[], rate: number) => {
  const length = channels[0]?.length ?? 0;
  const data = Buffer.alloc(44 + length * channels.length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(channels.length, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * channels.length * 2, 28);
  data.writeUInt16LE(channels.length * 2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(data.length - 44, 40);
  for (let i = 0; i < length; i++) {
    channels.forEach((channel, c) =>
      data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channel[i] ?? 0)) * 32767), 44 + (i * channels.length + c) * 2),
    );
  }
  writeFileSync(file, data);
};

/** Same noise on every run. */
export const noise = (seed: number) => {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
};

/** One note on a recorded instrument: the nearest recording, played faster or slower. MIDI 60 is middle C. */
export const play = (name: InstrumentName, midi: number, seconds: number, release = 0.12): Float32Array => {
  const zones = instrument(name);
  const zone = zones.reduce((best, next) => (Math.abs(next.midi - midi) < Math.abs(best.midi - midi) ? next : best));
  const step = 2 ** ((midi - zone.midi) / 12);
  const { samples } = zone;
  const length = Math.min(Math.floor((samples.length - 3) / step), Math.round((seconds + release) * RATE));
  return Float32Array.from({ length }, (_, i) => {
    const at = i * step;
    const k = Math.floor(at);
    const f = at - k;
    const [a, b, c, d] = [samples[Math.max(0, k - 1)] ?? 0, samples[k] ?? 0, samples[k + 1] ?? 0, samples[k + 2] ?? 0];
    const value = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    return value * Math.min(1, (length - i) / (release * RATE));
  });
};

/** A small hall: eight delays that feed themselves and lose their highs, then two that smear the result. */
export const hall = (input: Float32Array, offset: number): Float32Array => {
  const out = new Float32Array(input.length);
  for (const size of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
    const line = new Float32Array(size + offset);
    let dull = 0;
    for (let i = 0; i < input.length; i++) {
      const k = i % line.length;
      const value = line[k] ?? 0;
      dull = value * 0.65 + dull * 0.35;
      line[k] = (input[i] ?? 0) + dull * 0.82;
      out[i] = (out[i] ?? 0) + value / 8;
    }
  }
  for (const size of [556, 341]) {
    const line = new Float32Array(size + offset);
    for (let i = 0; i < out.length; i++) {
      const k = i % line.length;
      const value = line[k] ?? 0;
      const entry = out[i] ?? 0;
      line[k] = entry + value * 0.5;
      out[i] = value - entry * 0.5;
    }
  }
  return out;
};
