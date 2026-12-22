import { resolve, type Ease } from "./ease";

export interface Point { x: number; y: number }
export type HandShape = "relaxed" | "open" | "fist" | "point";

/** Everything that can move. Units are the drawing's own: about 740 tall, feet at 0, up is negative. */
export interface Pose {
  x: number; y: number;
  /** Positive stretches, negative squashes, around the feet. */
  squash: number;
  bodyX: number; bodyY: number; lean: number;
  headTilt: number; turn: number; nod: number;
  lookX: number; lookY: number;
  lidL: number; lidR: number;
  /** Raised lower lid, as in a real smile. */
  cheek: number;
  browL: number; browR: number; browAngle: number;
  mouthWidth: number; mouthOpen: number; smile: number; mouthShift: number;
  handL: Point; handR: Point;
  shapeL: HandShape; shapeR: HandShape;
  footL: Point; footR: Point;
}

export const neutral: Pose = {
  x: 0, y: 0, squash: 0, bodyX: 0, bodyY: 0, lean: 0, headTilt: 0, turn: 0.25, nod: 0, lookX: 0.1, lookY: 0,
  lidL: 1, lidR: 1, cheek: 0, browL: 5, browR: 5, browAngle: -3, mouthWidth: 38, mouthOpen: 0, smile: 0.5, mouthShift: 0,
  handL: { x: -158, y: -114 }, handR: { x: 158, y: -114 }, shapeL: "relaxed", shapeR: "relaxed",
  footL: { x: -62, y: 0 }, footR: { x: 62, y: 0 },
};

const pose = (changes: Partial<Pose>): Pose => ({ ...neutral, ...changes });

export const poses = {
  neutral,
  delighted: pose({
    headTilt: -5, turn: 0.2, nod: -0.3, lidL: 0.95, lidR: 0.95, cheek: 0.75, browL: 18, browR: 18, browAngle: -4,
    mouthWidth: 60, mouthOpen: 31, smile: 1, bodyY: -8,
    handL: { x: -226, y: -418 }, handR: { x: 228, y: -432 }, shapeL: "open", shapeR: "open",
  }),
  startled: pose({
    lean: -5, headTilt: -4, turn: 0.15, lidL: 1.28, lidR: 1.28, lookX: 0, browL: 30, browR: 30, browAngle: -8,
    mouthWidth: 20, mouthOpen: 27, smile: -0.1,
    handL: { x: -195, y: -300 }, handR: { x: 195, y: -310 }, shapeL: "open", shapeR: "open",
  }),
  suspicious: pose({
    lean: 5, headTilt: 7, turn: 0.75, lookX: 0.8, lookY: 0.15, lidL: 0.5, lidR: 0.62, cheek: 0.25, browL: -14, browR: 20, browAngle: 10,
    mouthWidth: 26, smile: -0.45, mouthShift: 14,
    handL: { x: -118, y: -165 }, handR: { x: 78, y: -338 }, shapeL: "fist", shapeR: "fist",
  }),
  sad: pose({
    bodyY: 10, lean: 2, headTilt: 8, turn: -0.35, nod: 0.6, lookX: -0.4, lookY: 0.7, lidL: 0.66, lidR: 0.66, browL: 8, browR: 8, browAngle: -22,
    mouthWidth: 30, smile: -0.9, handL: { x: -146, y: -90 }, handR: { x: 146, y: -90 },
  }),
  idea: pose({
    headTilt: -7, turn: 0.45, nod: -0.35, lookX: 0.45, lookY: -0.7, lidL: 1.1, lidR: 1.1, cheek: 0.2, browL: 14, browR: 28, browAngle: -3,
    mouthWidth: 48, mouthOpen: 22, smile: 0.95, handL: { x: -126, y: -170 }, handR: { x: 218, y: -412 }, shapeL: "fist", shapeR: "point",
  }),
} satisfies Record<string, Pose>;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const blend = (a: Pose, b: Pose, t: number): Pose => {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(a) as (keyof Pose)[]) {
    const [from, to] = [a[key], b[key]];
    if (typeof from === "number" && typeof to === "number") result[key] = mix(from, to, t);
    else if (typeof from === "object" && typeof to === "object") result[key] = { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t) };
    else result[key] = t < 0.5 ? from : to;
  }
  return result as unknown as Pose;
};

export interface Key { at: number; pose: Pose; ease?: Ease }

export const poseAt = (time: number, keys: readonly Key[]): Pose => {
  const next = keys.findIndex(({ at }) => at > time);
  const b = keys[next];
  const a = next < 0 ? keys.at(-1) : keys[next - 1];
  if (!a) return keys[0]?.pose ?? neutral;
  if (!b) return a.pose;
  return blend(a.pose, b.pose, resolve(b.ease ?? "move")((time - a.at) / (b.at - a.at)));
};
