import type { FigurePose } from "./design";
import { MotionStudioError } from "../core/errors";
import type { V } from "./sculpt";

const TAU = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
/** From a to b with a given speed at both ends. */
const curve = (a: number, b: number, va: number, vb: number, t: number) => { const [u, v] = [t * t, t * t * t]; return a * (2 * v - 3 * u + 1) + va * (v - 2 * u + t) + b * (3 * u - 2 * v) + vb * (v - u); };

export interface Gait {
  /** Length of one step in metres, and metres per second. */
  step: number;
  speed: number;
  /** 0 to 1: where in the double step this person is at time 0. */
  start?: number;
  /** Swing of the arms, up and down of the hips, sway to the side. 1 is a young man at ease. */
  arms?: number;
  lift?: number;
  sway?: number;
  /** Bend of the trunk to the front. */
  lean?: number;
  /** Half the distance between the feet. */
  apart?: number;
  hips?: number;
  /** Something hangs at the right hip, so the right arm keeps clear of it. */
  bag?: boolean;
  /** Height of the ground at a place `side` metres to the left and `ahead` metres from where the walk began. */
  ground?: (side: number, ahead: number) => number;
}
const STAND = 0.6;
/** Foot flat, on its heel (tip below 0) or on its ball (above 0). Gives the ankle, so that what touches the ground never slides. */
const ankleOn = (tip: number): readonly [ahead: number, up: number] => {
  const [c, s] = [Math.cos(tip), Math.sin(tip)];
  return tip < 0 ? [-0.075 + 0.075 * c + 0.071 * s, -0.075 * s + 0.071 * c + 0.004] : [0.105 - 0.105 * c + 0.071 * s, 0.105 * s + 0.071 * c + 0.004];
};
/**
 * The pose of a walking figure, built from the feet up. Move the figure by `speed * time` along its front and its feet stand still on the ground. `walkAt` does both.
 * @capability figures
 * @preview figures
 * @example const pose = strideAt(time, { step: 0.62, speed: 1.2 });
 */
export const strideAt = (time: number, { step, speed, start = 0, arms = 1, lift = 1, sway = 1, lean = 0.05, apart = 0.058, hips = 0.858, bag = false, ground = () => 0 }: Gait): FigurePose & { chest: V; head: V; pelvis: V } => {
  const phase = start + (time * speed) / (2 * step);
  const lead = step * 0.5 + 0.0; // how far in front the foot lands
  const landing = -0.3, push = 1.08;
  const on = (u: number): readonly [number, number, number] => { // standing: ahead, up, tip
    const tip = u < 0.1 ? landing * (1 - ease(u / 0.1)) : u < 0.28 ? 0 : push * Math.pow((u - 0.28) / (STAND - 0.28), 2.1);
    const [ahead, up] = ankleOn(tip);
    return [lead - 2 * step * u + ahead, up, tip];
  };
  const foot = (side: number, offset: number) => {
    const all = phase + offset, k = Math.floor(all), u = all - k;
    const place = (n: number) => 2 * step * (n - offset - start) + lead + 0.03;
    const here = ground(side * apart, place(k));
    if (u < STAND) {
      const [z, y, tip] = on(u);
      return { at: [side * apart, y + here, z] as V, tip, toe: tip > 0 ? tip * (1 - 0.25 * ease((u - 0.5) / 0.1)) : 0, ground: here };
    }
    const s = (u - STAND) / (1 - STAND), e = 0.004, w = 1 - STAND;
    const [a, a0, b, b1] = [on(STAND), on(STAND - e), on(0), on(e)];
    const goes = (i: 0 | 1 | 2) => [((a[i] - a0[i]) / e) * w, ((b1[i] - b[i]) / e) * w] as const;
    const [vz, vy, vt] = [goes(0), goes(1), goes(2)];
    const there = ground(side * apart, place(k + 1));
    return {
      at: [side * apart * (1 - 0.25 * Math.sin(Math.PI * s)), curve(a[1], b[1], vy[0] * 0.55, vy[1] * 0.4 - 0.05, s) + 0.026 * Math.sin(Math.PI * s) + here + (there - here) * ease(s), curve(a[0], b[0], vz[0] * 0.5, vz[1] * 0.45, s)] as V,
      tip: curve(a[2], b[2], vt[0] * 0.2, vt[1] * 0.0, clamp(s * 1.12)), toe: a[2] * 0.75 * (1 - ease(s * 3)), ground: here + (there - here) * ease(s),
    };
  };
  const [left, right] = [foot(1, 0), foot(-1, 0.5)];
  const c = Math.cos(TAU * phase), beat = Math.cos(2 * TAU * (phase - 0.045));
  const over = Math.sin(TAU * (phase - 0.05)); // above 0 while the left leg carries
  const late = Math.cos(TAU * (phase - 0.045)), later = Math.cos(TAU * (phase - 0.1));
  const arm = (front: number, lag: number, out: number): V => [0.02 + 0.36 * front * arms, out, 0.2 + 0.1 * arms * (1 + lag)];
  return {
    hips: [0.019 * sway * over, hips - 0.0165 * lift * beat + (left.ground + right.ground) / 2, 0.008 * Math.sin(2 * TAU * phase)],
    pelvis: [-0.11 * c, 0.03 + lean * 0.3, 0.045 * sway * Math.sin(TAU * phase)],
    chest: [0.1 * late * arms, lean + 0.012 * beat, -0.022 * sway * over],
    head: [0.012 * late, 0.03 - 0.008 * beat, 0],
    leftFoot: left.at, rightFoot: right.at, leftTip: left.tip, rightTip: right.tip, leftToe: left.toe, rightToe: right.toe, leftYaw: 0.13, rightYaw: -0.13,
    leftArm: arm(-late, -later, 0.17), rightArm: arm(late, later, bag ? 0.27 : 0.17), leftCurl: 0.13, rightCurl: 0.13,
    bagSwing: [0.045 + 0.05 * Math.cos(TAU * (phase - 0.17)) + 0.03 * Math.cos(2 * TAU * (phase - 0.12)), -0.02 - 0.045 * Math.sin(TAU * (phase - 0.14))],
  };
};
/**
 * Arms a little away from the body, legs apart: the resting pose for any `Figure` that walks or stands.
 * @capability figures
 * @preview figures
 * @example <Figure rest={standing} pose={{ ...standing, head: [0.4, 0, 0] }} />
 */
export const standing: FigurePose = { hips: [0, 0.85, 0], pelvis: [0, 0.03, 0], chest: [0, 0.05, 0], leftFoot: [0.105, 0.075, 0], rightFoot: [-0.105, 0.075, 0.0], leftYaw: 0.13, rightYaw: -0.13, leftArm: [0.02, 0.3, 0.25], rightArm: [0.02, 0.3, 0.25], leftCurl: 0.2, rightCurl: 0.2 };

/** A value, or several, with the moments they are reached. */
export type Keys<T extends number | readonly number[]> = readonly (readonly [at: number, value: T])[];
/**
 * One thing a body does over time. Movement starts and ends softly, and passes through the moments in between without stopping at each. For whole poses use `posesAt`.
 * @capability figures
 * @preview figures
 * @example const nod = valuesAt(time, [[0.4, 0], [0.7, 0.3], [1.1, 0]]);
 */
export const valuesAt = <T extends number | readonly number[]>(time: number, keys: Keys<T>): T => {
  const list = (v: T): readonly number[] => (typeof v === "number" ? [v] : v);
  const i = keys.findIndex(([at]) => at > time);
  const first = keys[0], last = keys[keys.length - 1];
  if (!first || !last) throw new MotionStudioError("valuesAt needs at least one moment.");
  if (i === 0) return first[1];
  if (i < 0) return last[1];
  const [p, a, b, n] = [keys[i - 2], keys[i - 1] ?? first, keys[i] ?? last, keys[i + 1]];
  const span = b[0] - a[0], t = (time - a[0]) / span;
  const out = list(a[1]).map((from, k) => {
    const to = list(b[1])[k] ?? from;
    /** Passing speed: only where the movement goes on in the same direction. */
    const through = (q: typeof p, m: typeof a, r: typeof n) => { if (!q || !r) return 0; const [x, y, z] = [list(q[1])[k] ?? 0, list(m[1])[k] ?? 0, list(r[1])[k] ?? 0]; if ((y - x) * (z - y) <= 0) return 0; const [s1, s2] = [(y - x) / (m[0] - q[0]), (z - y) / (r[0] - m[0])]; return (2 * s1 * s2) / (s1 + s2); };
    return curve(from, to, through(p, a, b) * span, through(a, b, n) * span, t);
  });
  return (typeof first[1] === "number" ? out[0] : out) as T;
};
/**
 * Small life that never repeats, from -1 to 1: breath and balance, for a figure that stands or a camera that is held. Add a hundredth of it to a chest or an eye.
 * @capability figures
 * @preview figures
 * @example chest: [0, 0.05 + 0.012 * breathAt(time, 2), 0]
 */
export const breathAt = (time: number, seed: number) => 0.55 * Math.sin(time * 1.55 + seed) + 0.3 * Math.sin(time * 2.63 + seed * 2.1) + 0.15 * Math.sin(time * 4.1 + seed * 3.7);

/**
 * A walking figure, complete: place, turn, pose and resting pose for `Figure`. It is at `from` at second 0 and walks to where it is turned (0 is towards the viewer, +z).
 * A step of 0.6 m at 1.2 m per second is a calm walk.
 * @capability figures
 * @preview figures
 * @example <Figure {...walkAt(time, { from: [0, 0, -4], turn: Math.PI, step: 0.62, speed: 1.2 })} />
 */
export const walkAt = (time: number, { from = [0, 0, 0], turn = 0, ...gait }: Gait & { from?: V; turn?: number }) => ({
  at: [from[0] + Math.sin(turn) * gait.speed * time, from[1], from[2] + Math.cos(turn) * gait.speed * time] as V,
  turn, pose: strideAt(time, gait) as FigurePose, rest: standing,
});
