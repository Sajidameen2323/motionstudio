import { finite } from "./errors";

/**
 * Squash and stretch that preserves area, so a deformed shape still reads as the same mass.
 * Positive stretches along Y, negative squashes. 0 is at rest.
 * @capability principles
 * @preview squash-stretch
 * @example const { scaleX, scaleY } = squashStretch(-0.3)
 */
export const squashStretch = (amount: number): { scaleX: number; scaleY: number } => {
  const scaleY = Math.max(0.1, 1 + finite(amount, "squashStretch amount"));
  return { scaleX: 1 / scaleY, scaleY };
};

/**
 * Follow-through and overlapping action: makes a part trail what it is attached to,
 * by sampling the same motion slightly in the past. `order` 1 is the first trailing part, 2 the next.
 * @capability principles
 * @preview follow-through
 * @example const tailAngle = followThrough(bodyAngleAt, time, 2)
 */
export const followThrough = (
  motion: (time: number) => number,
  time: number,
  order = 1,
  lag = 0.06,
): number => motion(time - order * lag);

/**
 * Speed of a motion at a given time, in units per second.
 * Drive stretch, tilt or blur from it so they always match the actual movement.
 * @capability principles
 * @preview squash-stretch
 * @example const stretch = Math.abs(velocityAt(yAt, time)) / 8000
 */
export const velocityAt = (motion: (time: number) => number, time: number): number => {
  const step = 1 / 240;
  return (motion(time + step) - motion(time - step)) / (2 * step);
};

export interface OscillateOptions {
  /** Seconds per full cycle. Default 2. */
  period?: number;
  /** Distance from the middle to the peak. Default 1. */
  amplitude?: number;
  /** Start offset as a fraction of a cycle. Vary it per item so they do not move in lockstep. */
  phase?: number;
}

/**
 * Smooth repeating motion for secondary action: breathing, hovering, swaying.
 * @capability principles
 * @example const hover = oscillate(time, { period: 3, amplitude: 12 })
 */
export const oscillate = (time: number, options: OscillateOptions = {}): number => {
  const { period = 2, amplitude = 1, phase = 0 } = options;
  return Math.sin((time / period + phase) * 2 * Math.PI) * amplitude;
};
