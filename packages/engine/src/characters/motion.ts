import { MotionStudioError } from "../core/errors";
import { boneOf, jointsOf, palmOf } from "./anchors";
import type { CharacterDesign } from "./design";
import { limbsOf } from "./limbs";
import type { Elbow, Point, Pose } from "./pose";
import { BODY_TURN, HEAD_TURN } from "./turn";

type Rows = readonly (readonly number[])[];
/** `palm` is how far the hand bends at the wrist, in degrees, clockwise. `knee` is seen from its hip. `sole` is where the toes point, 1 to the right, and whether the foot lies on something. */
export interface MotionLimbs { foot: Rows; hand: Rows; elbow?: Rows; knee?: Rows; sole?: Rows; palm?: readonly number[] }
/** How a real person moved, read from a clip with `ms motion`. In leg and arm lengths, so that it fits every character. Import it from the project's `motions` folder. */
export interface Motion {
  fps: number;
  /** Which way the person was turned: -1 left, 1 right, 0 to the camera. */
  way: number;
  /** The legs were not seen. The character keeps its own, so let it `sit`. `hip` is how far the hips move from their place. */
  seated?: boolean;
  /** Degrees, clockwise. */
  lean: readonly number[];
  /** Which way the body is turned all the time, as `facing`. This and the next three only in a motion seen from the front. */
  turn?: readonly number[];
  /** How long the trunk looks, 1 upright, and how far the line of the shoulders is tipped, in degrees. */
  trunk?: Rows;
  /** Which way the head is turned, as `facing`, and how far it is tipped, in degrees. */
  head?: Rows;
  /** How far the head looks down: 1 is a nod, 2 is all the way. */
  nod?: readonly number[];
  /** The middle of the head from the neck, 1 for its usual distance. */
  skull?: Rows;
  /** Middle of the hips: how far from the start, and how high above the ground. */
  hip: Rows;
  /** How high the lower foot is, from the start. Only in a motion that climbs. `foot` and `hip` are above it. */
  rise?: readonly number[];
  /** `foot` is where it is on the way and how high. `hand` and `elbow` are seen from their shoulder. */
  left: MotionLimbs;
  right: MotionLimbs;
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
const valueAt = (values: readonly number[], frame: number) => { const i = Math.floor(frame); const a = values[i] ?? 0; return mix(a, values[i + 1] ?? a, frame - i); };
const frameAt = ({ at, from, to, speed, of }: Play, time: number) => within(from + (time - at) * speed, from, to) * of.fps;
/** The limb of the person that this side of the character plays. */
const limb = ({ of, mirrored }: Play, side: number) => ((side < 0) !== mirrored ? of.left : of.right);
const signOf = ({ mirrored }: Play) => (mirrored ? -1 : 1);

/** How far motions have carried the body until `time`, in drawing units. */
export const carriedBy = (plays: readonly Play[], time: number, design: CharacterDesign): number =>
  plays.reduce((sum, play) => sum + (time <= play.at || play.of.seated ? 0 : signOf(play) * (row(play.of.hip, frameAt(play, time))[0] - row(play.of.hip, play.from * play.of.fps)[0])), 0) * boneOf(design) * 2;

/** How far motions that climb have brought the body up until `time`, in drawing units. */
export const risenBy = (plays: readonly Play[], time: number, design: CharacterDesign): number =>
  plays.reduce((sum, play) => {
    const { rise } = play.of;
    if (!rise || time <= play.at) return sum;
    return sum + valueAt(rise, frameAt(play, time)) - valueAt(rise, play.from * play.of.fps);
  }, 0) * boneOf(design) * 2;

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
    const soles = ([-1, 1] as const).map((side) => { const { sole } = limb(play, side); return sole ? row(sole, frame) : undefined; });
    const carries = feet.map(({ y }, i) => soles[i]?.[1] ?? within((y + 40) / 30));
    // With knees of its own a leg may look a little longer than it is, rather than pull the hips down.
    const leg = long * (soles[0] ? 1.07 : 0.99);
    // As high as the person was, but no higher than legs reach that stand on the ground.
    let hip = Math.max(-(hipUp * long + 44), body.hip - 4 + Math.max(feet[0].y, feet[1].y));
    feet.forEach(({ x, y }, i) => { hip += Math.max(0, y - 42 - Math.sqrt(Math.max(0, leg ** 2 - x ** 2)) - hip) * (carries[i] ?? 0); });
    /** A foot in the air comes along when the leg is too short for it. */
    const reached = ({ x, y }: Point, carry: number): Point => { const dy = y - 36 - hip; const by = mix(Math.min(1, leg / Math.max(1, Math.hypot(x, dy))), 1, carry); return { x: x * by, y: Math.min(0, hip + dy * by + 36) }; };
    const lean = sign * valueAt(play.of.lean, frame);
    const turn = play.of.turn ? sign * valueAt(play.of.turn, frame) : null;
    // Three-quarters is still from the front.
    const front = Math.abs(result.facing) < 0.5 ? result.facing : mix(result.facing, 0, share);
    const facing = play.turn === 0 ? mix(front, turn ?? front, share) : Math.abs(result.facing) > 0.3 ? result.facing : mix(result.facing, play.turn * 0.85, share);
    const heading = mix(result.heading, play.turn, share);
    // A turned body draws its stance narrower. These feet stand where they stand.
    const across = Math.cos((facing * BODY_TURN * Math.PI) / 180);
    const narrow = mix(1, Math.abs(heading) + (1 - Math.abs(heading)) * (0.3 + 0.7 * across), share);
    const wide = ({ x, y }: Point): Point => ({ x: x / narrow, y });
    // Who bends far looks down, who leans a little keeps the head up.
    const nods = 0.42 * (1 - 0.6 * smooth((Math.abs(lean) - 35) / 40));
    // Into the first picture the feet step, and out of the last one.
    const steps = share < 1 ? Math.sin(Math.PI * share) * 16 : 0;
    const placed = (from: Point, to: Point): Point => ({ x: mix(from.x, to.x, share), y: Math.min(0, mix(from.y, to.y, share) - steps * within(Math.abs(to.x - from.x) / 60)) });
    result = {
      ...result, footL: placed(result.footL, wide(reached(feet[0], carries[0] ?? 0))), footR: placed(result.footR, wide(reached(feet[1], carries[1] ?? 0))),
      bodyX: mix(result.bodyX, 0, share), bodyY: mix(result.bodyY, hip - body.hip, share), lean: mix(result.lean, lean, share), headTilt: result.headTilt - lean * nods * share,
      heading, moving: Math.max(result.moving, share), sit: result.sit * (1 - share),
      facing,
    };
    if (play.of.seated) {
      const [fromX] = row(play.of.hip, play.from * play.of.fps);
      // The body has its movement from the clip. A laugh played over it is then only in the face, and does not lift a hand off the table.
      result = { ...result, squash: pose.squash * (1 - share), footL: pose.footL, footR: pose.footR, heading: pose.heading, sit: pose.sit, bodyX: pose.bodyX + sign * (hipX - fromX) * long * share, bodyY: pose.bodyY * (1 - share) - hipUp * long * share };
    }
    const { trunk, head, skull } = play.of;
    if (trunk && head && skull) {
      const [[long, shoulders], [headYaw, tilt], [x, y]] = [row(trunk, frame), row(head, frame), row(skull, frame)];
      const own = ((result.lean * 0.5 + pose.headTilt) * Math.PI) / 180;
      result.headTilt = mix(pose.headTilt, sign * tilt - result.lean * 0.5, share);
      result.turn = mix(pose.turn, within(((sign * headYaw - facing) * BODY_TURN) / HEAD_TURN, -1.2, 1.2), share);
      const nod = play.of.nod ? valueAt(play.of.nod, frame) : pose.nod;
      const down = within((nod - 0.35) / 0.8) * share;
      result.nod = mix(pose.nod, nod, share);
      result.lookY = mix(pose.lookY, 1, down);
      [result.lidL, result.lidR] = [mix(pose.lidL, Math.min(pose.lidL, 0.56), down), mix(pose.lidR, Math.min(pose.lidR, 0.56), down)];
      result.seen = { trunk: mix(1, long, share), shoulders: mix(result.lean, sign * shoulders, share), head: { x: mix(Math.sin(own), sign * x, share), y: mix(-Math.cos(own), y, share) } };
    }
    for (const side of [-1, 1] as const) {
      const { knee } = limb(play, side);
      const sole = soles[side < 0 ? 0 : 1];
      if (!knee || !sole) continue;
      const [x, y] = row(knee, frame);
      const led = { x: sign * x * boneOf(design) * 2, y: y * boneOf(design) * 2, toes: sign * sole[0], stands: sole[1], share };
      result = side < 0 ? { ...result, kneeL: led } : { ...result, kneeR: led };
    }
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
      const frame = frameAt(play, time);
      const { hand, elbow, palm } = limb(play, side);
      const [x, y] = row(hand, frame);
      const [bentX, bentY] = elbow ? row(elbow, frame) : [0, 0];
      // A camera sees an arm that points towards it shorter than it is, so all are stretched a little.
      const stretched = (dx: number, dy: number, part: number, long: number): Point => { const far = Math.max(0.01, Math.hypot(dx, dy)); const by = (long * Math.min(0.99, (far / part) ** (play.of.trunk ? 0.85 : 0.5))) / far; return { x: signOf(play) * dx * by, y: dy * by }; };
      const bent = stretched(bentX, bentY, 0.5, joints.body.reach / 2);
      // The palm goes on from the wrist in its full length. A forearm that looks shorter than it would turn the hand round.
      const fore = stretched(x - bentX, y - bentY, 0.5, joints.body.reach / 2);
      const on = 1 + palmOf(design) / Math.max(12, Math.hypot(fore.x, fore.y));
      const over = elbow ? { x: fore.x * on, y: fore.y * on } : stretched(x, y, 1, whole);
      const to = elbow ? { x: shoulder.x + bent.x + over.x, y: shoulder.y + bent.y + over.y } : { x: shoulder.x + over.x, y: shoulder.y + over.y };
      const led: { elbowL?: Elbow; elbowR?: Elbow } = elbow ? { [side < 0 ? "elbowL" : "elbowR"]: { ...bent, share, ...(palm ? { palm: signOf(play) * valueAt(palm, frame) } : {}) } } : {};
      const [now, target] = side < 0 ? [result.reachL, result.targetL] : [result.reachR, result.targetR];
      const kept = now + (1 - now) * share;
      const at = now > 0 ? { x: mix(target.x, to.x, share), y: mix(target.y, to.y, share) } : to;
      result = side < 0 ? { ...result, ...led, reachL: kept, targetL: at } : { ...result, ...led, reachR: kept, targetR: at };
    }
  }
  return result;
};
