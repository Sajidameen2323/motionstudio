import { finite, MotionStudioError, pick } from "./errors";

/**
 * Named durations in seconds. Animation code should use these names, never loose numbers,
 * so that a style can speed up or slow down a whole video at once.
 * @capability core
 * @example useMotion({ from: 0, to: 1, duration: "fast" })
 */
export const durations = {
  /** 0.1s. A flash or a blink. */
  instant: 0.1,
  /** 0.2s. Impacts and snappy comedy moves. */
  quick: 0.2,
  /** 0.35s. Small elements, short distances. */
  fast: 0.35,
  /** 0.6s. The default for most entrances. */
  medium: 0.6,
  /** 1s. Large elements, long distances. */
  slow: 1,
  /** 1.8s. Camera moves and cinematic reveals. */
  grand: 1.8,
} as const;

/**
 * Named gaps, in seconds, between items that animate one after another.
 * @capability core
 * @example const at = stagger(index, { gap: "tight" })
 */
export const gaps = {
  /** 0.03s. Letters. */
  tight: 0.03,
  /** 0.07s. Words and small icons. */
  normal: 0.07,
  /** 0.15s. Cards and list items. */
  loose: 0.15,
  /** 0.4s. Ideas the viewer must read one at a time. */
  beat: 0.4,
} as const;

export type DurationName = keyof typeof durations;
export type GapName = keyof typeof gaps;
/** A token name, or seconds when the timing comes from content such as narration. */
export type Duration = DurationName | number;
export type Gap = GapName | number;

const toSeconds = (table: Record<string, number>, value: string | number, what: string) => {
  const seconds = typeof value === "number" ? finite(value, what) : pick(table, value, what);
  if (seconds < 0) throw new MotionStudioError(`${what} cannot be negative, got ${seconds}.`);
  return seconds;
};

/** Resolve a duration to seconds. Tempo scales tokens only: explicit seconds are kept as given. */
export const resolveDuration = (value: Duration, tempo = 1): number =>
  toSeconds(durations, value, "duration") / (typeof value === "string" ? tempo : 1);

export const resolveGap = (value: Gap, tempo = 1): number =>
  toSeconds(gaps, value, "gap") / (typeof value === "string" ? tempo : 1);
