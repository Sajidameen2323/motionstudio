import { useId } from "react";
import { Artifact } from "remotion";
import { useVideoFrame } from "../audio/heard";
import type { CharacterDesign } from "./design";
import { bendArm, limbsOf } from "./limbs";
import type { Point, Pose } from "./pose";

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
  arms: { points: Point[]; led: boolean }[];
}

/** Name that every report starts with. */
export const STANDING = "motionstudio-standing/";
/** Every so many frames are enough. */
const EVERY = 5;

export const standingOf = (pose: Pose, design: CharacterDesign, { x, y, scale }: { x: number; y: number; scale: number }): Omit<Standing, "frame" | "key" | "name"> => {
  const { joints: { body, hip, neck, yaw }, arms } = limbsOf(pose, design);
  const at = (p: Point): Point => ({ x: Math.round(x + (p.x + pose.x) * scale), y: Math.round(y + (p.y + pose.y) * scale) });
  const { head, headHeight, headWidth } = design.proportions;
  const slim = design.build === "natural" ? 0.76 : 1;
  const middle = at({ x: neck.x, y: neck.y - 124 * headHeight * head });
  return {
    scale, ground: Math.round(y),
    body: { x: at({ x: (hip.x + neck.x) / 2, y: 0 }).x, top: at(neck).y, bottom: at(hip).y, half: body.shoulderX * scale * (0.6 + 0.4 * Math.abs(Math.cos(yaw))) },
    head: { ...middle, radius: 139 * slim * headWidth * head * scale },
    arms: arms.map(({ shoulder, hand, side, exact }) => {
      const { control, end } = bendArm({ shoulder, hand, side, reach: body.reach, yaw, exact, design });
      return { points: [shoulder, control, end].map(at), led: exact > 0.5 };
    }),
  };
};

/** Reports a character while rendering. Draws nothing. */
export const Stands = ({ pose, design, origin }: { pose: Pose; design: CharacterDesign; origin: { x: number; y: number; scale: number } }) => {
  const frame = useVideoFrame();
  const id = useId().replace(/\W/g, "");
  if (frame === null || frame % EVERY !== 0) return null;
  const standing: Standing = { frame, key: id, name: design.id, ...standingOf(pose, design, origin) };
  return <Artifact filename={`${STANDING}${id}-${frame}.json`} content={JSON.stringify(standing)} />;
};
