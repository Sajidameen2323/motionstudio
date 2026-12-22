import { resolveEase, type Ease } from "./easing";
import { finite, MotionStudioError } from "./errors";
import { resolveDuration, resolveGap, type Duration, type Gap } from "./tokens";

export interface MotionSpec {
  from: number;
  to: number;
  /** Start time in seconds, relative to the current scene. Default 0. */
  at?: number;
  /** Duration token or seconds. Default "medium". */
  duration?: Duration;
  /** Easing token or custom curve. Default comes from the active style. */
  ease?: Ease;
}

export interface MotionDefaults {
  /** Speed multiplier applied to duration tokens. 2 is twice as fast. */
  tempo: number;
  ease: Ease;
}

export const baseMotion: MotionDefaults = { tempo: 1, ease: "enter" };

/**
 * Value of one move at a given time. Holds `from` before it starts and `to` after it ends.
 * Pure: use it outside React, or to sample a motion at another time. In components prefer `useMotion`.
 * @capability core
 * @example const x = motionAt(1.2, { from: 0, to: 400, at: 1, duration: "slow" })
 */
export const motionAt = (
  time: number,
  spec: MotionSpec,
  defaults: MotionDefaults = baseMotion,
): number => {
  finite(spec.from, "motion `from`");
  finite(spec.to, "motion `to`");
  const at = finite(spec.at ?? 0, "motion `at`");
  const duration = resolveDuration(spec.duration ?? "medium", defaults.tempo);
  // Resolved before the early returns, so a bad name fails on every frame and not only mid-move.
  const ease = resolveEase(spec.ease ?? defaults.ease);
  if (time < at) return spec.from;
  if (time >= at + duration) return spec.to;
  return spec.from + (spec.to - spec.from) * ease((time - at) / duration);
};

export interface Keyframe {
  /** Time in seconds, relative to the current scene. */
  at: number;
  value: number;
  /** Easing used to arrive at this keyframe. Default "move". */
  ease?: Ease;
}

/**
 * Value of a multi-step move at a given time. Holds the first and last values outside its range.
 * @capability core
 * @example const y = keyframesAt(t, [{ at: 0, value: 0 }, { at: 0.5, value: -200, ease: "enter" }, { at: 1, value: 0, ease: "fall" }])
 */
export const keyframesAt = (time: number, frames: readonly Keyframe[]): number => {
  const first = frames[0];
  if (!first) throw new MotionStudioError("keyframes need at least one entry.");
  // The whole list is checked every time, so a mistake never waits for its moment to play.
  frames.forEach((frame, index) => {
    finite(frame.at, "keyframe `at`");
    finite(frame.value, "keyframe `value`");
    resolveEase(frame.ease ?? "move");
    const before = frames[index - 1];
    if (before && frame.at <= before.at) {
      throw new MotionStudioError(
        `keyframes must be in increasing time order: ${frame.at}s follows ${before.at}s.`,
      );
    }
  });
  let previous = first;
  for (const next of frames.slice(1)) {
    if (time < next.at) {
      return motionAt(time, {
        from: previous.value,
        to: next.value,
        at: previous.at,
        duration: next.at - previous.at,
        ease: next.ease ?? "move",
      });
    }
    previous = next;
  }
  return previous.value;
};

export interface StaggerOptions {
  /** Gap token or seconds between neighbours. Default "normal". */
  gap?: Gap;
  /** Where the wave starts. "center" and "end" need `count`. Default "start". */
  from?: "start" | "center" | "end";
  /** Total number of items. */
  count?: number;
  /** Seconds added to every item. Default 0. */
  at?: number;
}

/**
 * Start time for one item in a staggered group.
 * @capability core
 * @example items.map((item, i) => <Item at={stagger(i, { gap: "loose", at: 0.5 })} />)
 */
export const stagger = (index: number, options: StaggerOptions = {}, tempo = 1): number => {
  const { from = "start", count, at = 0 } = options;
  if (from !== "start" && count === undefined) {
    throw new MotionStudioError(`stagger from "${from}" needs \`count\`.`);
  }
  const last = (count ?? 1) - 1;
  const steps =
    from === "start" ? index : from === "end" ? last - index : Math.abs(index - last / 2);
  return at + steps * resolveGap(options.gap ?? "normal", tempo);
};
