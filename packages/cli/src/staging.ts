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

/** Finds people who stand or reach into each other for longer than a moment. `standing` are the reports of a render. */
export const stagingFindings = (standing: readonly Standing[], plan: Pick<VideoPlan, "fps" | "scenes">): Finding[] => {
  const frames = new Map<number, Map<string, Standing>>();
  for (const one of standing) frames.set(one.frame, (frames.get(one.frame) ?? new Map<string, Standing>()).set(one.key, one));
  const spans: { what: string; scene: string; from: number; to: number }[] = [];
  for (const [frame, there] of [...frames].sort(([a], [b]) => a - b)) {
    const people = [...there.values()];
    const scene = plan.scenes.findLast(({ from }) => from <= frame)?.id ?? "";
    const faults = people.flatMap((a, i) => [inFace(a), ...people.slice(i + 1).map((b) => {
      const clash = clashOf(a, b);
      return clash && `${a.name} and ${b.name}${clash.startsWith(":") ? "" : " "}${clash}`;
    })]).filter((what) => what !== null);
    for (const what of new Set(faults)) {
      const open = spans.findLast((span) => span.what === what && span.scene === scene && frame - span.to <= GAP * plan.fps);
      if (open) open.to = frame;
      else spans.push({ what, scene, from: frame, to: frame });
    }
  }
  return spans.filter(({ from, to }) => to - from >= LASTS * plan.fps).map(({ what, scene, from, to }) => ({
    level: "warning",
    message: `${what[0]?.toUpperCase()}${what.slice(1)} from ${(from / plan.fps).toFixed(1)}s to ${(to / plan.fps).toFixed(1)}s (${scene}). Look at it. Unless it is meant, move them apart, let one stand clearly in front (feet lower), or choose a smaller gesture.`,
  }));
};
