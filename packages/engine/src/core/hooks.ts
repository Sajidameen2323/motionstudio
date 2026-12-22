import { useCurrentFrame, useVideoConfig } from "remotion";
import { useMaybeStyle, useStyle } from "../styles/context";
import { keyframesAt, motionAt, stagger } from "./motion";
import type { Keyframe, MotionSpec, StaggerOptions } from "./motion";

export interface Clock {
  /** Seconds since the current scene started. */
  time: number;
  /** Length of the current scene in seconds. */
  duration: number;
  /** 0 at the start of the scene, 1 at its last frame. */
  progress: number;
  frame: number;
  fps: number;
}

/**
 * Time in the current scene, in steps if the style moves like stop motion. This is the only clock: everything that moves derives from it.
 * @capability core
 * @example const { time, progress } = useClock()
 */
export const useClock = (): Clock => {
  const now = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const rate = useMaybeStyle()?.medium.rate ?? 0;
  const frame = rate > 0 ? Math.floor((Math.floor((now * rate) / fps + 1e-6) * fps) / rate + 1e-6) : now;
  return {
    frame,
    fps,
    time: frame / fps,
    duration: durationInFrames / fps,
    progress: Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1))),
  };
};

/**
 * Animate one number. Defaults for easing and tempo come from the active style.
 * @capability core
 * @preview easing-curves
 * @example const y = useMotion({ from: 80, to: 0, at: 0.4, duration: "medium", ease: "overshoot" })
 */
export const useMotion = (spec: MotionSpec): number =>
  motionAt(useClock().time, spec, useStyle().motion);

/**
 * Animate one number through several steps.
 * @capability core
 * @example const scale = useKeyframes([{ at: 0, value: 1 }, { at: 0.2, value: 1.3 }, { at: 0.6, value: 1 }])
 */
export const useKeyframes = (frames: readonly Keyframe[]): number =>
  keyframesAt(useClock().time, frames);

/**
 * A `stagger` function that follows the active style's tempo.
 * @capability core
 * @example const startOf = useStagger({ gap: "loose", at: 0.5 }); const at = startOf(index)
 */
export const useStagger = (options: StaggerOptions = {}): ((index: number) => number) => {
  const { tempo } = useStyle().motion;
  return (index) => stagger(index, options, tempo);
};
