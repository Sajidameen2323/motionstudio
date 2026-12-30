import type { CharacterDesign } from "./design";
import { bodyOf } from "./paint";
import { mouthOf, viewOf } from "./natural/views";
import type { Point, Pose } from "./pose";
import { BODY_TURN, HEAD_TURN, radians, seenFrom } from "./turn";

/** A place on the character's own body, so a hand finds it whatever the pose. "ear" is the one on the side of the hand. */
export type BodyPlace = "mouth" | "chin" | "forehead" | "ear" | "chest" | "belly";
export const BODY_PLACES: readonly BodyPlace[] = ["mouth", "chin", "forehead", "ear", "chest", "belly"];

const turned = ({ x, y }: Point, by: Point, degrees: number): Point => {
  const [cos, sin] = [Math.cos(radians(degrees)), Math.sin(radians(degrees))];
  return { x: by.x + (x - by.x) * cos - (y - by.y) * sin, y: by.y + (x - by.x) * sin + (y - by.y) * cos };
};
/** Turns an offset, such as the rim of a cup seen from the hand, together with the thing it belongs to. */
export const turnPoint = (point: Point, degrees: number): Point => turned(point, { x: 0, y: 0 }, degrees);

/** Turn of the head as it is seen, body included. Only somebody who turns their back can show the back of the head. */
export const headSeen = ({ facing, turn }: Pose): { yaw: number; away: boolean } => {
  const back = Math.abs(facing) > 1;
  // From behind, a head that turns to the right of the frame turns the other way round.
  const seen = back ? seenFrom(facing * BODY_TURN + turn * HEAD_TURN * (3 - 2 * Math.abs(facing))) : { yaw: radians(facing * BODY_TURN + turn * HEAD_TURN), away: false };
  // Close to the side the face is still what counts, so there it stays the drawing from the side.
  return { away: seen.away && Math.abs(seen.yaw) < 0.9, yaw: Math.max(-1.3, Math.min(1.3, seen.yaw)) };
};
/** The same turn in radians. */
export const yawOf = (pose: Pose) => headSeen(pose).yaw;

/** The middle of the lips inside the head drawing. The mouth is drawn from this too, so a cup meets it exactly. */
export const lipsOf = (pose: Pose, { face, proportions, build }: CharacterDesign): Point => {
  const yaw = yawOf(pose);
  if (build === "natural") {
    const view = viewOf(yaw);
    const [x, y] = mouthOf(view);
    return { x: (Math.sign(yaw) || 1) * x * proportions.headWidth + pose.mouthShift * 0.6 * (1 - view.aside), y: (y + pose.mouthOpen * 0.5) * proportions.headHeight };
  }
  const hairy = face.facialHair === "moustache" || face.facialHair === "boxed" || face.facialHair === "goatee";
  return {
    x: Math.sin(yaw) * 116 * proportions.headWidth + pose.mouthShift * Math.max(0, Math.cos(yaw)),
    y: (hairy ? 88 : 76) + (proportions.headHeight - 1) * 40 + pose.nod * 22 * 1.1,
  };
};

/** Length of a thigh, and of a shin. */
export const boneOf = ({ proportions }: CharacterDesign) => (122 * proportions.legs - 28) / 2;
/**
 * How high a chair, a throne or a wall has to be for somebody who sits on it, in drawing units above the feet.
 * Times the `scale` of the character it is in pixels.
 * @capability characters
 * @example const seat = y - seatHeight(king) * scale;
 */
export const seatHeight = (design: CharacterDesign) => 24 + boneOf(design);
/** How far the hips go down to sit. */
const sinking = (design: CharacterDesign) => -bodyOf(design).hip - seatHeight(design) - 30;

/** Joints and places of a posed character, in drawing units from its feet. */
export const jointsOf = (pose: Pose, design: CharacterDesign) => {
  const body = bodyOf(design);
  const { head, headHeight, bodyHeight, headWidth } = design.proportions;
  const down = pose.sit * sinking(design);
  const low = pose.bodyY + down;
  const hip = { x: pose.bodyX, y: body.hip + low };
  // Across the shoulders, and down the spine. Without `seen` both simply turn with the lean.
  const [tipped, leant, trunk] = [radians(pose.seen?.shoulders ?? pose.lean), radians(pose.lean), pose.seen?.trunk ?? 1];
  const [across, along] = [{ x: Math.cos(tipped), y: Math.sin(tipped) }, { x: -Math.sin(leant) * trunk, y: Math.cos(leant) * trunk }];
  const inTrunk = (x: number, y: number): Point => ({ x: hip.x + x * across.x + y * along.x, y: hip.y + x * across.y + y * along.y });
  const inBody = (x: number, y: number) => inTrunk(x, y + low - hip.y);
  const { yaw, away } = seenFrom(pose.facing * BODY_TURN);
  /** From behind, the left of the character is on the left of the frame. */
  const flip = away ? -1 : 1;
  // The head is carried a little in front of the body.
  const neck = inBody(Math.sin(yaw) * 14, body.neck);
  // From the side, a nod tips the whole head.
  const tilt = pose.lean * 0.5 + pose.headTilt + (design.build === "natural" ? pose.nod * Math.sin(yawOf(pose)) * 9 : 0);
  const high = (4 + 124 * headHeight) * head;
  const skull = pose.seen ? { x: neck.x + pose.seen.head.x * high, y: neck.y + pose.seen.head.y * high } : turned({ x: neck.x, y: neck.y - high }, neck, tilt);
  const inHead = ({ x, y }: Point) => turned({ x: skull.x + x * head, y: skull.y + y * head }, skull, tilt);
  const headYaw = yawOf(pose);
  // A natural head is narrower than the classic one for the same `headWidth`.
  const slim = design.build === "natural" ? 0.76 : 1;
  return {
    /** For what is drawn around the hips, and around the middle of the head. */
    onBody: `matrix(${across.x} ${across.y} ${along.x} ${along.y} ${hip.x} ${hip.y})`, onHead: `translate(${skull.x} ${skull.y}) rotate(${tilt}) scale(${head})`,
    inTrunk, skull,
    body, hip, yaw, neck, /** How much lower somebody sits than they stand. */ down, headTilt: tilt,
    /** -1 is the left one. */
    shoulder: (side: number) => inBody(side * flip * body.shoulderX * (design.build === "natural" ? Math.sqrt(Math.max(0, Math.cos(yaw))) : Math.cos(yaw)) - Math.sin(yaw) * 6, body.shoulder),
    place: (name: BodyPlace, side: number): Point => {
      switch (name) {
        case "mouth": return inHead(lipsOf(pose, design));
        case "chin": return inHead({ x: Math.sin(headYaw) * 110 * slim * headWidth, y: 122 * headHeight });
        case "forehead": return inHead({ x: Math.sin(headYaw) * 118 * slim * headWidth, y: -70 * headHeight });
        case "ear": return inHead({ x: side * flip * 139 * slim * headWidth * Math.cos(headYaw), y: 18 });
        case "chest": return inBody(0, body.hip - 125 * bodyHeight);
        case "belly": return inBody(0, body.hip - 55 * bodyHeight);
      }
    },
  };
};
export type Joints = ReturnType<typeof jointsOf>;

/** Size of a hand. */
export const handSize = ({ proportions, build }: CharacterDesign) => (build === "natural" ? 0.92 : 1) * (0.4 + 0.6 * proportions.limbs);
/** How far the middle of the palm is from the wrist. */
export const palmOf = (design: CharacterDesign) => 34 * handSize(design);
/** How far the tip of a pointing finger is from the middle of the palm. */
export const fingerOf = (design: CharacterDesign) => 60 * handSize(design);
