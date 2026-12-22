import { MotionStudioError } from "../core/errors";
import { oscillate } from "../core/principles";
import type { Beat } from "./acting";
import { jointsOf, palmOf, turnPoint } from "./anchors";
import type { CharacterDesign } from "./design";
import { ruleOf, type Thing } from "./doing";
import type { Point, Pose } from "./pose";

interface PouringProps {
  pose: Pose;
  things: { left?: Thing; right?: Thing };
  time: number;
  acting: readonly Beat[];
  origin: { x: number; y: number; scale: number };
}

const workOf = (acting: readonly Beat[], time: number) => acting.findLast((beat) => beat.doing !== undefined && beat.at <= time)?.doing ?? null;

/** Where a part of the thing in one hand is, in drawing units from the feet at time 0. */
export const partOf = (pose: Pose, side: "left" | "right", part: Point): Point => {
  const [palm, tilt, aim] = side === "left" ? [pose.targetL, pose.tiltL, pose.aimL] : [pose.targetR, pose.tiltR, pose.aimR];
  const { x, y } = turnPoint({ x: part.x * (aim === "free" ? 1 : aim), y: part.y }, tilt);
  return { x: pose.x + palm.x + x, y: pose.y + palm.y + y };
};

/** What runs from the spout to the place that `pour` aims at. */
export const Pouring = ({ pose, things, time, acting, origin }: PouringProps) => {
  const doing = workOf(acting, time);
  if (pose.flow <= 0.02 || doing?.do !== "pour" || !doing.at) return null;
  const { hand = "right", thing } = ruleOf(doing, things);
  if (!thing?.points.spout) return null;
  const from = partOf(pose, hand, thing.points.spout);
  const to = { x: (doing.at.x - origin.x) / origin.scale, y: (doing.at.y - origin.y) / origin.scale + 10 };
  return (
    <path
      d={`M ${from.x} ${from.y} Q ${to.x + oscillate(time, { period: 0.31, amplitude: 2 })} ${from.y + 8} ${to.x} ${to.y}`}
      fill="none" stroke={thing.pours ?? "#7CC7F2"} strokeWidth={(11 + oscillate(time, { period: 0.17, amplitude: 1.5 })) * pose.flow} strokeLinecap="round"
    />
  );
};

/** An arm that is too short would miss its place without a word. This says how far to move. */
export const checkReach = (pose: Pose, design: CharacterDesign, time: number, acting: readonly Beat[]) => {
  const doing = workOf(acting, time);
  if (!doing?.at || doing.do === "point") return;
  const joints = jointsOf(pose, design);
  for (const [side, palm, reach, busy] of [[-1, pose.targetL, pose.reachL, pose.busyL], [1, pose.targetR, pose.reachR, pose.busyR]] as const) {
    if (reach < 1 || busy < 1) continue;
    const shoulder = joints.shoulder(side);
    const missing = Math.hypot(palm.x - shoulder.x, palm.y - shoulder.y) - joints.body.reach - palmOf(design);
    if (doing.do === "pour" && palm.y < joints.place("chin", side).y && Math.abs(palm.x) < 130 * design.proportions.head) {
      throw new MotionStudioError(
        `${design.id} pours right in front of the face at ${time.toFixed(2)}s. Put \`at\` further away from the body, or lower.`,
      );
    }
    if (missing > 10) {
      throw new MotionStudioError(
        `${design.id} cannot reach the place of "${doing.do}" at ${time.toFixed(2)}s: it is ${Math.round(missing)} units too far. Stand closer, use \`walkTo\`, or move the place.`,
      );
    }
  }
};
