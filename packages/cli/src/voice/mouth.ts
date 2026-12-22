import { phonemize } from "phonemizer";
import type { MouthCue, SpokenWord } from "../../../engine/src/timeline/speech.ts";
import type { Samples } from "./samples.ts";

/** Sounds that look alike on the lips share a shape. The second number is a relative length. */
const SHAPES: [pattern: RegExp, shape: string, length: number][] = [
  [/[mbp]/, "closed", 0.8],
  [/[fv]/, "teeth", 0.9],
  [/[uʊwoɔɒ]/, "round", 1.4],
  [/[ɑaæʌɐ]/, "open", 1.5],
  [/[iɪjeɛ]/, "wide", 1.3],
  [/[əɚɜɝ]/, "mid", 1],
  [/[θðl]/, "tongue", 0.8],
  [/[tdnszʃʒɹrɾkɡghŋxʔ]/, "narrow", 0.7],
];

/** Mouth shapes of one word's phonemes, with repeats joined. */
export const shapesOf = (phonemes: string): { shape: string; length: number }[] => {
  const result: { shape: string; length: number }[] = [];
  for (const symbol of phonemes) {
    if (symbol === "ː") {
      const last = result.at(-1);
      if (last) last.length *= 1.4;
      continue;
    }
    const match = SHAPES.find(([pattern]) => pattern.test(symbol));
    if (!match) continue;
    const [, shape, length] = match;
    const last = result.at(-1);
    if (last?.shape === shape) last.length += length * 0.6;
    else result.push({ shape, length });
  }
  return result;
};

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Mouth movement for a line: the shapes come from how its words sound, how far the mouth opens
 * comes from how loud the audio is at that moment. Works for any provider and for recordings.
 */
export const mouthCues = async (words: readonly SpokenWord[], { data, rate }: Samples): Promise<MouthCue[]> => {
  const level = (from: number, to: number) => {
    const part = data.subarray(Math.floor(from * rate), Math.max(Math.floor(from * rate) + 1, Math.ceil(to * rate)));
    return Math.sqrt(part.reduce((sum, value) => sum + value * value, 0) / Math.max(1, part.length));
  };
  const cues: MouthCue[] = [];
  for (const [index, word] of words.entries()) {
    const spoken = (await phonemize(word.text, "en-us")).join(" ");
    // Words no phoneme is known for, such as names in another script, still move the mouth.
    const found = shapesOf(spoken);
    const shapes = found.length > 0 ? found : [{ shape: "mid", length: 1 }, { shape: "open", length: 1 }];
    const total = shapes.reduce((sum, { length }) => sum + length, 0);
    let at = word.start;
    for (const { shape, length } of shapes) {
      const seconds = (length / total) * (word.end - word.start);
      cues.push({ at: round(at), shape, open: level(at, at + seconds) });
      at += seconds;
    }
    const next = words[index + 1];
    if (!next || next.start - word.end > 0.12) cues.push({ at: round(word.end), shape: "rest", open: 0 });
  }
  const loud = cues.map(({ open }) => open).filter((open) => open > 0).sort((a, b) => a - b);
  // Scaled to the line's own loud moments, so a quiet speaker still opens their mouth.
  const full = loud[Math.floor(loud.length * 0.85)] ?? 1;
  return cues.map((cue) => ({ ...cue, open: round(Math.min(1, cue.open / full)) }));
};
