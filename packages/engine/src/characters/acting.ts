import { resolveEase, type Ease } from "../core/easing";
import { finite, MotionStudioError, pick } from "../core/errors";
import { keyframesAt } from "../core/motion";
import { oscillate } from "../core/principles";
import { createRandom } from "../core/random";
import { mouthAt, type Speech } from "./lipsync";
import { BODY_PLACES, fingerOf, jointsOf, turnPoint, type BodyPlace, type Joints } from "./anchors";
import { characters, type CharacterDesign, type Manner } from "./design";
import { ruleOf, type Act, type Contact, type Doing, type Thing } from "./doing";
import { behind, bendArm, limbsOf } from "./limbs";
import { carriedBy, motionBody, motionHands, playsOf, risenBy, type Motion, type MotionPart } from "./motion";
import { keysOf, moveBody, moveHands, travelled, type Move } from "./moves";
import { blendPose, expressions, gestures, mixPoint, neutral, type ExpressionName, type GestureName, swingPoint, type Aim, type ArmFlow, type HandShape, type Point, type Pose } from "./pose";
import { BODY_TURN, HEAD_TURN } from "./turn";

type Action = { seconds: number; play: (pose: Pose, t: number) => Pose };

const bell = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
/** 0 to 1 and back, with time at the top. */
const hold = (t: number, edge = 0.2) => {
  const ramp = Math.min(1, Math.max(0, Math.min(t, 1 - t) / edge));
  return ramp * ramp * (3 - 2 * ramp);
};

/**
 * One-off movements that play on top of the current expression and gesture, then hand back to them.
 * @capability characters
 * @preview actions
 * @example <Character design="arun" x={960} y={950} acting={[{ at: 1, action: "jump" }]} />
 */
export const actions = {
  nod: { seconds: 0.8, play: (p, t) => ({ ...p, nod: p.nod + Math.sin(t * 4 * Math.PI) * 0.75 * (1 - t) + 0.25 * bell(t), bodyY: p.bodyY + bell(t) * 4 }) },
  shake: { seconds: 0.9, play: (p, t) => ({ ...p, turn: p.turn * (1 - hold(t)) + Math.sin(t * 5 * Math.PI) * 0.8 * hold(t), lookX: p.lookX * (1 - hold(t)) }) },
  jump: {
    seconds: 1.05,
    play: (p, t) => {
      const crouch = keyframesAt(t, [{ at: 0, value: 0 }, { at: 0.24, value: 1 }, { at: 0.36, value: 0, ease: "exit" }]);
      const height = keyframesAt(t, [
        { at: 0.3, value: 0 }, { at: 0.52, value: 1, ease: (u) => 1 - (1 - u) ** 2 }, { at: 0.74, value: 0, ease: "fall" },
      ]);
      const impact = keyframesAt(t, [{ at: 0.74, value: 0 }, { at: 0.8, value: 1, ease: "enter" }, { at: 1, value: 0, ease: "move" }]);
      const tuck = (foot: Point, side: number) => ({ x: foot.x + side * 16 * height, y: foot.y - 22 * height });
      return {
        ...p, y: p.y - 140 * height, bodyY: p.bodyY + 32 * crouch + 26 * impact,
        squash: p.squash - 0.07 * crouch - 0.15 * impact + 0.06 * height,
        handL: { x: p.handL.x - 14 * height, y: p.handL.y - 60 * height + 22 * crouch },
        handR: { x: p.handR.x + 14 * height, y: p.handR.y - 60 * height + 22 * crouch },
        footL: tuck(p.footL, -1), footR: tuck(p.footR, 1),
      };
    },
  },
  take: {
    seconds: 0.8,
    play: (p, t) => {
      const down = keyframesAt(t, [{ at: 0, value: 0 }, { at: 0.22, value: 1 }, { at: 0.4, value: 0, ease: "exit" }]);
      const up = keyframesAt(t, [{ at: 0.28, value: 0 }, { at: 0.48, value: 1, ease: "enter" }, { at: 1, value: 0, ease: "settle" }]);
      return {
        ...p, squash: p.squash - 0.14 * down + 0.13 * up, bodyY: p.bodyY + 18 * down, y: p.y - 26 * bell((t - 0.32) / 0.3),
        lidL: p.lidL * (1 - 0.95 * down) + 0.12 * up, lidR: p.lidR * (1 - 0.95 * down) + 0.12 * up,
      };
    },
  },
  laugh: {
    seconds: 1.5,
    play: (p, t) => {
      const amount = hold(t, 0.15);
      const shake = Math.abs(Math.sin(t * 6 * Math.PI));
      return {
        ...p, bodyY: p.bodyY - 12 * shake * amount, squash: p.squash + (0.03 * shake - 0.02) * amount,
        nod: p.nod - (0.55 - shake * 0.15) * amount, headTilt: p.headTilt - 5 * amount, cheek: p.cheek + (1 - p.cheek) * amount,
        lidL: p.lidL * (1 - 0.95 * amount), lidR: p.lidR * (1 - 0.95 * amount), smile: p.smile + (1 - p.smile) * amount,
        mouthWidth: p.mouthWidth + (56 - p.mouthWidth) * amount, mouthOpen: p.mouthOpen + (22 + 8 * shake - p.mouthOpen) * amount,
      };
    },
  },
  wave: {
    seconds: 1.7,
    play: (p, t) => ({
      ...p, headTilt: p.headTilt + 4 * hold(t), shapeR: hold(t) > 0.3 ? "open" : p.shapeR,
      handR: mixPoint(p.handR, { x: 244 + Math.sin(t * 8 * Math.PI) * 34, y: -420 + Math.abs(Math.sin(t * 8 * Math.PI)) * 8 }, hold(t)),
    }),
  },
  type: {
    seconds: 1.6,
    play: (p, t) => {
      const tap = (shift: number) => Math.max(0, Math.sin((t * 9 + shift) * 2 * Math.PI)) * 13 * hold(t, 0.08);
      return { ...p, handL: { x: p.handL.x, y: p.handL.y - tap(0) }, handR: { x: p.handR.x, y: p.handR.y - tap(0.5) }, nod: p.nod + Math.sin(t * 6 * Math.PI) * 0.06 };
    },
  },
  tremble: { seconds: 1, play: (p, t) => ({ ...p, bodyX: p.bodyX + Math.sin(t * 14 * Math.PI) * 5 * hold(t), headTilt: p.headTilt + Math.sin(t * 13 * Math.PI) * 1.5 * hold(t) }) },
} satisfies Record<string, Action>;
export type ActionName = keyof typeof actions;

const LOOKS = {
  ahead: { x: 0, y: 0 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
  "up-left": { x: -0.8, y: -0.8 }, "up-right": { x: 0.8, y: -0.8 }, "down-left": { x: -0.8, y: 0.8 }, "down-right": { x: 0.8, y: 0.8 },
} satisfies Record<string, Point>;
/** Share of a full quarter turn. Above 1 is seen from behind. */
const FACINGS = { front: 0, left: -0.42, right: 0.42, "side-left": -0.85, "side-right": 0.85, back: 2, "back-left": -1.58, "back-right": 1.58 };
export type FacingName = keyof typeof FACINGS;
/** Where the head ends up for a look to the side, in degrees, and how much of that the body does by itself. */
const LOOK = { head: 0.7 * HEAD_TURN + 0.28 * BODY_TURN, body: 0.28 };

/** A point in pixels of the stage, or a place on the own body with an offset in drawing units. */
export type Reach = Point | { to: BodyPlace; x?: number; y?: number };

const GLASSES = { on: 0, up: 1, down: -1 };
export type LookName = keyof typeof LOOKS;

/** One direction to the actor. What it leaves out stays as it was. */
export interface Beat {
  /** Seconds after the scene starts. Use `useCue` to act on a spoken word. */
  at: number;
  expression?: ExpressionName;
  gesture?: GestureName;
  /** Where to look: a direction, or -1 to 1 on both axes. Stays until changed. */
  look?: LookName | Point;
  /** Turns the whole body. Without it the body follows `look` a little. "left" and "right" are three-quarter views, "back" is from behind, for the natural build. Stays until changed. */
  facing?: FacingName | number;
  /** Sits down on something as high as `seatHeight`, or stands up again. For the natural build. Stays until changed. */
  sit?: boolean;
  /** Brings a hand exactly to a point of the stage or of the own body: a cup, a door, the mouth. Null lets go. Stays until changed. */
  reach?: { left?: Reach | null; right?: Reach | null };
  /** Uses a thing or works at a place: "drink", "pour", "press". Hands, tilt, head and eyes follow the rules of `doings`. Null stops. Stays until changed. */
  doing?: Doing | null;
  /** What a hand does while it reaches, for example "hold". Stays until `reach` lets go. */
  hands?: { left?: HandShape; right?: HandShape };
  /** Puts glasses on the nose, up on the head, or down to look over them. Stays until changed. */
  glasses?: keyof typeof GLASSES;
  /** Plays once on top of everything else. */
  action?: ActionName;
  /**
   * Any action of the whole body, from its extremes: a kick is where the foot hits, a throw where the hand lets go. Wind-up, arcs, balance, knees, landing and
   * swing-out are worked out. Goes back to the acting by itself, unless its last extreme has `stay`; null ends that.
   */
  move?: Move | readonly Move[] | null;
  /**
   * Moves as a real person did in a clip, read with `ms motion`. The first picture is reached at `at`. Turned the other way than that person, the character does it mirrored.
   * It ends where the person ended, and goes back to the acting by itself.
   */
  motion?: Motion | MotionPart;
  /** Walk to this horizontal position, in pixels of the stage. */
  walkTo?: number;
  /** Walking speed in pixels per second. Default suits the character's legs. */
  speed?: number;
  /** Exact values for single controls. Only for this beat: the next one drops them. */
  pose?: Partial<Pose>;
  /** Seconds to reach the new pose. Left out, every part takes the time it needs: a hand that goes far takes longer than one that goes near. */
  duration?: number;
  /** Default "natural". */
  ease?: Ease;
}

export interface Performance {
  acting?: readonly Beat[];
  speech?: readonly Speech[];
  /** How the character carries themselves. */
  manner?: Manner;
  /** Varies blinking and breathing between characters. */
  seed?: string;
  /** Resting place of the feet, either side of the middle. */
  stance?: number;
  /** Length of one step, in drawing units. */
  step?: number;
  /** Stage position at time 0 and pixels per drawing unit, for `walkTo`. */
  origin?: { x: number; y?: number; scale: number };
  /** Whose body it is, so that hands find its mouth and chest. Default Juno. */
  design?: CharacterDesign;
  /** What the hands hold, for `doing`. */
  things?: { left?: Thing; right?: Thing };
}

const PLAIN: Manner = { energy: 1, pace: 1, posture: {} };

/** Seconds that a hand takes for a way, in drawing units, and a body for a turn. Real ones do not go twice as far in the same time. */
const handSeconds = (far: number) => Math.min(0.85, 0.42 + far / 1000);
const turnSeconds = (far: number) => Math.min(1.1, 0.5 + far * 0.5);

/** Eyes lead, the head follows, then the body, then the hands. */
const LAG: Partial<Record<keyof Pose, number>> = {
  headTilt: 0.04, turn: 0.03, nod: 0.03, facing: 0.08, lean: 0.06, bodyX: 0.06, bodyY: 0.06, handL: 0.09, handR: 0.07, shapeL: 0.09, shapeR: 0.07,
};

interface Walk { at: number; from: number; to: number; seconds: number }

const walksOf = (acting: readonly Beat[], step: number, { x, scale }: { x: number; scale: number }, carried: (time: number) => number): Walk[] => {
  const walks: Walk[] = [];
  let from = 0;
  for (const beat of acting) {
    if (beat.walkTo === undefined) continue;
    const to = (finite(beat.walkTo, "walkTo") - x) / scale - carried(beat.at);
    const speed = beat.speed === undefined ? step * 2.5 : finite(beat.speed, "walking speed") / scale;
    if (speed <= 0) throw new MotionStudioError(`Walking speed must be above 0, got ${beat.speed}.`);
    const last = walks.at(-1);
    if (last && beat.at < last.at + last.seconds) {
      throw new MotionStudioError(
        `The walk at ${beat.at}s starts before the one at ${last.at}s arrives, at ${(last.at + last.seconds).toFixed(2)}s.`,
      );
    }
    if (Math.abs(to - from) > 1) walks.push({ at: beat.at, from, to, seconds: Math.max(2 * START, Math.abs(to - from) / speed + START) });
    from = to;
  }
  return walks;
};

type Side = "left" | "right";
/** Where a palm is, and how the thing in it is turned. */
interface Held { reach: number; at: Point; tilt: number; aim: Aim; busy: number }
const FREE: Held = { reach: 0, at: { x: 0, y: 0 }, tilt: 0, aim: "free", busy: 0 };

interface Work {
  act: Act;
  /** The way the character works: -1 is left. */
  way: number;
  hand: Side;
  thing?: Thing;
  /** The place on the stage, in drawing units. */
  at: Point | null;
  aim: Aim;
  facing: number;
  look: Point;
}

/** Applies the rules of one action at one moment. */
const workAt = (
  t: number, doing: Doing, things: { left?: Thing; right?: Thing },
  from: { facing: number; x: number; eyes: number; onStage: (point: Point, what: string) => Point },
): Work => {
  const { rule, hand: chosen, thing } = ruleOf(doing, things);
  const at = doing.at ? from.onStage(doing.at, "doing at") : null;
  const ahead = at ? Math.sign(at.x - from.x) : Math.sign(from.facing);
  // A phone goes to the ear that the viewer sees, so the face turns away from that hand.
  const way = doing.do === "call" ? (chosen === "left" ? 1 : -1) : ahead || (chosen === "left" ? -1 : 1);
  const act = rule.play({ t: Math.max(0, t), seconds: doing.seconds ?? rule.seconds });
  const eyes = act.eyes ?? "ahead";
  // Waiting in the hand, a cup already faces the mouth that it will go to.
  const { rim, bite, ear } = thing?.points ?? {};
  const inward = "inward" in rule ? rule.inward : doing.do === "hold" && (rim ?? bite ?? ear) !== undefined;
  const towards = (point: Point): Point => {
    const [dx, dy] = [point.x - from.x, point.y - from.eyes];
    const far = Math.max(220, Math.hypot(dx, dy));
    return { x: dx / far, y: dy / far };
  };
  return {
    act, way, hand: chosen ?? (way > 0 ? "right" : "left"), ...(thing ? { thing } : {}), at, aim: inward ? -way : way,
    facing: way * 0.42,
    look: eyes === "at" && at ? towards(at) : eyes === "thing" ? { x: way * 0.75, y: 0.45 } : { x: way * 0.9, y: 0 },
  };
};

/** Puts the palm where the right part of the thing exactly meets the place. */
const placeContact = (contact: Contact, work: Work, joints: Joints, side: Side, fixed: (point: Point) => Point, design: CharacterDesign): Omit<Held, "reach"> => {
  const { way, thing, at, aim } = work;
  const spot = contact.to === "at" ? fixed(at ?? { x: 0, y: 0 }) : joints.place(contact.to, side === "left" ? -1 : 1);
  const meet = { x: spot.x + way * (contact.x ?? 0), y: spot.y + (contact.y ?? 0) };
  if (contact.with === "finger") {
    // The palm stops one finger before the place, on the line from the shoulder.
    const shoulder = joints.shoulder(side === "left" ? -1 : 1);
    const far = Math.max(1, Math.hypot(meet.x - shoulder.x, meet.y - shoulder.y));
    const most = work.act.main.to ? far - fingerOf(design) : Math.min(far - fingerOf(design), joints.body.reach * 1.1);
    return { at: { x: shoulder.x + ((meet.x - shoulder.x) / far) * most, y: shoulder.y + ((meet.y - shoulder.y) / far) * most }, tilt: 0, aim: "free", busy: 1 };
  }
  const turn = aim === "free" ? 1 : aim;
  const tilt = (contact.tilt ?? 0) * turn;
  const { middle = { x: 0, y: 0 }, other = { x: 0, y: 0 } } = thing?.points ?? {};
  // The second hand holds the other side of a thing whose middle is at the place.
  const part = contact.with === "other" ? { x: middle.x - other.x, y: middle.y - other.y } : (contact.with && thing?.points[contact.with]) ?? { x: 0, y: 0 };
  const arm = turnPoint({ x: part.x * turn, y: part.y }, tilt);
  return { at: { x: meet.x - arm.x, y: meet.y - arm.y }, tilt, aim, busy: contact.with && contact.with !== "middle" ? 1 : contact.to === "at" ? 1 : 0.6 };
};

/** Seconds spent speeding up, and again slowing down. */
const START = 0.3;

/**
 * Feet are planted on the ground and stay there until their next step, so they never slide.
 * The last two steps bring them back to their resting place.
 */
const walkAt = (pose: Pose, time: number, walks: readonly Walk[], stance: number, step: number): Pose => {
  const walk = walks.findLast(({ at }) => time >= at);
  if (!walk) return pose;
  const t = time - walk.at;
  if (t >= walk.seconds) return { ...pose, x: pose.x + walk.to };
  const distance = Math.abs(walk.to - walk.from);
  const way = Math.sign(walk.to - walk.from);
  const top = distance / (walk.seconds - START);
  const left = walk.seconds - t;
  const gone = t < START ? (top * t * t) / (2 * START)
    : left < START ? distance - (top * left * left) / (2 * START)
    : top * (t - START / 2);
  const count = Math.max(2, Math.round(distance / step));
  const length = distance / count;
  const progress = Math.min(count - 0.0001, gone / length);
  const current = Math.floor(progress);
  const swing = progress - current;
  // Counted from the start of the walk, positive in its direction. 1 is the foot on the leading side.
  const plant = (side: number, steps: number) => {
    let place = side * stance;
    for (let index = 0; index < steps; index++) {
      const mover = (count - 1 - index) % 2 === 0 ? 1 : -1;
      if (mover !== side) continue;
      place = index >= count - 2 ? distance + side * stance : (index + 1.5) * length;
    }
    return place;
  };
  const foot = (side: number): Point => {
    const [a, b] = [plant(side, current), plant(side, current + 1)];
    const reach = swing * swing * (3 - 2 * swing);
    return { x: way * (a + (b - a) * reach - gone), y: a === b ? 0 : -Math.sin(Math.PI * swing) * 34 };
  };
  const amount = Math.min(1, t / START, left / START);
  const [leading, trailing] = [foot(1), foot(-1)];
  const stride = Math.max(-1, Math.min(1, (way * (leading.x - trailing.x)) / length / 1.1));
  const swingArm = (hand: Point, side: number, forward: number): Point =>
    mixPoint(hand, { x: side * 142 + way * forward * 26, y: -124 - (1 + side * way * forward) * 9 }, amount * (hand.y > -130 ? 1 : 0));
  return {
    ...pose, x: pose.x + walk.from + way * gone,
    footL: way > 0 ? trailing : leading, footR: way > 0 ? leading : trailing, heading: way * amount, sit: pose.sit * (1 - amount),
    // Lowest as the foot lands, highest as the legs pass each other.
    bodyY: pose.bodyY + (6 - bell(swing) * 18) * amount,
    lean: pose.lean + way * 4 * amount,
    facing: pose.facing + (way * 0.62 - pose.facing) * amount,
    turn: pose.turn + (way * 0.15 - pose.turn) * amount, lookX: pose.lookX + (way * 0.6 - pose.lookX) * amount,
    headTilt: pose.headTilt + Math.sin(progress * Math.PI) * 2 * amount,
    handL: swingArm(pose.handL, -1, way > 0 ? stride : -stride), handR: swingArm(pose.handR, 1, way > 0 ? -stride : stride),
  };
};

const BLINK = 3.1;

/** Moments around now, and how much each counts: a wide bell for where the arm is, and a narrow one for the shape of the hand, which changes quicker. */
const bellOf = (by: number, half: number) => (Math.abs(by) >= half ? 0 : 0.5 + 0.5 * Math.cos((by / half) * Math.PI));
const AROUND = (() => {
  const all = Array.from({ length: 13 }, (_, i) => ({ by: (i - 6) * 0.05, arm: bellOf((i - 6) * 0.05, 0.35), fingers: bellOf((i - 6) * 0.05, 0.2) }));
  const [arms, fingers] = [all.reduce((sum, { arm }) => sum + arm, 0), all.reduce((sum, one) => sum + one.fingers, 0)];
  return all.map((one) => ({ by: one.by, arm: one.arm / arms, fingers: one.fingers / fingers }));
})();

/**
 * The pose of a character at any moment: directed beats, walking, speech, and the small things that
 * keep it alive. Pure, so a prop can follow a hand and hair can trail behind by sampling the past.
 * @capability characters
 * @preview actions
 * @example const { handR } = performanceAt(time, { acting })
 */
export const performanceAt = (time: number, options: Performance = {}): Pose => {
  const { design = characters.juno } = options;
  const pose = poseAt(time, options);
  const arms = [-1, 1].map((): ArmFlow & { shapes: Partial<Record<HandShape, number>> } => ({ shift: { x: 0, y: 0 }, bend: { x: 0, y: 0 }, shapes: {} }));
  for (const { by, arm: share, fingers } of AROUND) {
    // What strikes is quick, and is not smoothed away.
    const near = behind(by === 0 ? pose : poseAt(time + by * (1 - 0.8 * pose.moving), options));
    const { joints, arms: placed } = limbsOf(near, design);
    placed.forEach((arm, i) => {
      const flow = arms[i];
      if (!flow) return;
      const shape = i === 0 ? near.shapeL : near.shapeR;
      flow.shift.x += arm.shift.x * share;
      flow.shift.y += arm.shift.y * share;
      const { control, end } = bendArm({ shoulder: arm.shoulder, hand: arm.hand, side: arm.side, exact: arm.exact, reach: joints.body.reach, yaw: joints.yaw, design, moving: near.moving });
      flow.bend.x += (control.x - (arm.shoulder.x + end.x) / 2) * share;
      flow.bend.y += (control.y - (arm.shoulder.y + end.y) / 2) * share;
      if (fingers > 0) flow.shapes[shape] = (flow.shapes[shape] ?? 0) + fingers;
    });
  }
  const [armL, armR] = arms;
  return { ...pose, ...(armL ? { armL } : {}), ...(armR ? { armR } : {}) };
};

/** The same without `armL` and `armR`: enough to know where something is, and much quicker. */
export const poseAt = (time: number, options: Performance = {}): Pose => {
  const { acting = [], speech = [], seed = "character", manner = PLAIN, stance = 62, step = 112, origin = { x: 0, scale: 1 }, design = characters.juno, things = {} } = options;
  const rest: Pose = { ...neutral, footL: { x: -stance, y: 0 }, footR: { x: stance, y: 0 } };
  let expression: Partial<Pose> = {};
  let gestured: GestureName | null = null;
  let look: Point | null = null;
  let facing: number | null = null;
  let sit = 0;
  const reaches: { left: Reach | null; right: Reach | null } = { left: null, right: null };
  const hands: { left?: HandShape; right?: HandShape } = {};
  let doing: { since: number; what: Doing } | null = null;
  const turnedAt = (t: number) => { const now = acting.findLast((beat) => beat.at <= t + 0.001 && beat.facing !== undefined)?.facing ?? 0; const by = typeof now === "string" ? FACINGS[now] : now; return Math.sign(by) || 1; };
  const facingAt = (t: number) => { const now = acting.findLast((beat) => beat.at <= t && (beat.facing !== undefined || beat.look !== undefined)); const face = acting.findLast((beat) => beat.at <= t && beat.facing !== undefined)?.facing; const eyes = now?.look; return typeof face === "string" ? FACINGS[face] : face ?? (eyes === undefined ? 0 : (typeof eyes === "string" ? LOOKS[eyes] : eyes).x * LOOK.body); };
  const moves = keysOf(acting, facingAt);
  const plays = playsOf(acting, facingAt);
  const carried = (t: number) => (moves.length === 0 ? 0 : travelled(moves, t, design, turnedAt)) + (plays.length === 0 ? 0 : carriedBy(plays, t, design));
  const walks = walksOf(acting, step, origin, carried);
  /** Hands are placed last, when it is known where the body ends up. */
  const holds: ((joints: Joints, pose: Pose, hand: Held, side: Side) => Held)[] = [];
  let glasses = 0;
  let pose = rest;
  /** Where the last beat leaves both hands and the body, to know how far the next one goes. */
  let left: { left: Point; right: Point; facing: number } = { left: rest.handL, right: rest.handR, facing: 0 };
  let blink = 1;
  const close = (at: number) => {
    blink = Math.min(blink, 1 - Math.max(0, 1 - Math.abs(time - at) / (time < at ? 0.07 : 0.12)));
  };

  const onStage = (point: Point, what: string): Point => ({
    x: (finite(point.x, `${what} x`) - origin.x) / origin.scale, y: (finite(point.y, `${what} y`) - (origin.y ?? 0)) / origin.scale,
  });

  acting.forEach((beat, index) => {
    const before = acting[index - 1];
    finite(beat.at, "acting `at`");
    if (before && beat.at < before.at) {
      throw new MotionStudioError(`acting must be in time order: ${beat.at}s follows ${before.at}s.`);
    }
    const duration = beat.duration === undefined ? null : finite(beat.duration, "acting `duration`");
    if (duration !== null && duration <= 0) throw new MotionStudioError(`acting \`duration\` must be above 0, got ${duration}.`);
    const ease = resolveEase(beat.ease ?? "natural");
    if (beat.action) pick<Action>(actions, beat.action, "action");
    if (beat.expression) expression = pick<Partial<Pose>>(expressions, beat.expression, "expression");
    if (beat.gesture) gestured = beat.gesture;
    if (beat.doing !== undefined) {
      doing = beat.doing ? { since: beat.at, what: beat.doing } : null;
      if (beat.doing) ruleOf(beat.doing, things);
      // Eyes go with the work, until told otherwise.
      if (beat.doing && !beat.look) look = null;
    }
    if (beat.look) {
      look = typeof beat.look === "string" ? pick<Point>(LOOKS, beat.look, "look") : beat.look;
    }
    if (beat.facing !== undefined) {
      facing = typeof beat.facing === "string" ? pick<number>(FACINGS, beat.facing, "facing") : finite(beat.facing, "acting `facing`");
      if (Math.abs(facing) > 2) throw new MotionStudioError(`acting \`facing\` must be from -2 to 2, got ${facing}.`);
      if (Math.abs(facing) > 1 && design.build !== "natural") throw new MotionStudioError(`"${design.id}" cannot be seen from behind: only characters of the natural build can.`);
      // Turns its back over the side it already faces.
      if (facing === 2 && before && pose.facing < 0) facing = -2;
    }
    if (beat.sit !== undefined) {
      if (beat.sit && design.build !== "natural") throw new MotionStudioError(`"${design.id}" cannot sit: only characters of the natural build can.`);
      sit = beat.sit ? 1 : 0;
    }
    for (const side of ["left", "right"] as const) {
      const reach = beat.reach?.[side];
      if (reach !== undefined) reaches[side] = reach;
      if (reach === null) Reflect.deleteProperty(hands, side);
      if (reach && "to" in reach && !BODY_PLACES.includes(reach.to)) {
        throw new MotionStudioError(`Unknown place on the body "${String(reach.to)}". Valid: ${BODY_PLACES.join(", ")}.`);
      }
      const shape = beat.hands?.[side];
      if (shape !== undefined) hands[side] = shape;
    }
    if (beat.glasses) glasses = pick<number>(GLASSES, beat.glasses, "glasses");
    if (time < beat.at && index > 0) return;
    // Right and left are those of the frame, so somebody seen from behind uses the other hand.
    const back = Math.abs(facing ?? 0) > 1;
    const gesture: Partial<Pose> = gestured === null ? {} : pick<Partial<Pose>>(gestures, back && gestured === "point-right" ? "point-left" : back && gestured === "point-left" ? "point-right" : gestured, "gesture");
    const bodyY = (expression.bodyY ?? 0) + (gesture.bodyY ?? 0);
    const work = doing ? workAt((time - doing.since) * manner.pace, doing.what, things, {
      facing: facing ?? look?.x ?? 0, x: walks.findLast(({ at }) => at <= beat.at)?.to ?? 0,
      eyes: -122 * design.proportions.legs - 330 * design.proportions.bodyHeight, onStage,
    }) : null;
    const body = facing ?? work?.facing ?? (look ? look.x * LOOK.body : 0);
    const seeing = look ?? work?.look ?? null;
    // A look names where the eyes end up on the stage, so a turned body does not change it.
    const seen: Partial<Pose> = seeing
      ? { turn: Math.abs(body) > 1 ? seeing.x * 1.5 : Math.max(-1.5, Math.min(1.5, (seeing.x * LOOK.head - body * BODY_TURN) / HEAD_TURN)), lookX: seeing.x * 0.8, nod: seeing.y * 0.6, lookY: seeing.y * 0.75 }
      : {};
    const target: Pose = { ...rest, ...expression, ...gesture, bodyY, glasses, sit, facing: body, ...seen, ...beat.pose };
    if (work) {
      const { act, way } = work;
      for (const [key, value] of Object.entries(act.pose ?? {}) as [keyof NonNullable<Act["pose"]>, number][]) {
        target[key] += value * (key === "nod" || key === "lookY" || key === "bodyY" ? 1 : way);
      }
      for (const [key, value] of Object.entries(act.face?.values ?? {}) as [keyof Pose, number][]) {
        const now = target[key];
        if (typeof now === "number") Object.assign(target, { [key]: now + (value - now) * (act.face?.amount ?? 0) });
      }
      target.flow = act.flow ?? 0;
    }
    for (const side of ["left", "right"] as const) {
      const part = work && (side === work.hand ? work.act.main : work.act.other);
      const shape = (part ? part.shape ?? work?.thing?.hand : undefined) ?? hands[side];
      if (shape) target[side === "left" ? "shapeL" : "shapeR"] = shape;
    }
    const stood = jointsOf(target, design);
    const walked = walks.findLast(({ at }) => at <= beat.at)?.to ?? 0;
    const ends = (side: Side): Point => {
      const reach = reaches[side];
      if (!reach) return side === "left" ? target.handL : target.handR;
      if ("to" in reach) return stood.place(reach.to, side === "left" ? -1 : 1);
      const { x, y } = onStage(reach, "reach");
      return { x: x - walked, y };
    };
    const arrives = { left: ends("left"), right: ends("right"), facing: body };
    const far = (side: Side) => Math.hypot(arrives[side].x - left[side].x, arrives[side].y - left[side].y);
    const turning = Math.abs(arrives.facing - left.facing);
    const takes = {
      left: Math.max(handSeconds(far("left")), turning > 0.2 ? turnSeconds(turning) : 0),
      right: Math.max(handSeconds(far("right")), turning > 0.2 ? turnSeconds(turning) : 0), facing: turnSeconds(turning),
    };
    left = arrives;
    const secondsOf = (key: keyof Pose) => duration ?? (key.startsWith("hand") || key.startsWith("shape") ? (key.endsWith("L") ? takes.left : takes.right) : key === "facing" || key === "sit" ? takes.facing : key === "lean" || key === "bodyX" || key === "bodyY" ? 0.65 : 0.5);
    const weigh = (key: keyof Pose) => {
      const t = ((time - beat.at - (LAG[key] ?? 0)) * manner.pace) / secondsOf(key);
      return t >= 1 || (index === 0 && beat.at <= 0) ? 1 : t <= 0 ? 0 : ease(t);
    };
    const reaching = { ...reaches };
    holds.push((joints, now, hand, side) => {
      const t = weigh(side === "left" ? "handL" : "handR");
      const fixed = (point: Point): Point => {
        const p = { x: point.x - now.x, y: point.y - now.y };
        if (now.spin === 0) return p;
        const by = turnPoint({ x: p.x - joints.hip.x, y: p.y - joints.hip.y }, -now.spin);
        return { x: joints.hip.x + by.x, y: joints.hip.y + by.y };
      };
      const part: Act["main"] | null | undefined = work && (side === work.hand ? work.act.main : work.act.other);
      const reach = reaching[side];
      let next: Omit<Held, "reach"> | null = null;
      if (work && part) {
        next = placeContact(part.from, work, joints, side, fixed, design);
        if (part.to) {
          const u = part.amount ?? 0;
          const to = placeContact(part.to, work, joints, side, fixed, design);
          next = { ...to, at: u <= 0 ? next.at : u >= 1 ? to.at : swingPoint(next.at, to.at, u), tilt: next.tilt + (to.tilt - next.tilt) * u };
        }
      } else if (reach) {
        const spot = "to" in reach ? joints.place(reach.to, side === "left" ? -1 : 1) : fixed(onStage(reach, "reach"));
        next = { at: "to" in reach ? { x: spot.x + (reach.x ?? 0), y: spot.y + (reach.y ?? 0) } : spot, tilt: 0, aim: "free", busy: 0 };
      }
      // Letting go keeps the last place, so the hand leaves from where it was.
      if (!next) return { ...hand, reach: hand.reach * (1 - t), tilt: hand.tilt * (1 - t), busy: hand.busy * (1 - t) };
      if (hand.reach === 0) return { ...next, reach: t };
      return {
        reach: hand.reach + (1 - hand.reach) * t, at: t >= 1 ? next.at : swingPoint(hand.at, next.at, t), tilt: hand.tilt + (next.tilt - hand.tilt) * t,
        aim: typeof hand.aim === "number" && typeof next.aim === "number" ? hand.aim + (next.aim - hand.aim) * t : t < 0.3 ? hand.aim : next.aim, busy: hand.busy + (next.busy - hand.busy) * t,
      };
    });
    if (index === 0 && beat.at <= 0) {
      pose = target;
      return;
    }
    pose = blendPose(pose, target, weigh);
    // People blink as their expression changes.
    if (beat.expression) close(beat.at + 0.08);
  });

  for (const beat of acting) {
    if (!beat.action) continue;
    const { seconds, play } = pick<Action>(actions, beat.action, "action");
    const t = (time - beat.at) / seconds;
    if (t > 0 && t < 1) pose = play(pose, t);
  }
  for (const [key, value] of Object.entries(manner.posture) as [keyof Manner["posture"], number][]) {
    pose = { ...pose, [key]: pose[key] + value };
  }
  pose = walkAt(pose, time, walks, stance, step);
  if (moves.length + plays.length > 0) pose = { ...pose, x: pose.x + carried(time) };
  if (moves.length > 0) pose = moveBody(pose, time, moves, design, origin);
  if (plays.length > 0) pose = motionBody({ ...pose, y: pose.y - risenBy(plays, time, design) }, time, plays, design);

  // Alive while holding still: breath, a slow shift of weight, glances and blinks.
  const rng = createRandom(seed);
  const phase = rng.range("phase", 0, 1);
  const breath = oscillate(time, { period: 2.9, phase });
  const glance = Math.floor(time / 1.7 + phase);
  const slot = Math.floor(time / BLINK);
  for (const nearby of [slot - 1, slot, slot + 1]) close((nearby + rng.range(`blink-${nearby}`, 0.1, 0.8)) * BLINK);
  pose = {
    ...pose,
    bodyX: pose.bodyX + oscillate(time, { period: 5.3, phase, amplitude: 3 }), bodyY: pose.bodyY + breath * 3,
    headTilt: pose.headTilt + oscillate(time, { period: 2.9, phase: phase - 0.06, amplitude: 0.8 }),
    handL: { x: pose.handL.x, y: pose.handL.y + breath * 3 }, handR: { x: pose.handR.x, y: pose.handR.y + breath * 3 },
    lookX: pose.lookX + rng.range(`x-${glance}`, -0.07, 0.07), lookY: pose.lookY + rng.range(`y-${glance}`, -0.05, 0.05),
  };

  const mouth = mouthAt(time, speech);
  if (mouth) {
    // Loudness around this moment moves the head and brows, so speech is not only in the lips.
    const energy = [-0.16, -0.08, 0, 0.08, 0.16].reduce((sum, shift) => sum + (mouthAt(time + shift, speech)?.open ?? 0), 0) / 5;
    const force = energy * manner.energy;
    pose = {
      ...pose, mouthWidth: mouth.mouthWidth * (0.8 + pose.mouthWidth / 190), mouthOpen: mouth.mouthOpen,
      teeth: mouth.teeth, tongue: mouth.tongue, smile: pose.smile * 0.6,
      nod: pose.nod - (energy - 0.4) * 0.3 * manner.energy, headTilt: pose.headTilt + oscillate(time, { period: 1.3, phase, amplitude: 3 * force }),
      browL: pose.browL + force * 8, browR: pose.browR + force * 8, bodyY: pose.bodyY - force * 5,
    };
  }
  // A point of the stage stays where it is while the body moves. A place on the body moves along.
  const joints = jointsOf(pose, design);
  const place = (side: Side) => holds.reduce((hand, next) => next(joints, pose, hand, side), FREE);
  const [l, r] = [place("left"), place("right")];
  pose = {
    ...pose, reachL: l.reach, targetL: l.at, tiltL: l.tilt, aimL: l.aim, busyL: l.busy,
    reachR: r.reach, targetR: r.at, tiltR: r.tilt, aimR: r.aim, busyR: r.busy,
  };
  if (moves.length > 0) pose = moveHands(pose, time, moves, design, origin);
  if (plays.length > 0) pose = motionHands(pose, time, plays, design);
  return { ...pose, lidL: Math.max(0, pose.lidL * blink), lidR: Math.max(0, pose.lidR * blink), mouthOpen: Math.max(0, pose.mouthOpen), cheek: Math.min(1, Math.max(0, pose.cheek)) };
};
