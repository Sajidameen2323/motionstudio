import type { PlannedLine } from "../timeline/plan";
import type { MouthCue, SpokenWord } from "../timeline/speech";
import type { Pose } from "./pose";

type Mouth = Pick<Pose, "mouthWidth" | "mouthOpen" | "teeth" | "tongue">;

const mouth = (mouthWidth: number, mouthOpen: number, teeth = 0, tongue = 0.4): Mouth => ({ mouthWidth, mouthOpen, teeth, tongue });

/** What the lips do for each group of sounds. `mouthOpen` is for a loud moment. */
const SHAPES: Record<string, Mouth> = {
  rest: mouth(36, 0),
  closed: mouth(32, 0),
  teeth: mouth(33, 8, 1, 0),
  round: mouth(17, 22, 0, 0.2),
  open: mouth(38, 34, 0.5, 0.7),
  wide: mouth(46, 18, 0.8, 0.4),
  mid: mouth(34, 20, 0.4, 0.5),
  tongue: mouth(36, 15, 0.6, 1),
  narrow: mouth(36, 10, 0.9, 0.2),
};

const LETTERS: [RegExp, string][] = [
  [/[mbp]/, "closed"], [/[fv]/, "teeth"], [/[ouw]/, "round"], [/a/, "open"], [/[eiy]/, "wide"], [/l/, "tongue"],
];

/** Stand-in mouth movement from spelling, used until `ms voice` has measured real audio. */
export const cuesFromWords = (words: readonly SpokenWord[]): MouthCue[] =>
  words.flatMap((word, index) => {
    const shapes = [...word.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")]
      .map((letter) => LETTERS.find(([pattern]) => pattern.test(letter))?.[1] ?? "narrow")
      .filter((shape, at, all) => shape !== all[at - 1]);
    const each = (word.end - word.start) / Math.max(1, shapes.length);
    const cues: MouthCue[] = shapes.map((shape, at) => ({ at: word.start + at * each, shape, open: 0.8 }));
    const next = words[index + 1];
    return !next || next.start - word.end > 0.12 ? [...cues, { at: word.end, shape: "rest", open: 0 }] : cues;
  });

export interface Speech { start: number; end: number; cues: readonly MouthCue[] }

/** The lines one speaker says in a scene, ready for `mouthAt`. */
export const speechOf = (lines: readonly PlannedLine[], speaker: string): Speech[] =>
  lines
    .filter((line) => line.speaker === speaker)
    .map((line) => ({
      start: line.at, end: line.at + line.seconds,
      cues: line.mouth.length > 0 ? line.mouth : cuesFromWords(line.words),
    }));

/** Seconds the lips take to reach the next shape. They start before the sound, as real ones do. */
const TRAVEL = 0.07;

/** Mouth at a moment, or null while silent. */
export const mouthAt = (time: number, speech: readonly Speech[]): (Mouth & { open: number }) | null => {
  const line = speech.find(({ start, end }) => time >= start - TRAVEL && time < end + 0.1);
  if (!line) return null;
  const shapeOf = (cue: MouthCue | undefined) => {
    const shape = SHAPES[cue?.shape ?? "rest"] ?? mouth(34, 20, 0.4, 0.5);
    const open = cue?.open ?? 0;
    return { ...shape, mouthOpen: shape.mouthOpen * (0.4 + 0.6 * open), open };
  };
  const index = line.cues.findLastIndex((cue) => cue.at - TRAVEL <= time);
  const cue = line.cues[index];
  const now = shapeOf(cue);
  if (!cue) return now;
  const before = shapeOf(line.cues[index - 1]);
  const t = Math.min(1, (time - cue.at + TRAVEL) / TRAVEL);
  const between = (a: number, b: number) => a + (b - a) * t;
  return {
    mouthWidth: between(before.mouthWidth, now.mouthWidth), mouthOpen: between(before.mouthOpen, now.mouthOpen),
    teeth: between(before.teeth, now.teeth), tongue: between(before.tongue, now.tongue), open: between(before.open, now.open),
  };
};
