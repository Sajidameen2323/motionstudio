import type { Standing } from "../../engine/src/characters/staging.tsx";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import type { Finding } from "./analyse.ts";

type Point = { x: number; y: number };

/** Shorter than this, in seconds, it is somebody who passes. */
const LASTS = 0.4;
/** Faults this close together, in seconds, are one. */
const GAP = 0.5;
/** Bodies may be this near, as a share of both half widths: shoulders that touch are fine, one chest in front of the other is not. */
const NEAR = 0.8;
/** Somebody this much smaller is in another picture, such as a thought. */
const ALIKE = 0.7;
/** Feet this much lower, in pixels per scale, stand clearly in front. Then one may hide the other, partly or fully, as in life. */
const DEPTH = 40;
/** Ground this far apart, in pixels per scale, is another row, which no arm reaches. */
const ROW = 130;
/** A hand this many half widths beside the own body is stretched out. Nearer, the arm hangs or rests. */
const STRETCHED = 1.8;

const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const meet = (a: Point, b: Point, c: Point, d: Point) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;

const onBody = ({ x, y }: Point, { body, head }: Standing) =>
  (y > body.top && y < body.bottom && Math.abs(x - body.x) < body.half * 0.85) || Math.hypot(x - head.x, y - head.y) < head.radius * 0.85;

/** What is wrong between two people in one frame. Somebody in front of somebody else is not: only two in the same place, or a gesture that hits a neighbour. */
export const clashOf = (a: Standing, b: Standing): string | null => {
  const apart = Math.abs(a.ground - b.ground) / Math.max(a.scale, b.scale);
  if (Math.min(a.scale, b.scale) / Math.max(a.scale, b.scale) < ALIKE || apart > ROW) return null;
  const inFront = apart >= DEPTH;
  if (Math.abs(a.body.x - b.body.x) < (a.body.half + b.body.half) * NEAR) return inFront ? null : "stand inside each other";
  /** An arm that hangs in front of somebody further back is natural too. */
  const counted = ({ arms, body }: Standing) => (inFront ? arms.filter(({ points }) => Math.abs((points.at(-1)?.x ?? body.x) - body.x) > body.half * STRETCHED) : arms);
  const reaches = (one: Standing, other: Standing) => counted(one).some(({ points }) => points.slice(1).some((point) => onBody(point, other)));
  if (reaches(a, b)) return `: an arm of ${a.name} is on ${b.name}`;
  if (reaches(b, a)) return `: an arm of ${b.name} is on ${a.name}`;
  const bones = (one: Standing) => counted(one).flatMap(({ points }) => points.slice(1).map((to, i) => [points[i] ?? to, to] as const));
  return bones(a).some(([p, q]) => bones(b).some(([r, s]) => meet(p, q, r, s))) ? ": their arms cross" : null;
};

/** A hand of a gesture that lies on the own face. One that was sent there, to eat or to think, is meant. */
const inFace = ({ name, arms, head }: Standing): string | null =>
  arms.some(({ points, led }) => { const hand = points.at(-1); return !led && hand !== undefined && Math.hypot(hand.x - head.x, hand.y - head.y) < head.radius * 0.8; }) ? `a hand of ${name} is in their own face` : null;

/** What is wrong with one body, whoever stands beside it. */
const alone = ({ name, arms, legs = [], body, scale, way = 0 }: Standing): (string | null)[] => [legs.some(({ short }) => short > 14 * scale) ? `a foot of ${name} does not get to its place, the leg is too short` : null, ...arms.flatMap(({ points, empty, pointing, loose, cut, short = 0 }) => {
  const hand = points.at(-1);
  if (!hand) return [];
  return [
    short > 12 * scale ? `a hand of ${name} does not get to its place, the arm is too short` : null,
    cut ? `a hand of ${name} comes out of the body without its arm` : null,
    empty ? `a hand of ${name} closes round nothing` : null,
    loose ? `something floats at a hand of ${name}, which is not closed round it` : null,
    // Hanging arms swing back too, and pointing backwards is meant.
    way !== 0 && !pointing && hand.y < (body.top + body.bottom) / 2 && way * (body.x - hand.x) > body.half * 1.3 ? `an arm of ${name} sticks out behind their own back` : null,
  ];
})];
/** What to do about it. */
const ADVICE: readonly (readonly [RegExp, string])[] = [
  [/closes round nothing/, "Give it the thing with `holding`. A thing drawn at its own place in the scene comes loose from the hand. If the hand holds on to something fixed, such as a lid or a door, look whether both meet."],
  [/without its arm/, "Move that hand further ahead, or in front of the belly, so that the forearm is seen."],
  [/leg is too short/, "Stand closer to what the foot hits, or lift it less."],
  [/floats/, "Give that hand a shape that carries, with `hands`: `palm` for what stands on it, `hold`, `grip`, `carry` or `pinch`."],
  [/too fast/, "Leave `duration` out, so that the hand takes the time its way needs, start the beat earlier, or put a pose between. Look at the page `moves`."],
  [/too short/, "Stand closer, move the place, or lean. What the hand should touch is drawn without it now."],
  [/behind their own back/, "Reach with the hand to the side they are turned to, or turn them to what they reach for."],
];

/** Seconds after a change until the new pose stands. */
const SETTLES = 0.7;
/** Frames in which somebody has just taken a new pose, each worth a large look. Changes that stand together count once. */
export const poseFrames = (standing: readonly Standing[], fps: number): number[] => {
  const poses = new Map<string, number[]>();
  for (const { key, since, frame } of standing) if (since !== undefined) poses.set(`${key} ${since}`, [...(poses.get(`${key} ${since}`) ?? []), frame]);
  const settled = [...poses.values()].map((frames) => {
    const [first, last] = [Math.min(...frames), Math.max(...frames)];
    return Math.min(last, first + Math.round(SETTLES * fps));
  }).sort((a, b) => a - b);
  return settled.filter((frame, i) => i === 0 || frame - (settled[i - 1] ?? 0) > 0.25 * fps);
};

/** A step longer than this, in units of the drawing for a thirtieth of a second, looks like a jump. */
const JUMPS = 62;
/** Frames in a row that show one movement. */
const STRIP = 6;
/** The fastest movements of arms, each as frames in a row, to see whether they flow. */
export const moveFrames = (standing: readonly Standing[], fps: number, most = 4): number[] => {
  const picked: number[] = [];
  for (const { frame, step = 0 } of standing.toSorted((a, b) => (b.step ?? 0) - (a.step ?? 0))) {
    if (step < 20 || picked.length === most) break;
    if (picked.every((other) => Math.abs(other - frame) > fps)) picked.push(frame);
  }
  return picked.sort((a, b) => a - b).flatMap((frame) => Array.from({ length: STRIP }, (_, i) => Math.max(0, frame - 5) + i * Math.max(1, Math.round(fps / 15))));
};

/** Finds people who stand or reach into each other for longer than a moment. `standing` are the reports of a render. */
export const stagingFindings = (standing: readonly Standing[], plan: Pick<VideoPlan, "fps" | "scenes">): Finding[] => {
  const frames = new Map<number, Map<string, Standing>>();
  for (const one of standing) frames.set(one.frame, (frames.get(one.frame) ?? new Map<string, Standing>()).set(one.key, one));
  const spans: { what: string; scene: string; from: number; to: number }[] = [];
  for (const [frame, there] of [...frames].sort(([a], [b]) => a - b)) {
    const people = [...there.values()];
    const scene = plan.scenes.findLast(({ from }) => from <= frame)?.id ?? "";
    const faults = people.flatMap((a, i) => [inFace(a), ...alone(a), ...people.slice(i + 1).map((b) => {
      const clash = clashOf(a, b);
      return clash && `${a.name} and ${b.name}${clash.startsWith(":") ? "" : " "}${clash}`;
    })]).filter((what) => what !== null);
    for (const what of new Set(faults)) {
      const open = spans.findLast((span) => span.what === what && span.scene === scene && frame - span.to <= GAP * plan.fps);
      if (open) open.to = frame;
      else spans.push({ what, scene, from: frame, to: frame });
    }
  }
  // One frame is enough for a jump.
  for (const { frame, name, step = 0 } of standing) if (step > JUMPS) {
    const [what, scene] = [`an arm of ${name} moves too fast to follow`, plan.scenes.findLast(({ from }) => from <= frame)?.id ?? ""];
    const open = spans.findLast((span) => span.what === what && frame - span.to <= GAP * plan.fps);
    if (open) open.to = Math.max(open.to, frame);
    else spans.push({ what, scene, from: Math.max(0, frame - 5), to: frame });
  }
  return spans.filter(({ what, from, to }) => to - from >= LASTS * plan.fps || what.endsWith("too fast to follow")).map(({ what, scene, from, to }) => ({
    level: "warning",
    message: `${what[0]?.toUpperCase()}${what.slice(1)} from ${(from / plan.fps).toFixed(1)}s to ${(to / plan.fps).toFixed(1)}s (${scene}). Look at it. ${ADVICE.find(([fault]) => fault.test(what))?.[1] ?? "Unless it is meant, move them apart, let one stand clearly in front (feet lower), or choose a smaller gesture."}`,
  }));
};
