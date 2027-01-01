import { useId } from "react";
import { Artifact } from "remotion";
import { useVideoFrame } from "../audio/heard";
import type { Beat } from "./acting";
import type { CharacterDesign } from "./design";
import { isClosing } from "./hands";
import { behind, bendArm, bendLeg, farArmInFront, fromSide, limbsOf, uncrossed } from "./limbs";
import type { Point, Pose } from "./pose";
import { boneOf, palmOf, turnPoint } from "./anchors";

/** Where one character is during one frame, in pixels of the stage. `ms preview` and `ms render` look for people who stand or reach into each other. */
export interface Standing {
  frame: number;
  /** The same for one character through a scene. */
  key: string;
  name: string;
  scale: number;
  /** Height of the ground they stand on. */
  ground: number;
  /** Middle, top, bottom and half the width of the body without its arms. */
  body: { x: number; top: number; bottom: number; half: number };
  head: Point & { radius: number };
  /** Shoulder, elbow and hand, left before right. `led` was sent to its place with `reach` or `doing`. */
  arms: { points: Point[]; led: boolean; /** The hand is closed as if round something, but nothing was given to it with `holding`. */ empty?: boolean; /** It points at something. */ pointing?: boolean; /** Something is in it, but the hand is not a shape that can carry. */ loose?: boolean; /** Pixels between the hand and the place it was sent to, because the arm is too short. */ short?: number; /** Only its hand comes out from behind the body. */ cut?: boolean }[];
  /** Hip, knee and ankle, left before right. `short` is by how many pixels a leg is too short for the place its foot was sent to. */
  legs?: { points: Point[]; short: number }[];
  /** Which way the body is turned: -1 left, 1 right, 0 to us or away from us. */
  way?: number;
  /** Second of the scene in which hands or body last began to change. */
  since?: number;
  /** The largest step of a hand or an elbow in the frames since the last report, in units of the drawing for a thirtieth of a second. */
  step?: number;
}

/** Name that every report starts with. */
export const STANDING = "motionstudio-standing/";
/** Every so many frames are enough. */
const EVERY = 5;

/** A new picture of the body: what has to be looked at once it stands. */
const POSED = ["gesture", "reach", "hands", "doing", "facing", "sit", "pose", "move", "motion"] as const satisfies readonly (keyof Beat)[];
export const posedSince = (acting: readonly Beat[], time: number): number =>
  acting.reduce((last, beat) => (beat.at <= time && POSED.some((key) => beat[key] !== undefined) ? Math.max(last, beat.at) : last), 0);

export const standingOf = (seen: Pose, design: CharacterDesign, { x, y, scale }: { x: number; y: number; scale: number }, inHands: { left?: boolean; right?: boolean } = {}): Omit<Standing, "frame" | "key" | "name"> => {
  const away = Math.abs(seen.facing) > 1;
  const pose = behind(seen);
  const swapped = away && !uncrossed(seen);
  const holds = swapped ? { left: inHands.right, right: inHands.left } : inHands;
  const { joints, arms, legs } = limbsOf(pose, design);
  const { body, hip, neck, yaw } = joints;
  const over = (p: Point): Point => { const by = turnPoint({ x: p.x - hip.x, y: p.y - hip.y }, pose.spin); return { x: hip.x + by.x, y: hip.y + by.y }; };
  const at = (inner: Point): Point => { const p = pose.spin === 0 ? inner : over(inner); return { x: Math.round(x + (p.x + pose.x) * scale), y: Math.round(y + (p.y + pose.y) * scale) }; };
  /** Of the far forearm, behind the body, almost nothing is seen, but the hand is. */
  const cutOff = (elbow: Point, wrist: Point, side: number, holding: boolean) => {
    if (design.build !== "natural" || Math.abs(yaw) <= 0.4 || away || Math.sign(yaw) !== side || fromSide(yaw) || pose.moving > 0.5 || farArmInFront(wrist, joints, pose.sit, holding) || wrist.y < neck.y || wrist.y > hip.y + 20) return false;
    const middle = (neck.x + hip.x) / 2;
    const edge = body.shoulderX * (0.55 + 0.45 * Math.cos(yaw));
    const out = [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => Math.abs(elbow.x + (wrist.x - elbow.x) * t - middle) > edge).length;
    return Math.abs(wrist.x - middle) > edge && out < 2;
  };
  const { head, headHeight, headWidth } = design.proportions;
  const slim = design.build === "natural" ? 0.76 : 1;
  const middle = at({ x: neck.x, y: neck.y - 124 * headHeight * head });
  return {
    scale, ground: Math.round(y), way: !away && Math.abs(yaw) > 0.35 ? Math.sign(yaw) : 0,
    body: { x: at({ x: (hip.x + neck.x) / 2, y: 0 }).x, top: at(neck).y, bottom: at(hip).y, half: body.shoulderX * scale * (0.6 + 0.4 * Math.abs(Math.cos(yaw))) },
    head: { ...middle, radius: 139 * slim * headWidth * head * scale },
    arms: arms.map(({ shoulder, hand, side, exact, bend }) => {
      const { control, end } = bendArm({ shoulder, hand, side, reach: body.reach, yaw, exact, design, ...(bend === undefined ? {} : { bend }) });
      return { points: [shoulder, control, end].map(at), cut: cutOff(control, end, side, Boolean(side < 0 ? holds.left : holds.right)), led: exact > 0.5, short: exact < 0.95 ? 0 : Math.max(0, Math.round((Math.hypot(hand.x - shoulder.x, hand.y - shoulder.y) - body.reach - palmOf(design)) * scale)), empty: isClosing(side < 0 ? pose.shapeL : pose.shapeR) && !(side < 0 ? holds.left : holds.right), pointing: (side < 0 ? pose.shapeL : pose.shapeR) === "point", loose: Boolean(side < 0 ? holds.left : holds.right) && !isClosing(side < 0 ? pose.shapeL : pose.shapeR) };
    }),
    legs: legs.map((leg) => {
      const { knee, ankle } = bendLeg({ ...leg, design });
      return { points: [leg.hip, knee, ankle].map(at), short: pose.moving < 0.5 ? 0 : Math.max(0, Math.round((Math.hypot(ankle.x - leg.hip.x, ankle.y - leg.hip.y) - boneOf(design) * 2) * scale)) };
    }),
  };
};

/** How far a hand or an elbow goes against the body in one thirtieth of a second, at most, in the moments up to `time`. The eye follows about 60; an arm that needs more seems to jump. */
export const fastestStep = (at: (time: number) => Pose, time: number, design: CharacterDesign): number => {
  const spots = Array.from({ length: EVERY + 1 }, (_, i) => {
    const { joints, arms } = limbsOf(behind(at(time - i / 30)), design);
    return arms.flatMap(({ shoulder, hand, side, exact, bend }) => {
      const { control, end } = bendArm({ shoulder, hand, side, reach: joints.body.reach, yaw: joints.yaw, exact, design, ...(bend === undefined ? {} : { bend }) });
      return [control, end].map(({ x, y }) => ({ x: x - joints.neck.x, y: y - joints.neck.y }));
    });
  });
  // A strike is meant to be quick: the eye reads its wind-up and where it ends.
  const calm = 1 + 1.6 * Math.max(at(time).moving, at(time - EVERY / 30).moving);
  return Math.round(Math.max(0, ...spots.slice(1).flatMap((spot, i) => spot.map((p, j) => { const q = spots[i]?.[j] ?? p; return Math.hypot(p.x - q.x, p.y - q.y); }))) / calm);
};

/** Reports a character while rendering. Draws nothing. */
export const Stands = ({ pose, at, design, origin, holds, since }: { pose: Pose; at: () => number; design: CharacterDesign; origin: { x: number; y: number; scale: number }; holds: { left: boolean; right: boolean }; since: number }) => {
  const frame = useVideoFrame();
  const id = useId().replace(/\W/g, "");
  if (frame === null || frame % EVERY !== 0) return null;
  const standing: Standing = { frame, key: id, name: design.id, ...standingOf(pose, design, origin, holds), since, step: at() };
  return <Artifact filename={`${STANDING}${id}-${frame}.json`} content={JSON.stringify(standing)} />;
};
