import { random } from "remotion";
import { MotionStudioError } from "./errors";

export interface SeededRandom {
  /** A number from `min` (inclusive) to `max` (exclusive). */
  range: (key: string | number, min: number, max: number) => number;
  /** A whole number from `min` to `max`, both inclusive. */
  int: (key: string | number, min: number, max: number) => number;
  /** One item from a list. */
  pick: <T>(key: string | number, items: readonly T[]) => T;
}

/**
 * Repeatable randomness. The same seed and key always give the same value, in any frame, on any
 * machine. `Math.random()` is banned by lint because it makes frames flicker.
 * @capability core
 * @example const rng = createRandom("stars"); const x = rng.range(`x-${i}`, 0, width)
 */
export const createRandom = (seed: string): SeededRandom => {
  const value = (key: string | number) => random(`${seed}:${key}`);
  return {
    range: (key, min, max) => min + value(key) * (max - min),
    int: (key, min, max) => min + Math.floor(value(key) * (max - min + 1)),
    pick: (key, items) => {
      if (items.length === 0) throw new MotionStudioError("random pick needs a non-empty list.");
      return items[Math.floor(value(key) * items.length)] as (typeof items)[number];
    },
  };
};
