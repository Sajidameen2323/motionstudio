import { motionAt } from "@motionstudio/engine";
import type { FieldView } from "./Field";
import { lengths, onPath } from "./truckWay";

export interface SandCues { speck: number; truck: number; gravel: number; storey: number; ground: number; hills: number; water: number; big: number }

/** One smooth curve through all points, without overshoot and without stops where the camera should not stop. */
const through = (time: number, points: readonly (readonly [at: number, value: number])[]) => {
  const n = points.length;
  const at = (i: number) => points[i] ?? [0, 0];
  if (time <= at(0)[0]) return at(0)[1];
  if (time >= at(n - 1)[0]) return at(n - 1)[1];
  const slope = (i: number) => (at(i + 1)[1] - at(i)[1]) / (at(i + 1)[0] - at(i)[0]);
  const tangent = (i: number) => {
    if (i === 0 || i === n - 1) return 0;
    const [a, b] = [slope(i - 1), slope(i)];
    if (a * b <= 0) return 0;
    const [h0, h1] = [at(i)[0] - at(i - 1)[0], at(i + 1)[0] - at(i)[0]];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  };
  const i = points.findLastIndex(([t]) => t <= time);
  const h = at(i + 1)[0] - at(i)[0];
  const s = (time - at(i)[0]) / h;
  return (
    at(i)[1] * (1 + 2 * s) * (1 - s) ** 2 + tangent(i) * h * s * (1 - s) ** 2 + at(i + 1)[1] * s * s * (3 - 2 * s) + tangent(i + 1) * h * s * s * (s - 1)
  );
};

const SPEED = 14;
/** How far along the way the truck passes the lens. */
const LENS = lengths.slice(0, 5).reduce((a, b) => a + b, 0) + 22;

/** The camera, the truck and the water of the first three shots. */
export const sandView = (time: number, cues: SandCues): FieldView => {
  const { truck: fall, storey, ground, water } = cues;
  const land = ground + 0.25;
  const keys = [fall - 0.1, fall + 1.25, fall + 2.3, storey, storey + 1.0, land];
  const track = (...values: number[]) => through(time, values.map((value, i) => [keys[i] ?? 0, value] as const));
  const along = LENS + (time - (land + 0.1)) * SPEED;
  const [x, y] = onPath(along);
  const [x1, y1] = onPath(along + 1);
  const long = Math.hypot(x1 - x, y1 - y) || 1;
  const rise = through(time, [[water - 0.1, -0.3], [water + 0.75, 0.42], [water + 1.4, 1.5]]);
  return {
    time,
    eye: [track(38, 42, 40, 25, 15, 0), track(-46, 95, 116, 68, 45, 8), Math.exp(track(...[1236, 430, 120, 27, 13, 1.75].map(Math.log)))],
    pitch: track(-90, -70, -42, -14, -5, 7),
    turn: 0,
    fov: track(40, 42, 46, 52, 56, 70),
    wet: track(1, 0.9, 0.35, 0.05, 0, 0),
    grass: track(0, 0, 0, 0.7, 1, 1),
    truck: { x, y, dx: (x1 - x) / long, dy: (y1 - y) / long, lamps: motionAt(time, { from: 0, to: 1, at: cues.speck, duration: 0.18 }), dust: track(1, 1, 0.6, 0.2, 0, 0) * motionAt(time, { from: 0, to: 1, at: cues.speck, duration: 1 }) },
    flood: -99, sheet: -9, reached: -9, shell: 0,
    level: time < water - 0.1 ? -9 : rise,
    lens: time < water + 1.3 ? -9 : -1.12 + 2.3 * motionAt(time, { from: 0, to: 1, at: water + 1.3, duration: 1.45, ease: "move" }),
  };
};

/** The very first picture of the film, for the shots that come back to it: straight above, and still. The truck stands where it stood, and drives on from `starts`. */
export const frameOne = (time: number, starts = 99): FieldView => {
  const view = sandView(0, { speck: 90, truck: 91, gravel: 92, storey: 93, ground: 94, hills: 95, water: 96, big: 97 });
  const along = LENS - 8.4 * SPEED + Math.max(0, time - starts) * SPEED;
  const [x, y] = onPath(along);
  const [x1, y1] = onPath(along + 1);
  const long = Math.hypot(x1 - x, y1 - y) || 1;
  const lit = motionAt(time, { from: 0, to: 1, at: starts, duration: 0.18 });
  return { ...view, time, truck: { x, y, dx: (x1 - x) / long, dy: (y1 - y) / long, lamps: lit, dust: motionAt(time, { from: 0, to: 1, at: starts, duration: 1 }) } };
};
