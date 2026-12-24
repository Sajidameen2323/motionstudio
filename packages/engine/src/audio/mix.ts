import type { PlannedMusic, VideoPlan } from "../timeline/plan";

/**
 * Applied to every sound, so that voice, music and effects can play together without distorting.
 * `ms preview` and `ms render` bring the finished mix back up to a normal level.
 */
export const HEADROOM = 0.5;

/** When someone speaks, in seconds from the start of the video. Only lines that have audio. */
export const speechSpans = (plan: VideoPlan): [start: number, end: number][] =>
  plan.scenes.flatMap((scene) =>
    scene.narration
      .filter((line) => line.file !== null)
      .map((line): [number, number] => {
        const start = scene.from / plan.fps + line.at;
        return [start, start + line.seconds];
      }),
  );

/** Where the music is nearly silent, in seconds from the start of the video. */
export const hushSpans = (plan: VideoPlan): [start: number, end: number][] =>
  plan.scenes.flatMap((scene) => scene.hush.map(([from, to]): [number, number] => [scene.from / plan.fps + from, scene.from / plan.fps + to]));

const RAMP = 0.35;
/** After speech the music comes back slower than it went, so that nobody notices it. */
const RISE = 0.7;
/** Long enough for the last notes to ring out. A faster drop sounds like a fault. */
const STOP = 0.6;
const RETURN = 0.8;
/** The last part of an effect whose scene ends, or that is stopped by `seconds`. */
export const TAIL = 0.5;
/** 0 to 1, slow at both ends: a straight line can be heard as an edge. */
const soft = (k: number) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
/** What is left of an effect, `left` seconds before it has to be over. */
export const tailAt = (left: number, tail = TAIL): number => soft(left / tail);
/** What is left of it. A dead line sounds like a mistake, so the room never goes fully silent. */
const UNDER = 0.1;

/** 1 while someone speaks, 0 when nobody does, and every value between them shortly before and after. */
export const underSpeechAt = (time: number, speech: readonly (readonly [number, number])[]): number => {
  const near = Math.max(0, ...speech.map(([start, end]) => (time < start ? 1 - (start - time) / RAMP : time > end ? 1 - (time - end) / RISE : 1)));
  const between = speech.some(
    ([, end], i) => time >= end && speech.some(([next], j) => j !== i && next >= time && next - end < 1.4),
  );
  return between ? 1 : soft(near);
};

/**
 * Places a voice can sound in: `space` of a scene or of a line. Heard in `ms preview` and `ms render`, not in Studio.
 * - `room`: small and close. You notice it only when it is gone.
 * - `hall`: a church, a station, a large empty building.
 * - `cave`: long and dark. For single short lines.
 * @capability audio
 * @preview effects
 * @example { id: "chapel", seconds: 5, component: Chapel, space: "hall", narration: [{ speaker: "marcus", text: "Who is there?" }] }
 */
export const spaces = {
  // seconds: until the echo is gone. delay: before it begins. bright: its highest tones, in Hz. below: dB below the voice.
  room: { seconds: 0.4, delay: 0.008, bright: 6000, below: 13 },
  hall: { seconds: 1.8, delay: 0.025, bright: 4500, below: 13 },
  cave: { seconds: 2.8, delay: 0.045, bright: 3000, below: 11 },
} satisfies Record<string, { seconds: number; delay: number; bright: number; below: number }>;

export type SpaceName = keyof typeof spaces;

/** Where `ms` puts the sounds it has mixed for a render, inside the public folder of the bundle. */
export const mixedMusic = (video: string) => `mixed/${video}/music.wav`;
export const mixedVoice = (file: string, space: SpaceName) => `mixed/${space}/${file}`;

/** What is left of the music under speech. It glides from the level of one line to that of the next, so no step can be heard. */
const duckAt = (time: number, { duckTo, ducks }: Pick<PlannedMusic, "duckTo" | "ducks">, speech: readonly (readonly [number, number])[]): number => {
  if (!ducks) return duckTo;
  // Even within a line. The way to the next one takes the pause between them, and a little of both.
  const points = speech.flatMap(([start, end], i): [number, number][] => {
    const edge = Math.min(0.3, (end - start) / 2);
    return [[start + edge, ducks[i] ?? duckTo], [end - edge, ducks[i] ?? duckTo]];
  }).sort(([a], [b]) => a - b);
  const next = points.findIndex(([at]) => at > time);
  const after = next < 0 ? points.at(-1) : points[next];
  const before = next <= 0 ? after : points[next - 1];
  if (!before || !after) return duckTo;
  return after[0] === before[0] ? after[1] : before[1] + (after[1] - before[1]) * ((time - before[0]) / (after[0] - before[0]));
};

/**
 * Music volume at a moment: faded at both ends, and lowered shortly before and while someone speaks. Every change is gradual.
 * Gaps between lines too short for a full return stay lowered, so the music does not pump.
 */
export const musicVolumeAt = (
  time: number,
  total: number,
  music: Pick<PlannedMusic, "volume" | "duckTo" | "ducks" | "fadeIn" | "fadeOut">,
  speech: readonly (readonly [number, number])[],
  hush: readonly (readonly [number, number])[] = [],
): number => {
  const ducked = underSpeechAt(time, speech);
  const fadeIn = music.fadeIn > 0 ? Math.min(1, time / music.fadeIn) : 1;
  const fadeOut = music.fadeOut > 0 ? Math.min(1, Math.max(0, total - time) / music.fadeOut) : 1;
  const heard = Math.min(1, ...hush.map(([from, to]) =>
    time < from ? 1 : time < to ? 1 - (1 - UNDER) * soft((time - from) / STOP) : UNDER + (1 - UNDER) * soft((time - to) / RETURN)));
  return heard * music.volume * (1 - ducked * (1 - duckAt(time, music, speech))) * Math.min(fadeIn, fadeOut);
};

/** Ambience volume, `time` seconds after it began: faded at both ends, and slowly lowered around speech (in scene seconds). */
export const ambienceAt = (
  time: number,
  { start, seconds, volume, duckTo, fade }: { start: number; seconds: number; volume: number; duckTo: number; fade: number },
  speech: readonly (readonly [number, number])[],
): number => {
  const now = start + time;
  const distance = Math.min(...speech.map(([from, to]) => Math.max(from - now, now - to, 0)), Infinity);
  const ducked = Math.max(0, 1 - distance / 0.5);
  const edge = fade > 0 ? Math.max(0, Math.min(1, time / fade, (seconds - time) / fade)) : 1;
  return volume * (1 - ducked * (1 - duckTo)) * edge * edge;
};
