import { jointsOf, type FigurePose } from "./design";
import { MotionStudioError } from "../core/errors";
import { breathAt, valuesAt } from "./gait";

type Tree = number | readonly Tree[];
const flat = (v: Tree): number[] => (typeof v === "number" ? [v] : v.flatMap(flat));
const fill = (like: Tree, from: number[]): Tree => (typeof like === "number" ? (from.shift() ?? 0) : like.map((v) => fill(v, from)));

/**
 * A movement as a row of whole poses with the moments they are reached. Every pose must name the same parts of the body.
 * @capability figures
 * @preview figure-moves
 * @example <Figure rest={standing} pose={posesAt(time, [[0, standing], [0.6, bowed]])} />
 */
export const posesAt = (time: number, keys: readonly (readonly [at: number, pose: FigurePose])[]): FigurePose => {
  const first = keys[0]?.[1];
  if (!first) throw new MotionStudioError("posesAt needs at least one pose.");
  const names = (Object.keys(first) as (keyof FigurePose)[]).filter((name) => first[name] !== undefined);
  return Object.fromEntries(names.map((name) => [name, fill(first[name] as Tree, [...valuesAt(time, keys.map(([at, pose]) => [at, flat((pose[name] ?? first[name]) as Tree)] as const))])])) as FigurePose;
};

/** Raises the hips just enough that no knee goes into the ground: with the feet in place, a leg that straightens lifts its knee. */
const kneesUp = (pose: FigurePose): FigurePose => {
  const hips = pose.hips ?? [0, 0.86, 0];
  const lifted = (by: number): FigurePose => ({ ...pose, hips: [hips[0], hips[1] + by, hips[2]] });
  const clear = (by: number) => jointsOf(lifted(by), {}).legs.every(({ knee }) => knee[1] >= 0.055);
  if (clear(0)) return pose;
  let [low, high] = [0, 0.3];
  for (let i = 0; i < 12; i++) { const half = (low + high) / 2; if (clear(half)) high = half; else low = half; }
  return lifted(high);
};

/** Standing, then flat on the ground with the arms over the head, in 0.62 s. The feet stay where they are, and tip onto the toes. Front is where he falls to. */
const STAND: FigurePose = { hips: [0, 0.85, 0], pelvis: [0, 0.05, 0], chest: [0, 0.08, 0], head: [0, -0.1, 0], leftHand: [0.24, 0.9, 0.16], rightHand: [-0.24, 0.9, 0.16], leftElbow: [0.5, -0.4, -1], rightElbow: [-0.5, -0.4, -1], leftFingers: [[0, -0.6, 0.8], [-1, 0, 0]], rightFingers: [[0, -0.6, 0.8], [1, 0, 0]], leftCurl: 0.3, rightCurl: 0.3, leftFoot: [0.11, 0.075, 0.04], rightFoot: [-0.11, 0.075, -0.04], leftTip: 0, rightTip: 0, leftYaw: 0.12, rightYaw: -0.12, shut: 0.1 };
const DUCK: FigurePose = { ...STAND, hips: [0.02, 0.62, 0.1], pelvis: [0.05, 0.5, 0], chest: [0.1, 0.72, 0], head: [0, 0.75, 0], leftHand: [0.2, 0.62, 0.6], rightHand: [-0.2, 0.56, 0.62], leftFingers: [[0, -0.3, 1], [0, -1, -0.3]], rightFingers: [[0, -0.3, 1], [0, -1, -0.3]], leftCurl: 0.12, rightCurl: 0.12, leftTip: 0.25, rightTip: 0.55, leftFoot: [0.11, 0.09, 0.05], rightFoot: [-0.11, 0.125, -0.02], shut: 0.8 };
const LAND: FigurePose = { ...DUCK, hips: [0.02, 0.33, 0.46], pelvis: [0.05, 1.05, 0], chest: [0.05, 1.15, 0], head: [0, 0.95, 0], leftHand: [0.24, 0.075, 1.02], rightHand: [-0.24, 0.07, 1.06], leftElbow: [1, 0.4, -0.7], rightElbow: [-1, 0.4, -0.7], leftFingers: [[-0.1, 0, 1], [0, -1, 0]], rightFingers: [[0.1, 0, 1], [0, -1, 0]], leftTip: 0.95, rightTip: 1.1, leftFoot: [0.11, 0.155, 0.075], rightFoot: [-0.11, 0.165, 0.0], shut: 1 };
const DOWN: FigurePose = { ...LAND, hips: [0.02, 0.135, 0.68], pelvis: [0.04, 1.5, 0], chest: [0.03, 1.5, 0], head: [0.05, 1.62, 0], leftHand: [0.1, 0.2, 1.36], rightHand: [-0.1, 0.2, 1.38], leftElbow: [1, -0.1, 0.5], rightElbow: [-1, -0.1, 0.5], leftFingers: [[-0.9, 0.25, 0.4], [-0.1, -1, 0.1]], rightFingers: [[0.9, 0.25, 0.4], [0.1, -1, 0.1]], leftCurl: 0.3, rightCurl: 0.3, leftTip: 1.35, rightTip: 1.4, leftFoot: [0.13, 0.165, -0.1], rightFoot: [-0.12, 0.165, -0.105], shut: 1 };
const DROP_REST: FigurePose = { ...DUCK, hips: [0, 0.6, 0.2], pelvis: [0, 0.7, 0], chest: [0, 0.8, 0], head: [0, 0.8, 0], leftHand: [0.36, 0.5, 0.7], rightHand: [-0.36, 0.5, 0.7], leftElbow: [1, 0.3, -0.5], rightElbow: [-1, 0.3, -0.5] };
const drop = (t: number, from: FigurePose = STAND): FigurePose => kneesUp(posesAt(t, [[0, { ...STAND, ...from }], [0.2, DUCK], [0.42, LAND], [0.62, DOWN], [0.74, { ...DOWN, hips: [0.02, 0.125, 0.69], shut: 1 }], [4, DOWN]]));

/** Lying on the side among whatever fell, then up on one hand, then sitting. The two hands come in front of the face last. Front is where the feet point. */
const LIES: FigurePose = { hips: [0, 0.14, 0], pelvis: [0.5, -0.95, 0.5], chest: [0.55, -0.72, 0.4], head: [0.5, -0.1, 0.2], leftHand: [0.36, 0.08, -0.12], rightHand: [-0.22, 0.13, 0.1], leftElbow: [1, 0.2, -0.8], rightElbow: [-1, 0.3, -0.6], leftFingers: [[1, 0, 0.2], [0, -1, 0]], rightFingers: [[-0.3, -0.2, 1], [0, -1, 0]], leftCurl: 0.2, rightCurl: 0.3, leftFoot: [0.2, 0.075, 0.55], rightFoot: [0.0, 0.075, 0.62], leftTip: -0.1, rightTip: -0.2, leftYaw: 0.4, rightYaw: 0.1, shut: 0.9 };
const PROP: FigurePose = { ...LIES, hips: [0, 0.13, 0.0], pelvis: [0.3, -0.55, 0.2], chest: [0.35, -0.1, 0.2], head: [0.3, 0.45, 0.12], leftHand: [0.33, 0.075, -0.2], rightHand: [-0.24, 0.3, 0.24], leftFingers: [[0.8, 0, -0.5], [0, -1, 0]], rightFingers: [[0, -0.6, 1], [0.4, -1, 0]], leftFoot: [0.16, 0.075, 0.56], rightFoot: [-0.1, 0.075, 0.62], shut: 0.6 };
const SITS: FigurePose = { ...PROP, hips: [0, 0.125, 0.02], pelvis: [0.05, -0.28, 0], chest: [0.05, 0.36, 0.03], head: [0.05, 0.4, 0.04], leftHand: [0.17, 0.36, 0.34], rightHand: [-0.2, 0.38, 0.32], leftElbow: [1, -0.6, -0.4], rightElbow: [-1, -0.6, -0.4], leftFingers: [[-0.35, 0.1, 1], [0, 1, -0.2]], rightFingers: [[0.35, 0.1, 1], [0, 1, -0.2]], leftCurl: 0.35, rightCurl: 0.35, leftFoot: [0.17, 0.075, 0.55], rightFoot: [-0.17, 0.075, 0.6], leftTip: -0.05, rightTip: -0.05, leftYaw: 0.3, rightYaw: -0.25, shut: 0.35 };
const LOOKS: FigurePose = { ...SITS, chest: [0.02, 0.42, 0.02], head: [0.02, 0.52, 0.0], leftHand: [0.115, 0.53, 0.335], rightHand: [-0.125, 0.52, 0.33], leftFingers: [[-0.2, 0.45, 1], [-0.15, 1, -0.6]], rightFingers: [[0.2, 0.45, 1], [0.15, 1, -0.6]], leftCurl: 0.22, rightCurl: 0.24, shut: 0.4 };
const RISE_REST: FigurePose = { ...SITS, leftHand: [0.36, 0.4, 0.3], rightHand: [-0.36, 0.4, 0.3], chest: [0, 0.2, 0], head: [0, 0.3, 0] };
const rise = (t: number): FigurePose => {
  const p = posesAt(t, [[0.1, LIES], [0.75, PROP], [1.35, SITS], [1.75, SITS], [2.35, LOOKS], [3.4, { ...LOOKS, leftCurl: 0.42, rightCurl: 0.38, leftHand: [0.12, 0.52, 0.335] }], [6, LOOKS]]);
  const c = p.chest ?? [0, 0, 0];
  return { ...kneesUp(p), chest: [c[0], c[1] + 0.012 * breathAt(t * 1.4, 2), c[2]] };
};

/** From lying on the ground to the knees, slowly, and a hand to the ear. The feet are where the fall left them. */
const PUSH: FigurePose = { ...DOWN, hips: [0.02, 0.15, 0.675], pelvis: [0.06, 1.32, 0.04], chest: [0.12, 0.98, 0.06], head: [0.15, 0.75, 0.05], leftHand: [0.25, 0.07, 1.1], rightHand: [-0.2, 0.1, 1.16], leftElbow: [1, 0.5, -0.6], rightElbow: [-1, 0.4, -0.6], leftFingers: [[-0.2, 0, 1], [0, -1, 0]], rightFingers: [[0.3, 0, 1], [0, -1, 0]], leftCurl: 0.1, rightCurl: 0.2, shut: 0.7 };
const FOURS: FigurePose = { ...PUSH, hips: [0.02, 0.4, 0.42], pelvis: [0.05, 0.9, 0.03], chest: [0.1, 0.95, 0.04], head: [0.05, 0.9, 0.08], leftHand: [0.22, 0.07, 1.0], rightHand: [-0.2, 0.08, 1.0], shut: 0.6 };
const KNEELS: FigurePose = { ...FOURS, hips: [0, 0.415, 0.3], pelvis: [0.03, 0.12, 0.02], chest: [0.06, 0.34, 0.02], head: [0.0, 0.36, 0.08], leftHand: [0.18, 0.5, 0.66], rightHand: [-0.18, 0.46, 0.68], leftElbow: [1, -0.4, -0.7], rightElbow: [-1, -0.4, -0.7], leftFingers: [[-0.2, -0.7, 0.7], [-0.3, -0.5, -0.5]], rightFingers: [[0.2, -0.7, 0.7], [0.3, -0.5, -0.5]], leftCurl: 0.25, rightCurl: 0.25, leftTip: 1.3, rightTip: 1.35, shut: 0.45 };
const EAR: FigurePose = { ...KNEELS, chest: [0.05, 0.26, 0.04], head: [-0.06, 0.28, 0.2], leftHand: [0.115, 0.915, 0.44], leftElbow: [1, -0.5, 0.2], leftFingers: [[-0.1, 1, 0.0], [-1, -0.2, 0.05]], leftCurl: 0.12, shut: 0.8 };
const AWAKE: FigurePose = { ...KNEELS, chest: [0, 0.12, 0], head: [0, -0.06, 0.02], leftHand: [0.2, 0.52, 0.6], shut: 0.1 };
const getUp = (t: number): FigurePose => {
  const p = posesAt(t, [[0, DOWN], [0.75, PUSH], [1.05, PUSH], [1.65, FOURS], [2.3, KNEELS], [2.75, EAR], [3.45, EAR], [4.1, AWAKE], [9, AWAKE]]);
  const c = p.chest ?? [0, 0, 0];
  return { ...kneesUp(p), chest: [c[0], c[1] + 0.012 * breathAt(t * 1.6, 2), c[2]] };
};

/**
 * Whole movements for a `Figure`: give it `rest` as resting pose and `at(seconds)` as pose.
 * - `fall`: from standing to flat on the ground with the arms over the head, in 0.6 seconds. `at(t, from)` starts from another pose. Falls to its front.
 * - `sitUp`: from lying on the side to sitting, then looks at both hands. 2.4 seconds.
 * - `getUp`: from lying on the front to the knees, a hand to the ear, then the head comes up. 4 seconds.
 * @capability figures
 * @preview figure-moves
 * @example <Figure rest={figureMoves.fall.rest} pose={figureMoves.fall.at(time - 1)} />
 */
export const figureMoves = {
  fall: { rest: DROP_REST, at: drop },
  sitUp: { rest: RISE_REST, at: rise },
  getUp: { rest: DROP_REST, at: getUp },
};
