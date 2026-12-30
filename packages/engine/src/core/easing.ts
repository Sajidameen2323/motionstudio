import { Easing } from "remotion";
import { pick } from "./errors";

export type EasingFunction = (progress: number) => number;

/**
 * A spring expressed as an easing curve: starts at 0, is settled at exactly 1.
 * Closed form, so any frame can be evaluated without simulating the ones before it.
 * @param oscillations how many times it swings through the target. 0.5 is a soft settle, 3 is rubbery.
 * @param damping how quickly the swing dies. Below 5 it is still visibly moving at the end.
 * @capability core
 * @example const ease = springEase(2, 7)
 */
export const springEase = (oscillations: number, damping = 7): EasingFunction => {
  const omega = oscillations * 2 * Math.PI;
  const raw = (t: number) =>
    1 - Math.exp(-damping * t) * (Math.cos(omega * t) + (damping / omega) * Math.sin(omega * t));
  const residual = 1 - raw(1);
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : raw(t) + residual * t);
};

/**
 * How an arm gets somewhere: no jolt at the start or the end, and a speed that rises and falls like a bell, a little sooner than halfway.
 * It is the curve of least jerk that people's hands really follow, with more time to slow down.
 */
const natural: EasingFunction = (t) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = t ** 0.86;
  return u ** 3 * (10 - 15 * u + 6 * u * u);
};

/**
 * Named easing curves. Pick by intent, not by shape:
 * - `linear`: constant speed. Only for continuous motion such as rotation or scrolling.
 * - `enter`: arrives fast, settles gently. Things coming into view.
 * - `exit`: leaves slowly, accelerates away. Things going out of view.
 * - `natural`: how a living body moves. Hands, heads and people. The default for `acting`.
 * - `move`: eases at both ends. Travelling between two visible places.
 * - `glide`: long, soft version of `move`. Camera and documentary motion.
 * - `snap`: almost instant travel then a long settle. Comedy and punchy type.
 * - `overshoot`: passes the target slightly, returns. Playful entrances.
 * - `anticipate`: pulls back before going. Gives an action weight.
 * - `settle`: soft spring, one small swing.
 * - `bouncy`: rubbery spring, several swings. Use rarely.
 * - `fall`: accelerates like gravity.
 * @capability core
 * @preview easing-curves
 * @example useMotion({ from: 0, to: 1, ease: "overshoot" })
 */
export const eases = {
  linear: (t: number) => t,
  natural,
  enter: Easing.bezier(0.16, 1, 0.3, 1),
  exit: Easing.bezier(0.7, 0, 0.84, 0),
  move: Easing.bezier(0.65, 0, 0.35, 1),
  glide: Easing.bezier(0.45, 0.05, 0.25, 1),
  snap: Easing.bezier(0.05, 0.95, 0.1, 1),
  overshoot: Easing.bezier(0.34, 1.5, 0.64, 1),
  anticipate: Easing.bezier(0.5, -0.45, 0.4, 1),
  settle: springEase(1, 6),
  bouncy: springEase(2.5, 5),
  fall: (t: number) => t * t,
} satisfies Record<string, EasingFunction>;

export type EaseName = keyof typeof eases;
/** A token name, or a custom curve for the rare case no token fits. */
export type Ease = EaseName | EasingFunction;

export const resolveEase = (ease: Ease): EasingFunction =>
  typeof ease === "function" ? ease : pick<EasingFunction>(eases, ease, "ease");
