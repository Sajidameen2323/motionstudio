import { boneOf, handSize, jointsOf, turnPoint } from "./anchors";
import type { CharacterDesign } from "./design";
import { placeHand } from "./paint";
import { mixPoint, type Point, type Pose } from "./pose";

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

/** `exact` is 1 when the middle of the hand, and not the wrist, has to be exactly at `hand`. `yaw` is in radians. */
export const bendArm = ({ shoulder, hand, side, reach, yaw, exact, design }: {
  shoulder: Point; hand: Point; side: number; reach: number; yaw: number; exact: number; design: CharacterDesign;
}): ArmBend => {
  const palmSize = handSize(design);
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  const shorten = Math.min(1, reach / Math.max(1, Math.hypot(dx, dy)));
  // Elbows point outwards. Passing shoulder height the arm goes through straight, so it never snaps.
  // A hand raised in front of the body keeps its elbow down, lower, so the forearm does not cross the face.
  const inside = within((side * (shoulder.x - hand.x) - 10) / 40);
  const raised = within((dy + 10) / 50, -1);
  // A natural arm folded to the chin hangs its elbow down, and does not shrink into the shoulder.
  const folded = design.build === "natural" ? within((Math.abs(dx) - 4) / 16) * within((0.5 - Math.hypot(dx, dy) / reach) / 0.12) * within((34 - dy) / 20) : 0;
  const straightOn = side * (raised < 0 ? raised * (1 - 0.6 * inside) : raised);
  // Turned to one side, both elbows point backwards and down.
  const aside = within((Math.abs(yaw) - 0.2) / 0.3);
  // A raised hand behind the shoulder would turn that elbow up, so there it bends the other way.
  const behind = within((-Math.sign(yaw) * dx - 10) / 50) * within((90 - dy) / 60);
  // A natural arm that hangs is almost straight.
  const rest = design.build === "natural" ? within((dy / reach - 0.8) / 0.12) : 0;
  const flip = mix((straightOn * (1 - aside) - Math.sign(yaw) * aside * (1 - 2 * behind)) * (1 - 0.6 * rest), -Math.sign(dx), folded);
  const elbow = (to: Point): Point => {
    const middle = joint(shoulder, to, reach / 2, flip);
    if (design.build === "natural") return middle;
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

/** Size of a foot in the natural build. */
export const FOOT = 0.78;
/** How far toes and heel are from the ankle, along the ground. */
const [TOES, HEEL] = [60 * FOOT, 26 * FOOT];

/** The leg is a soft curve from the hip over the knee to the ankle. */
export const bendLeg = ({ hip, foot, side, heading, bodyFacing, sit = 0, yaw = 0, design }: {
  hip: Point; foot: Point; side: number; heading: number; bodyFacing: number; sit?: number; yaw?: number; design: CharacterDesign;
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
  const bend = design.build === "natural"
    ? side * 0.22 * (1 - Math.abs(heading)) + heading * 0.9
    : side * 0.8 * (1 - Math.abs(heading)) - heading * 0.9;
  return {
    ankle,
    /** Degrees that the foot is tipped, on its toes or its heel. */
    pitch,
    // Sitting, the thighs lie flat: short from the front, long from the side.
    knee: mixPoint(joint(hip, ankle, bone, bend), { x: hip.x + side * 32 * Math.cos(yaw) + bone * Math.sin(yaw), y: hip.y + 10 + bone * 0.24 * Math.cos(yaw) }, sit),
    /** Where the toes point: 0 to the viewer, 1 to the right. */
    forward: within(heading + bodyFacing * 1.3, -1),
  };
};

/** Everything that hangs on the body of a posed character, left before right. */
export const limbsOf = (pose: Pose, design: CharacterDesign) => {
  const joints = jointsOf(pose, design);
  const { body, hip, yaw, shoulder, down } = joints;
  const [ahead, across] = [Math.sin(yaw), Math.cos(yaw)];
  const natural = design.build === "natural";
  /** Turned to a side, a raised hand would come round into the own face. It stays beside the head, on its own side. */
  const besideFace = ({ x, y }: Point, side: number): number => {
    const { neck } = joints;
    const clear = 139 * 0.76 * design.proportions.headWidth * design.proportions.head + 30;
    const high = within((neck.y - y) / 12);
    const missing = Math.max(0, clear - side * (x - neck.x));
    return x + side * missing * high;
  };
  /** 1 where a hand is put on the own hip. */
  const onHip = ({ x, y }: Point) => within(1 - Math.hypot(Math.abs(x) - 118, y + 165) / 60);
  /** 1 where a hand is put to the own chin, to think. A natural one is as large as the chin, so it goes right under it and leaves the mouth free. */
  const atChin = ({ x, y }: Point) => (natural ? within(1.4 - Math.hypot(Math.abs(x) - 78, y + 338) / 50) : 0);
  /** A hand seen straight on, brought round with the body. Raised hands are further in front of it. */
  const turnHand = (hand: Point, resting = 0): Point => {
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
    const drawn = { x: x * across * (1 - 0.34 * turned * (1 - raised)) * (1 - hidden) + (12 + 124 * forward) * ahead * design.proportions.arms, y: y + 20 * turned * (1 - raised) + down };
    const place = natural ? { ...drawn, x: besideFace(drawn, Math.sign(hand.x)) } : drawn;
    if (pose.sit === 0) return place;
    // Hands that hang lie on the lap.
    const lap = { x: hip.x + Math.sign(hand.x) * 66 * across + boneOf(design) * 0.62 * ahead, y: hip.y - 26 + 14 * across };
    return mixPoint(place, lap, pose.sit * (1 - raised) ** 2);
  };
  const underChin = (side: number): Point => { const { x, y } = joints.place("chin", side); return { x: x + side * 14, y: y + 24 }; };
  const arm = (side: -1 | 1, hand: Point, reach: number, target: Point) => ({
    side, shoulder: shoulder(side), hand: mixPoint(mixPoint(turnHand(placeHand(hand, design, body), natural ? onHip(hand) : 0), underChin(side), atChin(hand)), target, reach), exact: Math.max(reach, atChin(hand)),
    /** The hand lies on the own hip or chest. */
    lies: reach < 0.5 && (onHip(hand) > 0.5 || (Math.abs(hand.x) < 70 && hand.y < -170 && hand.y > -285)),
    /** The far arm hangs behind the body. */
    tucked: reach < 0.2 && Math.abs(yaw) > 0.4 && Math.sign(yaw) === side && hand.y > -200,
  });
  // Hips turn with the walk, which brings the legs together.
  const hips = body.hipX * Math.min(1 - 0.6 * Math.abs(pose.heading), 0.35 + 0.65 * across);
  const walking = Math.abs(pose.heading);
  const leg = (side: -1 | 1, foot: Point) => ({
    side, heading: pose.heading, bodyFacing: pose.facing * (1 - walking), sit: pose.sit, yaw,
    foot: { x: pose.sit * (boneOf(design) * ahead + side * 22 * across) + foot.x * (walking + (1 - walking) * (0.3 + 0.7 * across)), y: foot.y }, hip: { x: hip.x + side * hips, y: hip.y - 8 },
  });
  return {
    joints,
    arms: [arm(-1, pose.handL, pose.reachL, pose.targetL), arm(1, pose.handR, pose.reachR, pose.targetR)] as const,
    legs: [leg(-1, pose.footL), leg(1, pose.footR)] as const,
  };
};
