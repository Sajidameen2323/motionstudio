import type { CharacterDesign } from "./design";
import { bodyOf } from "./paint";
import type { Point, Pose } from "./pose";
import { BODY_TURN, HEAD_TURN, radians } from "./turn";

/** A place on the character's own body, so a hand finds it whatever the pose. "ear" is the one on the side of the hand. */
export type BodyPlace = "mouth" | "chin" | "forehead" | "ear" | "chest" | "belly";
export const BODY_PLACES: readonly BodyPlace[] = ["mouth", "chin", "forehead", "ear", "chest", "belly"];

const turned = ({ x, y }: Point, by: Point, degrees: number): Point => {
  const [cos, sin] = [Math.cos(radians(degrees)), Math.sin(radians(degrees))];
  return { x: by.x + (x - by.x) * cos - (y - by.y) * sin, y: by.y + (x - by.x) * sin + (y - by.y) * cos };
};
/** Turns an offset, such as the rim of a cup seen from the hand, together with the thing it belongs to. */
export const turnPoint = (point: Point, degrees: number): Point => turned(point, { x: 0, y: 0 }, degrees);

/** Turn of the head in radians, body included. */
export const yawOf = (pose: Pose) => Math.max(-1.3, Math.min(1.3, radians(pose.facing * BODY_TURN + pose.turn * HEAD_TURN)));

/** The middle of the lips inside the head drawing. The mouth is drawn from this too, so a cup meets it exactly. */
export const lipsOf = (pose: Pose, { face, proportions }: CharacterDesign): Point => {
  const yaw = yawOf(pose);
  const hairy = face.facialHair === "moustache" || face.facialHair === "boxed" || face.facialHair === "goatee";
  return {
    x: Math.sin(yaw) * 116 * proportions.headWidth + pose.mouthShift * Math.max(0, Math.cos(yaw)),
    y: (hairy ? 88 : 76) + (proportions.headHeight - 1) * 40 + pose.nod * 22 * 1.1,
  };
};

/** Joints and places of a posed character, in drawing units from its feet. */
export const jointsOf = (pose: Pose, design: CharacterDesign) => {
  const body = bodyOf(design);
  const { head, headHeight, bodyHeight, headWidth } = design.proportions;
  const hip = { x: pose.bodyX, y: body.hip + pose.bodyY };
  const inBody = (x: number, y: number) => turned({ x: x + pose.bodyX, y: y + pose.bodyY }, hip, pose.lean);
  const yaw = radians(pose.facing * BODY_TURN);
  // The head is carried a little in front of the body.
  const neck = inBody(Math.sin(yaw) * 14, body.neck);
  const tilt = pose.lean * 0.5 + pose.headTilt;
  const inHead = ({ x, y }: Point) => turned({ x: neck.x + x * head, y: neck.y + (y - 4 - 124 * headHeight) * head }, neck, tilt);
  const headYaw = yawOf(pose);
  return {
    body, hip, yaw, neck,
    /** -1 is the left one. */
    shoulder: (side: number) => inBody(side * body.shoulderX * Math.cos(yaw) - Math.sin(yaw) * 6, body.shoulder),
    place: (name: BodyPlace, side: number): Point => {
      switch (name) {
        case "mouth": return inHead(lipsOf(pose, design));
        case "chin": return inHead({ x: Math.sin(headYaw) * 110 * headWidth, y: 122 * headHeight });
        case "forehead": return inHead({ x: Math.sin(headYaw) * 118 * headWidth, y: -70 * headHeight });
        case "ear": return inHead({ x: side * 139 * headWidth * Math.cos(headYaw), y: 18 });
        case "chest": return inBody(0, body.hip - 125 * bodyHeight);
        case "belly": return inBody(0, body.hip - 55 * bodyHeight);
      }
    },
  };
};
export type Joints = ReturnType<typeof jointsOf>;

/** How far the middle of the palm is from the wrist. */
export const palmOf = ({ proportions }: CharacterDesign) => 34 * (0.4 + 0.6 * proportions.limbs);
/** How far the tip of a pointing finger is from the middle of the palm. */
export const fingerOf = ({ proportions }: CharacterDesign) => 60 * (0.4 + 0.6 * proportions.limbs);
