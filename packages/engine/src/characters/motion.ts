import { MotionStudioError } from "../core/errors";
import { boneOf, jointsOf, palmOf } from "./anchors";
import type { CharacterDesign } from "./design";
import { limbsOf } from "./limbs";
import type { Point, Pose } from "./pose";

type Rows = readonly (readonly number[])[];
/** How a real person moved, read from a clip with `ms motion`. In leg and arm lengths, so that it fits every character. Import it from the project's `motions` folder. */
export interface Motion {
  fps: number;
  /** Which way the person was turned: -1 left, 1 right, 0 to the camera. */
  way: number;
  /** Degrees, clockwise. */
  lean: readonly number[];
  /** Middle of the hips: how far from the start, and how high above the ground. */
  hip: Rows;
  /** `foot` is where it is on the way and how high. `hand` is seen from its shoulder. */
  left: { foot: Rows; hand: Rows };
  right: { foot: Rows; hand: Rows };
}
/** A part of a motion, or another speed. */
export interface MotionPart { of: Motion; /** Seconds of the motion. Default: all of it. */ from?: number; to?: number; /** 2 is twice as fast. Default 1. */ speed?: number }

interface Play { at: number; end: number; from: number; to: number; speed: number; of: Motion; /** The character is turned the other way than the person was. */ mirrored: boolean; turn: number }

/** Seconds from the acting into a motion, before it starts, and back after it. */
const [INTO, BACK] = [0.25, 0.4];
const within = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = (t: number) => within(t) ** 2 * (3 - 2 * within(t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Every motion of a whole performance, in order. */
export const playsOf = (acting: readonly { at: number; motion?: Motion | MotionPart }[], facingAt: (t: number) => number): Play[] => {
  const plays: Play[] = [];
  for (const { at, motion } of acting) {
    if (!motion) continue;
    const { of, from = 0, to, speed = 1 } = "of" in motion ? motion : { of: motion };
    const long = (of.lean.length - 1) / of.fps;
    const until = to ?? long;
    if (!(speed > 0)) throw new MotionStudioError(`motion \`speed\` must be above 0, got ${speed}.`);
    if (!(from >= 0 && until > from && until <= long + 0.05)) throw new MotionStudioError(`This motion is ${long.toFixed(2)} seconds long, and cannot be played from ${from} to ${until}.`);
    const last = plays.at(-1);
    if (last && at < last.end - 1e-6) throw new MotionStudioError(`The motion at ${at}s starts before the last one is done, at ${last.end.toFixed(2)}s.`);
    const facing = facingAt(at);
    const mirrored = of.way !== 0 && Math.abs(facing) > 0.2 && Math.sign(facing) !== of.way;
    plays.push({ at, end: at + (until - from) / speed, from, to: until, speed, of, mirrored, turn: of.way * (mirrored ? -1 : 1) });
  }
  return plays;
};

const shareOf = ({ at, end }: Play, time: number) => (time < at ? smooth((time - at + INTO) / INTO) : time > end ? 1 - smooth((time - end) / BACK) : 1);
const row = (rows: Rows, frame: number): readonly [number, number] => {
  const i = within(Math.floor(frame), 0, rows.length - 1);
  const [a = [], b = []] = [rows[i], rows[Math.min(rows.length - 1, i + 1)]];
  const u = within(frame - i);
  return [mix(a[0] ?? 0, b[0] ?? 0, u), mix(a[1] ?? 0, b[1] ?? 0, u)];
};
const frameAt = ({ at, from, to, speed, of }: Play, time: number) => within(from + (time - at) * speed, from, to) * of.fps;
/** The limb of the person that this side of the character plays. */
const limb = ({ of, mirrored }: Play, side: number) => ((side < 0) !== mirrored ? of.left : of.right);
const signOf = ({ mirrored }: Play) => (mirrored ? -1 : 1);

/** How far motions have carried the body until `time`, in drawing units. */
export const carriedBy = (plays: readonly Play[], time: number, design: CharacterDesign): number =>
  plays.reduce((sum, play) => sum + (time <= play.at ? 0 : signOf(play) * (row(play.of.hip, frameAt(play, time))[0] - row(play.of.hip, play.from * play.of.fps)[0])), 0) * boneOf(design) * 2;

/** Feet, hips and trunk as the person had them, on the legs of this character. */
export const motionBody = (pose: Pose, time: number, plays: readonly Play[], design: CharacterDesign): Pose => {
  const { body } = jointsOf({ ...pose, bodyX: 0, bodyY: 0, lean: 0, sit: 0 }, design);
  const long = boneOf(design) * 2;
  let result = pose;
  for (const play of plays) {
    const share = shareOf(play, time);
    if (share <= 0) continue;
    const frame = frameAt(play, time);
    const sign = signOf(play);
    const [hipX, hipUp] = row(play.of.hip, frame);
    const foot = (side: number): Point => { const [x, up] = row(limb(play, side).foot, frame); return { x: sign * (x - hipX) * long, y: Math.min(0, -up * long) }; };
    const feet = [foot(-1), foot(1)] as const;
    const carries = feet.map(({ y }) => within((y + 40) / 30));
    const leg = long * 0.985;
    // As high as the person was, but no higher than legs reach that stand on the ground.
    let hip = Math.max(-(hipUp * long + 44), body.hip - 4 + Math.max(feet[0].y, feet[1].y));
    feet.forEach(({ x, y }, i) => { hip += Math.max(0, y - 36 - Math.sqrt(Math.max(0, leg ** 2 - x ** 2)) - hip) * (carries[i] ?? 0); });
    /** A foot in the air comes along when the leg is too short for it. */
    const reached = ({ x, y }: Point, carry: number): Point => { const dy = y - 36 - hip; const by = mix(Math.min(1, leg / Math.max(1, Math.hypot(x, dy))), 1, carry); return { x: x * by, y: Math.min(0, hip + dy * by + 36) }; };
    const lean = sign * (row(play.of.lean.map((one) => [one]), frame)[0]);
    // Into the first picture the feet step, and out of the last one.
    const steps = share < 1 ? Math.sin(Math.PI * share) * 16 : 0;
    const placed = (from: Point, to: Point): Point => ({ x: mix(from.x, to.x, share), y: Math.min(0, mix(from.y, to.y, share) - steps * within(Math.abs(to.x - from.x) / 60)) });
    result = {
      ...result, footL: placed(result.footL, reached(feet[0], carries[0] ?? 0)), footR: placed(result.footR, reached(feet[1], carries[1] ?? 0)),
      bodyX: mix(result.bodyX, 0, share), bodyY: mix(result.bodyY, hip - body.hip, share), lean: mix(result.lean, lean, share), headTilt: result.headTilt - lean * 0.42 * share,
      heading: mix(result.heading, play.turn, share), moving: Math.max(result.moving, share), sit: result.sit * (1 - share),
      facing: play.turn === 0 ? mix(result.facing, 0, share) : Math.abs(result.facing) > 0.3 ? result.facing : mix(result.facing, play.turn * 0.85, share),
    };
  }
  return result;
};

/** Hands as the person had them, seen from the shoulders. What holds them elsewhere lets go meanwhile. */
export const motionHands = (pose: Pose, time: number, plays: readonly Play[], design: CharacterDesign): Pose => {
  let result = pose;
  for (const play of plays) {
    const share = shareOf(play, time);
    if (share <= 0) continue;
    const { joints, arms } = limbsOf(result, design);
    const whole = joints.body.reach + palmOf(design);
    for (const { side, shoulder } of arms) {
      const [x, y] = row(limb(play, side).hand, frameAt(play, time));
      // A camera sees an arm that points towards it shorter than it is, so all are stretched a little.
      const far = Math.max(0.01, Math.hypot(x, y));
      const by = (whole * Math.min(0.99, Math.sqrt(far))) / far;
      const to = { x: shoulder.x + signOf(play) * x * by, y: shoulder.y + y * by };
      const [now, target] = side < 0 ? [result.reachL, result.targetL] : [result.reachR, result.targetR];
      const kept = now + (1 - now) * share;
      const at = now > 0 ? { x: mix(target.x, to.x, share), y: mix(target.y, to.y, share) } : to;
      result = side < 0 ? { ...result, reachL: kept, targetL: at } : { ...result, reachR: kept, targetR: at };
    }
  }
  return result;
};
