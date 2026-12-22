import type { VoicedSpan } from "../../../engine/src/timeline/speech.ts";

export interface Samples {
  data: Float32Array;
  rate: number;
}

const WINDOW = 0.01;
const decibels = (value: number) => 10 ** (value / 20);

/** Find speech between pauses. The threshold follows the loudest part, so quiet recordings work too. */
export const voicedSpans = ({ data, rate }: Samples, minPause = 0.15): VoicedSpan[] => {
  const size = Math.round(rate * WINDOW);
  const levels: number[] = [];
  for (let i = 0; i < data.length; i += size) {
    const part = data.subarray(i, i + size);
    levels.push(Math.sqrt(part.reduce((sum, value) => sum + value * value, 0) / part.length));
  }
  const threshold = levels.reduce((max, level) => Math.max(max, level), 0) * decibels(-35);
  if (threshold === 0) return [];
  const spans: [number, number][] = [];
  levels.forEach((level, index) => {
    if (level < threshold) return;
    const start = index * WINDOW;
    const last = spans.at(-1);
    if (last && start - last[1] < minPause) last[1] = start + WINDOW;
    else spans.push([start, start + WINDOW]);
  });
  // A click or breath is not a phrase.
  return spans.filter(([start, end]) => end - start >= 0.05);
};

/** Cut silence off both ends, leaving a little so words do not start abruptly. */
export const trimSilence = (samples: Samples, margin = 0.04): { samples: Samples; removed: number } => {
  const { data, rate } = samples;
  const spans = voicedSpans(samples);
  const first = spans[0];
  const last = spans.at(-1);
  if (!first || !last) return { samples, removed: 0 };
  const from = Math.max(0, Math.round((first[0] - margin) * rate));
  const to = Math.min(data.length, Math.round((last[1] + margin * 2) * rate));
  return { samples: { data: data.slice(from, to), rate }, removed: from / rate };
};

/**
 * Shortens every pause inside a line that lasts longer than `longest`. Voice models breathe at odd
 * moments, and a hole in the middle of a sentence sounds broken. Cuts inside silence, with a short fade.
 */
export const tighten = (samples: Samples, longest = 0.24): Samples => {
  const { data, rate } = samples;
  const spans = voicedSpans(samples, 0.1);
  const pieces: Float32Array[] = [];
  const edge = longest / 2;
  let from = 0;
  for (const [index, [, end]] of spans.entries()) {
    const next = spans[index + 1];
    if (!next || next[0] - end <= longest) continue;
    pieces.push(data.slice(from, Math.round((end + edge) * rate)));
    from = Math.round((next[0] - edge) * rate);
  }
  pieces.push(data.slice(from));
  const fade = Math.round(0.006 * rate);
  for (const [index, piece] of pieces.entries()) {
    for (let i = 0; i < Math.min(fade, piece.length); i++) {
      if (index > 0) piece[i] = (piece[i] ?? 0) * (i / fade);
      const last = piece.length - 1 - i;
      if (index < pieces.length - 1) piece[last] = (piece[last] ?? 0) * (i / fade);
    }
  }
  return join(pieces.map((piece) => ({ data: piece, rate })), 0);
};

export const join = (parts: readonly Samples[], pause: number): Samples => {
  const rate = parts[0]?.rate ?? 24_000;
  const gap = Math.round(pause * rate);
  const length = parts.reduce((sum, part) => sum + part.data.length, 0) + gap * Math.max(0, parts.length - 1);
  const data = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    data.set(part.data, offset);
    offset += part.data.length + gap;
  }
  return { data, rate };
};

/** Bring every voice to the same level, so speakers and providers match. Peaks stay below -1.5 dB. */
export const levelVoice = (samples: Samples, target = -19): Samples => {
  const { data, rate } = samples;
  let energy = 0;
  let count = 0;
  for (const [start, end] of voicedSpans(samples)) {
    for (const value of data.subarray(Math.round(start * rate), Math.round(end * rate))) {
      energy += value * value;
      count += 1;
    }
  }
  if (energy === 0) return samples;
  const peak = data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  const gain = Math.min(decibels(target) / Math.sqrt(energy / count), decibels(-1.5) / peak);
  return { data: data.map((value) => value * gain), rate };
};

/** 16-bit mono WAV file. */
export const toWav = ({ data, rate }: Samples): Buffer => {
  const file = Buffer.alloc(44 + data.length * 2);
  file.write("RIFF", 0);
  file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(data.length * 2, 40);
  data.forEach((value, i) => file.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), 44 + i * 2));
  return file;
};
