import { finite, MotionStudioError } from "../core/errors";
import { boneOf, handSize, jointsOf, turnPoint } from "./anchors";
import type { CharacterDesign } from "./design";
import { placeHand } from "./paint";
import { type ArmFlow, type Elbow, type Knee, type HandShape, mixPoint, type Point, type Pose } from "./pose";

/** How arms and legs bend. The drawing and the sculpted body both follow this, so a hand is at the same place in either. */

const within = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Two equal bones. Returns the middle joint. `flip` is which way it bends, from -1 to 1. */
const joint = (a: Point, b: Point, bone: number, flip: number): Point => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const distance = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.sqrt(Math.max(0, bone * bone - (distance / 2) ** 2)) * flip;
  return { x: (a.x + b.x) / 2 + (dy / distance) * bend, y: (a.y + b.y) / 2 - (dx / distance) * bend };
};

export interface ArmBend {
  /** The classic arm is a soft curve from the shoulder over `control` to the wrist, `end`. In the natural build `control` is the elbow itself. */
  control: Point;
  end: Point;
  /** 0 seen from the front, 1 turned to one side. */
  aside: number;
  /** The arm on the side of the viewer once the body is turned. */
  near: boolean;
}

/** How far an arm stretches, as a share of its length: as asked up to 0.86, then ever less, and never quite straight. */
const stretched = (far: number) => (far <= 0.86 ? far : 0.86 + 0.13 * (1 - Math.exp(-(far - 0.86) / 0.13)));

interface ArmAsked { shoulder: Point; hand: Point; side: number; reach: number; yaw: number; design: CharacterDesign; /** How much a `move` leads the arm: then the elbow folds one way only, whatever the hand does. */ moving?: number }
/** An arm in motion: its elbow from the middle between shoulder and hand, or, `led` by a `motion`, from the shoulder. */
export type Bend = Point & { led?: Elbow };
/** Turned to one side, 0 to 1. */
const asideOf = (yaw: number) => within((Math.abs(yaw) - 0.2) / 0.3);
/** Which way the elbow of a still arm bends, from -1 to 1. */
const elbowOf = (asked: ArmAsked): number => {
  const { moving = 0, yaw } = asked;
  // A forearm folds forwards. That is one sense of turning, whether the arm hangs, strikes or is above the head. Only what is lifted over the head is lifted beside the face.
  return mix(stillElbow(asked), -Math.sign(yaw), moving * asideOf(yaw) * (1 - liftedOut(asked)));
};
/** 1 for the near hand lifted in a three-quarter view. That elbow points out to its own side and a little to the viewer: forwards it would fold across the face. From the side, forwards is right. */
const liftedOut = ({ shoulder, hand, side, yaw }: Pick<ArmAsked, "shoulder" | "hand" | "side" | "yaw">): number =>
  Math.sign(yaw) === side ? 0 : within((shoulder.y - hand.y - 10) / 60) * within((1.2 - Math.abs(yaw)) / 0.35) * asideOf(yaw);
const NATURAL = { build: "natural" } as const;
const stillElbow = ({ shoulder, hand, side, reach, yaw, design }: Omit<ArmAsked, "design"> & { design: Pick<CharacterDesign, "build"> }): number => {
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  // Elbows point outwards. Passing shoulder height the arm goes through straight, so it never snaps.
  // A hand raised in front of the body keeps its elbow down, lower, so the forearm does not cross the face.
  // Above the head it points out with its full length, for the same reason.
  const inside = within((side * (shoulder.x - hand.x) - 10) / 40) * within((150 + dy) / 50);
  const raised = within((dy + 10) / 50, -1);
  // A natural arm folded to the chin hangs its elbow down, and does not shrink into the shoulder.
  const folded = design.build === "natural" ? within((Math.abs(dx) - 4) / 16) * within((0.5 - Math.hypot(dx, dy) / reach) / 0.12) * within((34 - dy) / 20) : 0;
  const straightOn = side * (raised < 0 ? raised * (1 - 0.6 * inside) : raised);
  // Turned to one side, both elbows point backwards and down.
  const aside = asideOf(yaw);
  // A raised hand behind the shoulder would turn that elbow up, so there it bends the other way.
  const outwards = liftedOut({ shoulder, hand, side, yaw });
  // The far elbow points out too, which is forwards. Only a low hand turns it round: above the head it would come back over the face.
  const back = Math.sign(yaw) !== side ? 1 : 1 - within((-dy - Math.abs(dx) * 0.6 - 10) / 50);
  const behind = within((outwards * (60 + 0.3 * Math.max(0, -dy)) - Math.sign(yaw) * dx - 10) / 50) * within((90 - dy) / 60) * back;
  // The far hand laid on the own chest or belly has its elbow in front, where it is seen. Backwards it would lie across the body.
  const onBody = design.build === "natural" && Math.sign(yaw) === side ? within((50 - Math.sign(yaw) * dx) / 40) * within((0.92 - Math.hypot(dx, dy) / reach) / 0.08) * within((dy - 10) / 30) : 0;
  // A natural arm that hangs is almost straight.
  const rest = design.build === "natural" ? within((dy / reach - 0.8) / 0.12) : 0;
  return mix((straightOn * (1 - aside) - Math.sign(yaw) * aside * (1 - 2 * Math.max(behind, onBody))) * (1 - 0.6 * rest), -Math.sign(dx), folded);
};

/** `exact` is 1 when the middle of the hand, and not the wrist, has to be exactly at `hand`. `yaw` is in radians. `bend` is for an arm in motion. */
export const bendArm = ({ exact, bend, ...asked }: ArmAsked & { exact: number; bend?: Bend }): ArmBend => {
  const { shoulder, hand, side, reach, yaw, design } = asked;
  const palmSize = handSize(design);
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  const far = Math.max(1, Math.hypot(dx, dy));
  // A gesture slows down before the arm is straight, or the elbow would snap at the end. What has to be touched is still touched.
  const shorten = mix((reach * stretched(far / reach)) / far, Math.min(1, reach / far), Math.min(1, exact));
  const aside = asideOf(yaw);
  const flip = elbowOf(asked);
  const elbow = (to: Point): Point => (bend?.led ? mixPoint(ownElbow(to), { x: shoulder.x + bend.led.x, y: shoulder.y + bend.led.y }, bend.led.share) : ownElbow(to));
  const ownElbow = (to: Point): Point => {
    if (bend) return { x: (shoulder.x + to.x) / 2 + bend.x, y: (shoulder.y + to.y) / 2 + bend.y };
    const middle = joint(shoulder, to, reach / 2, flip);
    if (design.build === "natural") {
      // On its way from one side to the other an elbow hangs down. Without that the arm would fold up to nothing next to the shoulder.
      const across = Math.hypot(to.x - shoulder.x, to.y - shoulder.y) / 2;
      const hangs = Math.sqrt(Math.max(0, 1 - flip * flip)) * within((0.75 - (across * 2) / reach) / 0.25);
      return { x: middle.x, y: middle.y + hangs * 0.92 * Math.sqrt(Math.max(0, (reach / 2) ** 2 - across ** 2)) };
    }
    return { x: middle.x * 1.6 - (shoulder.x + to.x) * 0.3, y: middle.y * 1.6 - (shoulder.y + to.y) * 0.3 };
  };
  let end = { x: shoulder.x + dx * shorten, y: shoulder.y + dy * shorten };
  // The wrist stops short, so that the middle of the palm is exactly at the place. How short depends on the forearm.
  for (let i = 0; exact > 0 && i < 8; i++) {
    const from = elbow(end);
    const long = Math.max(1, Math.hypot(end.x - from.x, end.y - from.y));
    const palm = exact * 34 * palmSize;
    const wrist = { x: hand.x - ((end.x - from.x) / long) * palm, y: hand.y - ((end.y - from.y) / long) * palm };
    const far = Math.max(1, Math.hypot(wrist.x - shoulder.x, wrist.y - shoulder.y));
    end = mixPoint(shoulder, wrist, Math.min(1, reach / far));
  }
  return { control: elbow(end), end, aside, near: Math.sign(yaw) !== side };
};

/** What the rules for arms are written in: a whole arm of this length. */
const ARM = 200;
const turnOf = (way: number) => within(way, -1) * 1.335;
/** From `from` towards `to`, but no further than `long`. */
const within2 = (from: Point, to: Point, long: number): Point => mixPoint(from, to, Math.min(1, long / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y))));
/** Where two bones of any length meet. `flip` as in `joint`. */
const meeting = (a: Point, b: Point, one: number, two: number, flip: number): Point => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const far = Math.max(1, Math.hypot(dx, dy));
  const along = Math.min(one, Math.max(-one, (one * one - two * two + far * far) / (2 * far)));
  const out = Math.sqrt(Math.max(0, one * one - along * along)) * flip;
  return { x: a.x + (dx * along + dy * out) / far, y: a.y + (dy * along - dx * out) / far };
};

/** A limb of a figure with a drawing of its own. Points are in the units of that drawing, with y down. */
export interface LimbAsked {
  /** The shoulder or the hip, and the place the hand or the foot should go to. */
  from: Point; to: Point;
  /** Length of the upper arm or the thigh, and of the forearm or the shin. */
  upper: number; lower: number;
  /** -1 is the limb on the left of the body seen from the front, 1 the one on the right. */
  side: -1 | 1;
  /** How far the body is turned in the drawing: 0 to us, 0.5 three-quarters to the right, 1 from the side, negative to the left. */
  way?: number;
}
/** `joint` is the elbow or the knee, `end` the wrist or the ankle: as far as the limb reaches. */
export interface LimbBent { joint: Point; end: Point }

/**
 * The elbow of a figure with a drawing of its own, where a person has it: out beside a raised head, never across the face, backwards and down from a hand at work.
 * It moves smoothly with the hand. Use it for every arm you draw yourself, and never choose the side of an elbow by hand.
 * @capability characters
 * @example const { joint, end } = bendOwnArm({ from: shoulder, to: hand, upper: 190, lower: 170, side: -1, way: 0.5 })
 */
export const bendOwnArm = ({ from, to, upper, lower, side, way = 0 }: LimbAsked): LimbBent => {
  const long = finite(upper, "bendOwnArm upper") + finite(lower, "bendOwnArm lower");
  if (upper <= 0 || lower <= 0) throw new MotionStudioError("bendOwnArm needs bones longer than 0.");
  const end = within2(from, to, long * 0.995);
  const unit = ARM / long;
  const [dx, dy] = [(end.x - from.x) * unit, (end.y - from.y) * unit];
  const flip = stillElbow({ shoulder: { x: 0, y: 0 }, hand: { x: dx, y: dy }, side, reach: ARM, yaw: turnOf(finite(way, "bendOwnArm way")), design: NATURAL });
  const bent = meeting(from, end, upper, lower, flip);
  const middle = meeting(from, end, upper, lower, 0);
  const full = meeting(from, end, upper, lower, 1);
  const hangs = Math.sqrt(Math.max(0, 1 - flip * flip)) * within((0.75 - Math.hypot(dx, dy) / ARM) / 0.25);
  return { joint: { x: bent.x, y: bent.y + hangs * 0.92 * Math.hypot(full.x - middle.x, full.y - middle.y) }, end };
};

/**
 * The knee of a figure with a drawing of its own: always forwards, the way the body is turned, and a little outwards seen from the front.
 * @capability characters
 * @example const { joint, end } = bendOwnLeg({ from: hip, to: ankle, upper: 186, lower: 190, side: 1, way: 1 })
 */
export const bendOwnLeg = ({ from, to, upper, lower, side, way = 0 }: LimbAsked): LimbBent => {
  if (finite(upper, "bendOwnLeg upper") <= 0 || finite(lower, "bendOwnLeg lower") <= 0) throw new MotionStudioError("bendOwnLeg needs bones longer than 0.");
  const end = within2(from, to, (upper + lower) * 0.995);
  const turned = within(finite(way, "bendOwnLeg way") / 0.5, -1);
  return { joint: meeting(from, end, upper, lower, side * 0.22 * (1 - Math.abs(turned)) + turned), end };
};

/**
 * What lies on top where an arm meets something worn round the neck: a scarf, a neckerchief, a collar, a shawl, a beard. The cloth lies on the shoulder, so it covers
 * an arm that hangs. An arm that is raised comes forwards, away from the body, and lies over the cloth. The answer is the share of the upper arm from which on
 * the arm is in front: 1 is the elbow, 0 the shoulder. Draw the arm, then the cloth, then the arm once more from there. It changes smoothly, so nothing jumps.
 * For the arm on the near side, or both from the front. The far arm of a turned body stays behind it, and from behind the cloth is over both.
 * @capability characters
 * @example const from = armOverCloth({ shoulder, elbow })
 */
export const armOverCloth = ({ shoulder, elbow }: { shoulder: Point; elbow: Point }): number => {
  const [dx, dy] = [finite(elbow.x, "armOverCloth elbow.x") - finite(shoulder.x, "armOverCloth shoulder.x"), finite(elbow.y, "armOverCloth elbow.y") - finite(shoulder.y, "armOverCloth shoulder.y")];
  const raised = Math.hypot(dx, dy) < 1e-6 ? 0 : (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI;
  return 1 - within((raised - 25) / 35);
};

/** Size of a foot in the natural build. */
export const FOOT = 0.78;
/** How far toes and heel are from the ankle, along the ground. */
const [TOES, HEEL] = [60 * FOOT, 26 * FOOT];

/** The leg is a soft curve from the hip over the knee to the ankle. */
export const bendLeg = ({ hip, foot, side, heading, bodyFacing, sit = 0, yaw = 0, moving = 0, led, design }: { led?: Knee | undefined;
  hip: Point; foot: Point; side: number; heading: number; bodyFacing: number; sit?: number; yaw?: number; /** How much a `move` leads the leg. */ moving?: number; design: CharacterDesign;
}) => {
  const bone = boneOf(design);
  let ankle = { x: foot.x, y: foot.y - 44 };
  let pitch = 0;
  if (design.build === "natural" && heading !== 0) {
    // A leg does not get longer in a wide step: the heel behind comes up, and the toes in front.
    const way = Math.sign(heading);
    const behind = way * (hip.x - foot.x) > 0;
    const short = Math.hypot(hip.x - ankle.x, hip.y - ankle.y) - bone * 2;
    pitch = way * (behind ? 42 : -24) * within(short / (behind ? 36 : 18)) * Math.abs(heading);
    const pivot = { x: foot.x + way * (behind ? TOES : -HEEL), y: foot.y };
    const by = turnPoint({ x: ankle.x - pivot.x, y: ankle.y - pivot.y }, pitch);
    ankle = { x: pivot.x + by.x, y: pivot.y + by.y };
  }
  // Knees point outwards when standing. A natural one bends forwards in a walk, the soft classic leg trails.
  const usual = design.build === "natural"
    ? side * 0.22 * (1 - Math.abs(heading)) + heading * 0.9
    : side * 0.8 * (1 - Math.abs(heading)) - heading * 0.9;
  // In a move every knee folds forwards with its full length.
  const bend = mix(usual, side * 0.85 * (1 - Math.abs(heading)) + heading, moving);
  const own = joint(hip, ankle, bone, bend);
  const knee = led ? mixPoint(own, { x: hip.x + led.x, y: hip.y + led.y }, led.share) : own;
  // Off the ground a foot goes along with its shin, toes a little down.
  const lifted = moving * within((-foot.y - 6) / 40) * (1 - (led ? led.stands * led.share : 0));
  if (lifted > 0) pitch = mix(pitch, (Math.atan2(knee.x - ankle.x, ankle.y - knee.y) * 180) / Math.PI + heading * 22, lifted);
  return {
    ankle,
    /** Degrees that the foot is tipped, on its toes or its heel. */
    pitch,
    // Sitting, the thighs lie flat: short from the front, long from the side.
    knee: mixPoint(knee, { x: hip.x + side * 32 * Math.cos(yaw) + bone * Math.sin(yaw), y: hip.y + 10 + bone * 0.24 * Math.cos(yaw) }, sit),
    /** Where the toes point: 0 to the viewer, 1 to the right. */
    forward: mix(within(heading + bodyFacing * 1.3, -1), led?.toes ?? 0, led?.share ?? 0),
  };
};

/** Turned so far that one shoulder is in front of the other. In radians. */
export const fromSide = (yaw: number) => Math.abs(yaw) > 1;

/**
 * Whether the far arm of a turned body is on this side of it: with the hand in front of the own chest or belly, on the lap, or holding something in front of the thigh.
 * Stretched out it comes from behind the body, whole. Drawn behind it otherwise, only a hand without an arm would come out.
 * Seen from the side the chest hides that arm, or both would seem to grow from the same shoulder. Only what is shown on purpose is in front there: a thing, or a hand on the chest.
 */
export const farArmInFront = (hand: Point, { neck, hip, body, yaw }: ReturnType<typeof jointsOf>, sit: number, holds: boolean, moving = 0) =>
  sit > 0.5 || (!(fromSide(yaw) && moving > 0.5) && !((fromSide(yaw) || moving > 0.5) && !holds && hand.y > hip.y - 60) && hand.y > neck.y - 10 && hand.y < hip.y + (holds ? 170 : 40) && Math.abs(hand.x - (neck.x + hip.x) / 2) < body.shoulderX * (holds ? 1.7 : 1.15));

const across = ({ x, y }: Point): Point => ({ x: -x, y });
const turnedBack = ({ facing }: Pose) => Math.sign(facing) * (2 - Math.abs(facing));
/**
 * From behind, left and right change places. Two hands that were sent to a place on the left and one on the right of the frame would cross behind the back, which no
 * arm can do. Then each takes the place on its own side, together with what it holds.
 */
export const uncrossed = (pose: Pose): boolean => Math.abs(pose.facing) > 1 && pose.reachL > 0 && pose.reachR > 0 && pose.targetR.x - pose.targetL.x > 20;
/**
 * Somebody seen from behind. From there a body has the same outline as from the front, mirrored: so the pose is mirrored, and goes through the same joints.
 * `armL` and `armR` are worked out from this pose, and belong to the arm that is drawn on that side.
 */
export const behind = (pose: Pose): Pose => (Math.abs(pose.facing) <= 1 ? pose : uncrossed(pose) ? { ...pose, facing: turnedBack(pose) } : {
  ...pose, facing: turnedBack(pose),
  handL: across(pose.handR), handR: across(pose.handL), shapeL: pose.shapeR, shapeR: pose.shapeL, reachL: pose.reachR, reachR: pose.reachL,
  targetL: pose.targetR, targetR: pose.targetL, tiltL: pose.tiltR, tiltR: pose.tiltL, aimL: pose.aimR, aimR: pose.aimL, busyL: pose.busyR, busyR: pose.busyL,
  footL: across(pose.footR), footR: across(pose.footL),
});

/**
 * Whether a raised arm goes up beside the head or behind it, and not to the face. Then the head hides what it covers of that arm. Drawn in front, a piece of sleeve would
 * lie on the cheek. The near arm of a turned body is always in front. The far hand at its own ear is on the side that nobody sees.
 */
export const besideHead = ({ shoulder, hand, side }: { shoulder: Point; hand: Point; side: -1 | 1 }, { neck, skull, body, yaw, place }: ReturnType<typeof jointsOf>, { proportions }: CharacterDesign): boolean => {
  if (Math.abs(yaw) > 0.35 && Math.sign(yaw) !== side) return false;
  const end = within2(shoulder, hand, body.reach + 34);
  if (end.y > neck.y - 10) return false;
  const away = (to: "ear" | "mouth" | "chin" | "forehead") => { const { x, y } = place(to, side); return Math.hypot(end.x - x, end.y - y); };
  const { head, headWidth, headHeight } = proportions;
  const toFace = Math.min(away("mouth"), away("chin"), away("forehead"));
  if (Math.abs(yaw) > 0.35 && away("ear") < toFace) return true;
  // From the side the face is at the edge of the head.
  if (toFace < 62 * head) return false;
  return Math.hypot((end.x - skull.x) / (139 * headWidth * head), (end.y - skull.y) / (135 * headHeight * head)) > 0.82;
};

/** Everything that hangs on the body of a posed character, left before right. */
export const limbsOf = (pose: Pose, design: CharacterDesign) => {
  const joints = jointsOf(pose, design);
  const { body, hip, yaw, shoulder, down } = joints;
  const [ahead, across] = [Math.sin(yaw), Math.cos(yaw)];
  const natural = design.build === "natural";
  /** From the middle of the head, a hand this far out is beside the face. */
  const faceClear = 139 * (natural ? 0.76 : 1) * design.proportions.headWidth * design.proportions.head + 30;
  /** Turned to a side, a raised hand would come round into the own face. It stays beside the head, on its own side. */
  const besideFace = ({ x, y }: Point, side: number): number => {
    const { neck } = joints;
    const high = within((neck.y - y) / 12);
    const missing = Math.max(0, faceClear - side * (x - neck.x));
    return x + side * missing * high;
  };
  /**
   * Turned to a side, a gesture of the near arm goes there too, across the chest and beside the chin. Left out at its own side it would
   * stick out behind the head, or cross the face on the way. Pointing straight to a side is meant, and stays.
   */
  const inFront = (drawn: Point, hand: Point, resting: number, sideways: boolean): Point => {
    const near = Math.sign(hand.x) !== Math.sign(yaw) && yaw !== 0;
    if (!near) return !natural ? drawn : { x: besideFace(drawn, Math.sign(hand.x)), y: drawn.y };
    // A classic head is wide, and hides less of a gesture beside it until it is seen from the side.
    const turned = within((Math.abs(yaw) - (natural ? 0.2 : 0.8)) / 0.3);
    if (turned === 0 && !natural) return drawn;
    if (sideways) return mixPoint(drawn, { x: joints.shoulder(Math.sign(hand.x)).x + Math.sign(hand.x) * body.reach, y: drawn.y }, turned);
    const raised = within((-hand.y + body.hip + 10) / 130);
    const amount = turned * within((Math.abs(hand.x) - 80) / 60) * raised ** 2 * (1 - resting);
    const { neck } = joints;
    const front = { x: neck.x + Math.sign(yaw) * faceClear, y: Math.max(drawn.y, neck.y + 6) };
    return mixPoint(natural ? { x: besideFace(drawn, Math.sign(hand.x)), y: drawn.y } : drawn, front, amount);
  };
  /** 1 where a hand is put on the own hip. */
  const onHip = ({ x, y }: Point) => within(1 - Math.hypot(Math.abs(x) - 118, y + 165) / 60);
  /** Where an open hand lies on the own heart. */
  const atHeart = ({ x, y }: Point) => Math.abs(x) < 70 && y < -170 && y > -285;
  /** 1 where a hand is put to the own chin, to think. A natural one is as large as the chin, so it goes right under it and leaves the mouth free. */
  const atChin = ({ x, y }: Point) => (natural ? within(1.4 - Math.hypot(Math.abs(x) - 78, y + 338) / 50) : 0);
  /** A hand seen straight on, brought round with the body. Raised hands are further in front of it. */
  const turnHand = (hand: Point, resting = 0, sideways = false, heart = false): Point => {
    let { x, y } = hand;
    const raised = within((-y + body.hip + 10) / 130);
    const turned = Math.min(1, Math.abs(ahead) * 1.8);
    // Natural arms hang down beside the body, not away from it.
    if (natural) {
      const hangs = (1 - raised) ** 2;
      [x, y] = [x + (Math.sign(x) * (body.shoulderX + 23) - x) * hangs, y + (body.shoulder + body.reach * 0.985 - y) * hangs];
    }
    // Arms that hang stay close to the shoulders, and almost straight.
    // A natural hand on the hip stays there.
    const forward = natural ? raised ** 2 * (1 - resting) : raised;
    // The far hand on a hip is behind the body.
    const hidden = Math.sign(hand.x) === Math.sign(yaw) ? resting * Math.min(1, Math.abs(ahead) * 2.4) * 0.62 : 0;
    const drawn = { x: x * across * (1 - 0.34 * turned * (1 - raised)) * (1 - hidden) + (12 + 124 * forward * (heart ? 0.12 : 1)) * ahead * design.proportions.arms, y: y + 20 * turned * (1 - raised) + down };
    const place = inFront(drawn, hand, resting, sideways);
    if (pose.sit === 0) return place;
    // Hands that hang lie on the lap.
    const lap = { x: hip.x + Math.sign(hand.x) * 66 * across + boneOf(design) * 0.62 * ahead, y: hip.y - 26 + 14 * across };
    return mixPoint(place, lap, pose.sit * (1 - raised) ** 2);
  };
  const underChin = (side: number): Point => { const { x, y } = joints.place("chin", side); const turned = Math.min(1, Math.abs(ahead) * 2); return { x: x + 14 * (side * (1 - turned) - Math.sign(yaw) * turned), y: y + 24 }; };
  /**
   * A place above the head that the arm is too short for. The hand would stop in the own face, so it goes up beside the head instead: round the shoulder, as
   * far away as before, and so still reported as too short.
   */
  const pastFace = (side: -1 | 1, target: Point): Point => {
    const { skull } = joints;
    const from = shoulder(side);
    const [dx, dy] = [target.x - from.x, target.y - from.y];
    const far = Math.hypot(dx, dy);
    const long = body.reach + 34 * handSize(design);
    const wide = 139 * (natural ? 0.76 : 1) * design.proportions.headWidth * design.proportions.head + 24 * handSize(design);
    // A hand that is sent to the forehead comes as close as it can, and stays in front.
    const brow = joints.place("forehead", side);
    const above = within((Math.hypot(target.x - brow.x, target.y - brow.y) / design.proportions.head - 40) / 25);
    const short = within((far - long) / 20) * within((skull.y - target.y) / 30) * above;
    if (short === 0) return target;
    const own = from.x < skull.x ? -1 : 1;
    const clear = (angle: number) => Math.abs(from.x + own * Math.sin(angle) * long - skull.x) >= wide;
    const asked = Math.atan2(own * dx, -dy);
    let angle = asked;
    while (angle < 1.2 && !clear(angle)) angle += 0.02;
    const to = mix(asked, angle, short);
    return { x: from.x + own * Math.sin(to) * far, y: from.y - Math.cos(to) * far };
  };
  const arm = (side: -1 | 1, hand: Point, reach: number, asked: Point, shape: HandShape, flow?: ArmFlow, led?: Elbow) => {
    const target = led || pose.moving > 0 ? asked : pastFace(side, asked);
    const placed = mixPoint(turnHand(placeHand(hand, design, body), natural ? onHip(hand) : 0, shape === "point" && Math.abs(hand.x) > 260, natural && shape === "open" && atHeart(hand)), underChin(side), atChin(hand));
    const free = flow ? { x: hand.x + flow.shift.x, y: hand.y + flow.shift.y } : placed;
    return {
    side, shoulder: shoulder(side), hand: mixPoint(free, target, reach), exact: Math.max(reach, atChin(hand)),
    /** How far the turned body moves the gesture. */
    shift: { x: placed.x - hand.x, y: placed.y - hand.y },
    ...(flow ? { bend: led ? { ...flow.bend, led } : flow.bend, shapes: flow.shapes } : {}),
    /** The hand lies on the own hip or chest. */
    lies: reach < 0.5 && (onHip(hand) > 0.5 || atHeart(hand)),
    /** The far arm hangs behind the body. */
    tucked: reach < 0.2 && Math.abs(yaw) > 0.4 && Math.sign(yaw) === side && hand.y > -200,
    };
  };
  // Hips turn with the walk, which brings the legs together.
  const hips = body.hipX * Math.min(1 - (0.6 - 0.42 * pose.moving) * Math.abs(pose.heading), 0.35 + 0.65 * across);
  const walking = Math.abs(pose.heading);
  const leg = (side: -1 | 1, foot: Point, led?: Knee) => ({ led,
    side, heading: pose.heading, bodyFacing: pose.facing * (1 - walking), sit: pose.sit, yaw, moving: pose.moving,
    foot: { x: pose.sit * (boneOf(design) * ahead + side * 22 * across) + foot.x * (walking + (1 - walking) * (0.3 + 0.7 * across)), y: foot.y }, hip: { x: hip.x + side * hips, y: hip.y - 8 },
  });
  return {
    joints,
    arms: [arm(-1, pose.handL, pose.reachL, pose.targetL, pose.shapeL, pose.armL, pose.elbowL), arm(1, pose.handR, pose.reachR, pose.targetR, pose.shapeR, pose.armR, pose.elbowR)] as const,
    legs: [leg(-1, pose.footL, pose.kneeL), leg(1, pose.footR, pose.kneeR)] as const,
  };
};
