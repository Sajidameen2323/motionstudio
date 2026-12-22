import type { ReactNode } from "react";
import type { Ease } from "../core/easing";
import { pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { motionAt, type MotionDefaults } from "../core/motion";
import { oscillate, squashStretch } from "../core/principles";
import { resolveDuration, type Duration } from "../core/tokens";
import { useStyle } from "../styles/context";
import { Piece } from "../styles/material";

/** How an object differs from its resting state. Parts of several behaviours are added together. */
interface Pose {
  x?: number;
  y?: number;
  rotate?: number;
  scaleX?: number;
  scaleY?: number;
  opacity?: number;
}

interface Behaviour {
  duration: Duration;
  ease: Ease | null;
  /** `p` goes from 0 (away) to 1 (in place). */
  pose: (p: number, distance: number) => Pose;
  /** Pivot for scaling and rotation. Default the middle. */
  origin?: string;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Ways for an object to arrive.
 * - `pop`: grows from nothing in the style's own easing. Icons and small shapes.
 * - `grow`: rises out of its own base. Bars, plants, buildings.
 * - `slide-up`, `slide-down`, `slide-left`, `slide-right`: travels in that direction into place.
 * - `drop`: falls, lands with a squash and recovers. Things with weight.
 * - `spin`: turns as it grows. Wheels, badges.
 * - `fade`: opacity only. When movement would distract.
 * @capability objects
 * @preview objects
 * @example <Animate enter="drop" at={0.4}><rect x={800} y={600} width={120} height={120} /></Animate>
 */
export const enters = {
  pop: { duration: "medium", ease: null, pose: (p) => ({ scaleX: p, scaleY: p }) },
  grow: {
    duration: "medium", ease: null, origin: "50% 100%",
    pose: (p) => ({ scaleY: p, scaleX: 0.6 + 0.4 * clamp(p) }),
  },
  "slide-up": { duration: "medium", ease: null, pose: (p, d) => ({ y: (1 - p) * d, opacity: clamp(p * 3) }) },
  "slide-down": { duration: "medium", ease: null, pose: (p, d) => ({ y: (p - 1) * d, opacity: clamp(p * 3) }) },
  "slide-left": { duration: "medium", ease: null, pose: (p, d) => ({ x: (1 - p) * d, opacity: clamp(p * 3) }) },
  "slide-right": { duration: "medium", ease: null, pose: (p, d) => ({ x: (p - 1) * d, opacity: clamp(p * 3) }) },
  drop: {
    duration: 0.8, ease: "linear", origin: "50% 100%",
    pose: (p, d) => {
      const land = 0.5;
      if (p < land) {
        const fall = (p / land) ** 2;
        return { y: (fall - 1) * d * 2.5, opacity: clamp(p * 12), ...squashStretch(0.14 * (p / land)) };
      }
      const after = (p - land) / (1 - land);
      return squashStretch(-0.24 * Math.exp(-5 * after) * Math.cos(after * 9) * (1 - after));
    },
  },
  spin: { duration: "slow", ease: "enter", pose: (p) => ({ rotate: (1 - p) * -200, scaleX: p, scaleY: p }) },
  fade: { duration: "medium", ease: "linear", pose: (p) => ({ opacity: p }) },
} satisfies Record<string, Behaviour>;

/**
 * Ways for an object to leave.
 * - `shrink`: pulls back, then collapses to nothing.
 * - `fall`: tips over and drops away.
 * - `slide-up`, `slide-down`, `slide-left`, `slide-right`: travels off in that direction.
 * - `fade`: opacity only.
 * @capability objects
 * @preview objects
 * @example <Animate enter="pop" exit="fall" out={3}><circle cx={400} cy={400} r={60} /></Animate>
 */
export const exits = {
  shrink: { duration: "fast", ease: (t) => t * t * (2.7 * t - 1.7), pose: (p) => ({ scaleX: p, scaleY: p }) },
  fall: {
    duration: "medium", ease: "fall",
    pose: (p, d) => ({ y: (1 - p) * d * 4, rotate: (1 - p) * 35, opacity: clamp(p * 4) }),
  },
  "slide-up": { duration: "fast", ease: "exit", pose: (p, d) => ({ y: (p - 1) * d, opacity: clamp(p * 2) }) },
  "slide-down": { duration: "fast", ease: "exit", pose: (p, d) => ({ y: (1 - p) * d, opacity: clamp(p * 2) }) },
  "slide-left": { duration: "fast", ease: "exit", pose: (p, d) => ({ x: (p - 1) * d, opacity: clamp(p * 2) }) },
  "slide-right": { duration: "fast", ease: "exit", pose: (p, d) => ({ x: (1 - p) * d, opacity: clamp(p * 2) }) },
  fade: { duration: "fast", ease: "linear", pose: (p) => ({ opacity: p }) },
} satisfies Record<string, Behaviour>;

/**
 * Small continuous movement that keeps a resting object alive.
 * - `float`: hovers up and down with a slight tilt.
 * - `breathe`: swells gently. Living things, glowing things.
 * - `sway`: rocks around its base. Plants, signs.
 * - `jitter`: nervous shaking. Comedy and tension, briefly.
 * - `turn`: rotates at constant speed. Gears, suns.
 * @capability objects
 * @preview objects
 * @example <Animate enter="pop" idle="float" phase={index * 0.3}><Icon /></Animate>
 */
export const idles = {
  float: (t: number, phase: number): Pose => ({
    y: oscillate(t, { period: 3.2, amplitude: 12, phase }),
    rotate: oscillate(t, { period: 4.3, amplitude: 1.5, phase }),
  }),
  breathe: (t: number, phase: number): Pose => {
    const swell = oscillate(t, { period: 2.8, amplitude: 0.03, phase });
    return { scaleX: 1 + swell, scaleY: 1 + swell };
  },
  sway: (t: number, phase: number): Pose => ({ rotate: oscillate(t, { period: 3.6, amplitude: 4, phase }) }),
  jitter: (t: number, phase: number): Pose => ({
    x: oscillate(t, { period: 0.11, amplitude: 3, phase }) + oscillate(t, { period: 0.17, amplitude: 2, phase }),
    rotate: oscillate(t, { period: 0.13, amplitude: 1.2, phase }),
  }),
  turn: (t: number, phase: number): Pose => ({ rotate: (t / 8 + phase) * 360 }),
} satisfies Record<string, (time: number, phase: number) => Pose>;

export type EnterName = keyof typeof enters;
export type ExitName = keyof typeof exits;
export type IdleName = keyof typeof idles;

const combine = (poses: readonly Pose[]): Required<Pose> =>
  poses.reduce<Required<Pose>>(
    (sum, pose) => ({
      x: sum.x + (pose.x ?? 0),
      y: sum.y + (pose.y ?? 0),
      rotate: sum.rotate + (pose.rotate ?? 0),
      scaleX: sum.scaleX * (pose.scaleX ?? 1),
      scaleY: sum.scaleY * (pose.scaleY ?? 1),
      opacity: sum.opacity * (pose.opacity ?? 1),
    }),
    { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1, opacity: 1 },
  );

const progressOf = (
  time: number, behaviour: Behaviour, at: number, duration: Duration | undefined,
  ease: Ease | undefined, style: MotionDefaults,
) =>
  motionAt(
    time,
    { from: 0, to: 1, at, duration: duration ?? behaviour.duration, ease: ease ?? behaviour.ease ?? style.ease },
    style,
  );

export interface AnimateProps {
  /** How it arrives. Leave out for something that is there from the start. */
  enter?: EnterName;
  /** Seconds into the scene at which it arrives. Default 0. */
  at?: number;
  /** What it does while it rests. Default: nothing. */
  idle?: IdleName;
  /** How it leaves. Only used with `out`. Default "shrink". */
  exit?: ExitName;
  /** Seconds into the scene at which it leaves. Default: it stays. */
  out?: number;
  /** Time the arrival takes. Default depends on `enter`. */
  duration?: Duration;
  /** Easing of the arrival. Default depends on `enter` and the style. */
  ease?: Ease;
  /** Travel in pixels for behaviours that move. Default 120. */
  distance?: number;
  /** Offset of the idle movement, as a fraction of a cycle. Vary it between neighbours. */
  phase?: number;
  /** Pivot, for example "50% 100%". Default depends on `enter`. */
  origin?: string;
  /** "g" inside a `Stage`, "div" around HTML such as `Text`. Default "g". */
  as?: "g" | "div";
  children?: ReactNode;
}

/**
 * Gives anything an entrance, a resting movement and an exit. The three overlap smoothly, so the
 * idle movement fades in as the object arrives.
 * @capability objects
 * @preview objects
 * @example <Animate enter="pop" idle="breathe" at={useCue("sun")}><circle cx={960} cy={540} r={120} /></Animate>
 */
export const Animate = ({
  enter, at = 0, idle, exit = "shrink", out, duration, ease, distance = 120, phase = 0, origin,
  as = "g", children,
}: AnimateProps) => {
  const { time } = useClock();
  const { motion } = useStyle();
  const entrance = enter === undefined ? undefined : pick<Behaviour>(enters, enter, "enter");
  const leaving = pick<Behaviour>(exits, exit, "exit");
  const rest = idle === undefined ? undefined : pick(idles, idle, "idle");

  const poses: Pose[] = [];
  if (entrance) poses.push(entrance.pose(progressOf(time, entrance, at, duration, ease, motion), distance));
  if (rest) {
    const strength = motionAt(time, {
      from: 0, to: 1, duration: "slow", ease: "linear",
      at: at + (entrance ? resolveDuration(duration ?? entrance.duration, motion.tempo) * 0.6 : -1),
    });
    const { x = 0, y = 0, rotate = 0, scaleX = 1, scaleY = 1 } = rest(time, phase);
    poses.push({
      x: x * strength, y: y * strength, rotate: rotate * strength,
      scaleX: 1 + (scaleX - 1) * strength, scaleY: 1 + (scaleY - 1) * strength,
    });
  }
  if (out !== undefined) {
    const gone = progressOf(time, leaving, out, undefined, undefined, motion);
    poses.push(leaving.pose(1 - gone, distance));
  }
  const pose = combine(poses);
  const style = {
    transformOrigin: origin ?? entrance?.origin ?? (idle === "sway" ? "50% 100%" : "50% 50%"),
    transform: `translate(${pose.x}px, ${pose.y}px) rotate(${pose.rotate}deg) scale(${pose.scaleX}, ${pose.scaleY})`,
    opacity: pose.opacity,
  };
  // fill-box makes the pivot relative to the drawing itself, not to the whole stage.
  return as === "g" ? (
    <g style={{ ...style, transformBox: "fill-box" }}><Piece>{children}</Piece></g>
  ) : (
    <div style={{ position: "absolute", inset: 0, ...style }}>{children}</div>
  );
};
