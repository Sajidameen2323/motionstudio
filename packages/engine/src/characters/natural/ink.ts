import type { Point } from "../pose";

/** Tools for drawing by points: smooth outlines, strokes that swell and taper like a brush, and limbs with muscles. */

export type P = readonly [x: number, y: number];
const near = (value: number) => Math.round(value * 10) / 10;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mixP = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
export const within = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const xy = ({ x, y }: Point): P => [x, y];

const ZERO: P = [0, 0];

/** A smooth line through every point. */
export const curve = (points: readonly P[], closed = false): string => {
  const n = points.length;
  const at = (i: number): P => points[closed ? (i + n) % n : within(i, 0, n - 1)] ?? [0, 0];
  let d = `M ${near(at(0)[0])} ${near(at(0)[1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += ` C ${near(b[0] + (c[0] - a[0]) / 6)} ${near(b[1] + (c[1] - a[1]) / 6)} ${near(c[0] - (e[0] - b[0]) / 6)} ${near(c[1] - (e[1] - b[1]) / 6)} ${near(c[0])} ${near(c[1])}`;
  }
  return closed ? `${d} Z` : d;
};
/** Several smooth lines joined at corners into one closed shape. */
export const shape = (...lines: readonly (readonly P[])[]): string =>
  `${lines.map((line, i) => { const d = curve(line); return i === 0 ? d : `L ${d.slice(2)}`; }).join(" ")} Z`;

const normals = (points: readonly P[]) => points.map((_, i) => {
  const [a, b] = [points[Math.max(0, i - 1)] ?? ZERO, points[Math.min(points.length - 1, i + 1)] ?? ZERO];
  const long = Math.max(0.001, Math.hypot(b[0] - a[0], b[1] - a[1]));
  return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long] as const;
});
/** Points along a smooth line, so that a stroke of three points still swells evenly. */
const finer = (points: readonly P[], steps = 5): P[] => {
  if (points.length < 3) return Array.from({ length: 7 }, (_, i) => mixP(points[0] ?? [0, 0], points[1] ?? [0, 0], i / 6));
  const at = (i: number): P => points[within(i, 0, points.length - 1)] ?? [0, 0];
  const out: P[] = [];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < steps; k++) {
    const [a, b, c, e, t] = [at(i - 1), at(i), at(i + 1), at(i + 2), k / steps];
    const one = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + e[n]) * t ** 3);
    out.push([one(0), one(1)]);
  }
  return [...out, at(points.length - 1)];
};
/** A brush stroke, to be filled: thin at both ends. `peak` is where it is thickest, `blunt` how thick it starts. */
export const brush = (points: readonly P[], width: number, { peak = 0.5, blunt = 0 }: { peak?: number; blunt?: number } = {}): string => {
  const line = finer(points);
  const across = normals(line);
  const side = (way: number) => line.map((p, i): P => {
    const t = i / (line.length - 1);
    const swell = t < peak ? blunt + (1 - blunt) * Math.sin((t / peak) * Math.PI / 2) : Math.cos(((t - peak) / (1 - peak)) * Math.PI / 2);
    const [nx, ny] = across[i] ?? [0, 0];
    return [p[0] + (nx * way * width * swell) / 2, p[1] + (ny * way * width * swell) / 2];
  });
  return shape(side(1), side(-1).toReversed());
};

/** Thickness on both sides along a limb, from 0 at its start to 1. */
export type Muscle = readonly (readonly [t: number, left: number, right: number])[];
export const thickness = (muscle: Muscle, t: number): readonly [number, number] => {
  const after = Math.max(1, muscle.findIndex(([at]) => at >= t));
  const [a, b] = [muscle[after - 1] ?? [0, 0, 0], muscle[after] ?? muscle.at(-1) ?? [1, 0, 0]];
  const u = within((t - a[0]) / Math.max(0.001, b[0] - a[0]));
  const soft = u * u * (3 - 2 * u);
  return [mix(a[1], b[1], soft), mix(a[2], b[2], soft)];
};
/** A place on a limb: `t` along it, `s` across it, -1 and 1 at its edges. */
export const onLimb = (a: P, b: P, muscle: Muscle, size: number) => (t: number, s: number): P => {
  const long = Math.max(0.001, Math.hypot(b[0] - a[0], b[1] - a[1]));
  const [nx, ny] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
  const [left, right] = thickness(muscle, t);
  const far = (s < 0 ? left : right) * s * size;
  const p = mixP(a, b, t);
  return [p[0] + nx * far, p[1] + ny * far];
};
/** The outline of a limb from `from` to `to`, with round ends unless they are cut `flat`. `grow` makes it thicker all round. */
export const limb = (a: P, b: P, muscle: Muscle, size: number, { from = 0, to = 1, flatStart = false, flatEnd = false, grow = 0, bow = 0 } = {}): string => {
  const at = onLimb(a, b, muscle, size);
  const steps = Array.from({ length: 7 }, (_, i) => mix(from, to, i / 6));
  const wide = (t: number, s: number): P => {
    const [p, middle] = [at(t, s), at(t, 0)];
    const far = Math.max(0.001, Math.hypot(p[0] - middle[0], p[1] - middle[1]));
    return [p[0] + ((p[0] - middle[0]) / far) * grow, p[1] + ((p[1] - middle[1]) / far) * grow];
  };
  const [one, two] = [steps.map((t) => wide(t, 1)), steps.map((t) => wide(t, -1)).toReversed()] as const;
  const radius = (t: number) => { const [p, q] = [wide(t, 1), wide(t, -1)]; return near(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2); };
  const cap = (t: number, flat: boolean, p: P) => (flat && bow !== 0 && t === to ? `Q ${near(mixP(a, b, t + bow)[0])} ${near(mixP(a, b, t + bow)[1])} ${near(p[0])} ${near(p[1])}` : flat ? `L ${near(p[0])} ${near(p[1])}` : `A ${radius(t)} ${radius(t)} 0 0 1 ${near(p[0])} ${near(p[1])}`);
  const [end, start] = [two[0] ?? ZERO, one[0] ?? ZERO];
  return `${curve(one)} ${cap(to, flatEnd, end)} ${curve(two).replace(/^M \S+ \S+/, "")} ${cap(from, flatStart, start)} Z`;
};
