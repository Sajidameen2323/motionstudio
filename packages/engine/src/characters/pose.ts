export interface Point { x: number; y: number }
export interface Elbow extends Point { share: number; /** Degrees the hand bends at the wrist, clockwise. */ palm?: number }
/** A knee seen from its own hip. `toes` is where they point: 0 to the viewer, 1 to the right. `stands` is 1 for a foot that lies on something. */
export interface Knee extends Elbow { toes: number; stands: number }
/**
 * How a camera sees a body that bends towards it. `trunk` is how long the trunk looks, 1 upright. `shoulders` is how far their line is tipped, in degrees.
 * `head` is its middle from the neck, 1 for its usual distance.
 */
export interface Seen { trunk: number; shoulders: number; head: Point }
/**
 * "hold" wraps the fingers round something as thick as a cup. "grip" closes them round an upright
 * handle or a pole. "carry" hangs something from a bar, such as a kettle or a bag. "pinch" takes something small between thumb and
 * finger: a nut, a coin, a pen, a cord. "palm" is flat and turned up, for what stands on it: draw that with its foot at 0. "relaxed" also lies on a thing or on the body.
 */
export type HandShape = "relaxed" | "open" | "fist" | "point" | "thumb" | "peace" | "hold" | "grip" | "carry" | "pinch" | "palm";

/** -1 is left, 1 is right, and between them a thing is being turned round. "free" follows the forearm. */
export type Aim = "free" | number;

/**
 * Everything on a character that can move. Units belong to the drawing: the built-in character Juno is
 * about 740 tall, with the ground at 0 and up negative. Hands are placed on Juno's proportions and
 * carried over to other designs, so "hand on chin" stays on the chin.
 */
export interface Pose {
  x: number; y: number;
  /** Positive stretches, negative squashes, around the feet. */
  squash: number;
  bodyX: number; bodyY: number;
  /** Degrees, around the hips. */
  lean: number;
  headTilt: number;
  /** Turn of the whole body: 0 faces the viewer, 0.42 is three-quarters to the right, 0.85 almost from the side, 2 from behind. Negative is left. */
  facing: number;
  /** Head turn on top of `facing`, -1 (left of the frame) to 1 (right). */
  turn: number;
  /** -1 looks up, 1 looks down. */
  nod: number;
  lookX: number; lookY: number;
  /** 0 is closed, 1 relaxed, above 1 wide. */
  lidL: number; lidR: number;
  /** Raised lower lid, as in a real smile. 0 to 1. */
  cheek: number;
  browL: number; browR: number;
  /** Positive is angry, negative is worried. */
  browAngle: number;
  mouthWidth: number; mouthOpen: number;
  /** -1 to 1. */
  smile: number;
  mouthShift: number;
  /** How much of the upper teeth and the tongue shows in an open mouth. 0 to 1. */
  teeth: number; tongue: number;
  handL: Point; handR: Point;
  shapeL: HandShape; shapeR: HandShape;
  /** How far each palm has left its place for `targetL` and `targetR`, 0 to 1. Set by `reach` and `doing`. */
  reachL: number; reachR: number;
  targetL: Point; targetR: Point;
  /** Where the elbow is, from its shoulder, and how far it has left its own way for that place, 0 to 1. Set by `motion`. */
  elbowL?: Elbow; elbowR?: Elbow;
  /** The same for the knees, and what the camera saw of trunk and head. Set by `motion`. */
  kneeL?: Knee; kneeR?: Knee; seen?: Seen;
  /** Degrees that the thing in the hand is tipped, clockwise. */
  tiltL: number; tiltR: number;
  /** Which way the working end of that thing points. */
  aimL: Aim; aimR: Aim;
  /** How much the hand is busy at a place: a busy hand does not swing. 0 to 1. */
  busyL: number; busyR: number;
  /** How much flows out of the thing in either hand, 0 to 1. */
  flow: number;
  footL: Point; footR: Point;
  /** 0 stands, 1 sits on a seat as high as `seatHeight`. Only for the natural build. */
  sit: number;
  /** Feet turned to walk left (-1) or right (1). 0 is facing the viewer. */
  heading: number;
  /** Degrees that the whole body is turned over around its hips, clockwise. Set by `move`. */
  spin: number;
  /** How much of the body a `move` leads, 0 to 1. */
  moving: number;
  /** Where glasses sit: 0 on the nose, 1 pushed up on the head, below 0 slid down to look over them. */
  glasses: number;
  /** What only the moments around this one can tell. Set by `performanceAt`. */
  armL?: ArmFlow; armR?: ArmFlow;
}

/** Keeps an arm fluent where the drawing alone would jump: when the body turns, the elbow changes sides or the fingers change shape. */
export interface ArmFlow {
  /** How far the turned body moves a gesture from where it is seen from the front. */
  shift: Point;
  /** How far the elbow stands off the middle between shoulder and wrist. A place and not an angle: close to the shoulder an angle spins round. */
  bend: Point;
  /** How much of each shape the hand has. Together 1. */
  shapes: Partial<Record<HandShape, number>>;
}

export const neutral: Pose = {
  x: 0, y: 0, squash: 0, bodyX: 0, bodyY: 0, lean: 0, headTilt: 0, facing: 0, turn: 0.25, nod: 0, lookX: 0.1, lookY: 0,
  lidL: 1, lidR: 1, cheek: 0, browL: 5, browR: 5, browAngle: -3, mouthWidth: 38, mouthOpen: 0, smile: 0.5,
  mouthShift: 0, teeth: 0, tongue: 0.5,
  handL: { x: -158, y: -114 }, handR: { x: 158, y: -114 }, shapeL: "relaxed", shapeR: "relaxed",
  reachL: 0, reachR: 0, targetL: { x: -158, y: -114 }, targetR: { x: 158, y: -114 }, tiltL: 0, tiltR: 0, aimL: "free", aimR: "free", busyL: 0, busyR: 0, flow: 0,
  footL: { x: -62, y: 0 }, footR: { x: 62, y: 0 }, sit: 0, heading: 0, spin: 0, moving: 0, glasses: 0,
};

/**
 * Faces, with the body language that belongs to them. They leave the hands to `gestures`.
 * @capability characters
 * @preview expressions
 * @example <Character design="arun" x={960} y={950} acting={[{ at: 0, expression: "suspicious" }]} />
 */
export const expressions = {
  neutral: {},
  happy: { headTilt: -3, lidL: 0.95, lidR: 0.95, cheek: 0.5, browL: 12, browR: 12, mouthWidth: 52, smile: 1 },
  delighted: {
    headTilt: -5, turn: 0.2, nod: -0.3, lidL: 0.95, lidR: 0.95, cheek: 0.75, browL: 18, browR: 18, browAngle: -4,
    mouthWidth: 60, mouthOpen: 31, smile: 1, bodyY: -8,
  },
  surprised: {
    lean: -5, headTilt: -4, turn: 0.15, lidL: 1.28, lidR: 1.28, lookX: 0, browL: 28, browR: 28, browAngle: -8,
    mouthWidth: 20, mouthOpen: 27, smile: -0.1,
  },
  suspicious: {
    lean: 5, headTilt: 7, turn: 0.75, lookX: 0.8, lookY: 0.15, lidL: 0.5, lidR: 0.62, cheek: 0.25, browL: -14, browR: 18,
    browAngle: 10, mouthWidth: 26, smile: -0.45, mouthShift: 14,
  },
  sad: {
    bodyY: 10, lean: 2, headTilt: 8, turn: -0.35, nod: 0.6, lookX: -0.4, lookY: 0.7, lidL: 0.66, lidR: 0.66,
    browL: 8, browR: 8, browAngle: -22, mouthWidth: 30, smile: -0.9,
  },
  angry: {
    lean: 4, nod: 0.35, lidL: 0.7, lidR: 0.7, cheek: 0.2, browL: -16, browR: -16, browAngle: 20, mouthWidth: 36, smile: -0.85,
  },
  worried: {
    lean: -2, headTilt: 4, nod: 0.1, lidL: 1.1, lidR: 1.1, browL: 14, browR: 14, browAngle: -18, mouthWidth: 30, smile: -0.5,
    mouthShift: 4,
  },
  confused: {
    headTilt: 11, lidL: 1.08, lidR: 0.72, browL: 22, browR: -6, browAngle: -3, mouthWidth: 24, smile: -0.25, mouthShift: -8,
  },
  smug: {
    lean: -3, headTilt: -8, nod: -0.25, lidL: 0.55, lidR: 0.55, cheek: 0.35, browL: 4, browR: 22, browAngle: 2, mouthWidth: 36,
    smile: 0.85, mouthShift: 12,
  },
  bored: {
    bodyY: 8, headTilt: 10, nod: 0.2, lookY: 0.2, lidL: 0.42, lidR: 0.42, browL: 0, browR: 0, browAngle: 0, mouthWidth: 28, smile: -0.2,
  },
  inspired: {
    headTilt: -7, turn: 0.45, nod: -0.35, lookX: 0.45, lookY: -0.7, lidL: 1.1, lidR: 1.1, cheek: 0.2, browL: 14, browR: 26,
    mouthWidth: 48, mouthOpen: 22, smile: 0.95,
  },
} satisfies Record<string, Partial<Pose>>;
export type ExpressionName = keyof typeof expressions;

/**
 * Where the hands are and what they do. Combine any gesture with any expression.
 * @capability characters
 * @preview gestures
 * @example <Character design="mira" x={960} y={950} acting={[{ at: 0, gesture: "think" }]} />
 */
export const gestures = {
  relaxed: {},
  hips: { handL: { x: -118, y: -165 }, handR: { x: 118, y: -165 }, shapeL: "fist", shapeR: "fist" },
  explain: { handL: { x: -212, y: -306 }, handR: { x: 178, y: -322 }, shapeL: "open", shapeR: "open" },
  shrug: { bodyY: -6, handL: { x: -232, y: -282 }, handR: { x: 232, y: -282 }, shapeL: "open", shapeR: "open" },
  think: { handL: { x: -118, y: -165 }, handR: { x: 78, y: -338 }, shapeL: "fist", shapeR: "fist" },
  cheer: { handL: { x: -240, y: -422 }, handR: { x: 244, y: -436 }, shapeL: "open", shapeR: "open" },
  startle: { handL: { x: -205, y: -350 }, handR: { x: 208, y: -362 }, shapeL: "open", shapeR: "open" },
  "point-up": { handL: { x: -126, y: -170 }, handR: { x: 218, y: -412 }, shapeL: "fist", shapeR: "point" },
  "point-right": { handR: { x: 285, y: -268 }, shapeR: "point" },
  "point-left": { handL: { x: -285, y: -268 }, shapeL: "point" },
  "to-self": { handR: { x: 34, y: -236 }, shapeR: "open" },
  peace: { handR: { x: 178, y: -318 }, shapeR: "peace" },
  "thumbs-up": { handR: { x: 52, y: -226 }, shapeR: "thumb" },
  "open-arms": { handL: { x: -300, y: -404 }, handR: { x: 300, y: -404 }, shapeL: "open", shapeR: "open" },
  type: { nod: 0.35, lookY: 0.6, handL: { x: -66, y: -206 }, handR: { x: 66, y: -206 } },
  present: { handL: { x: -150, y: -130 }, handR: { x: 262, y: -262 }, shapeR: "open" },
} satisfies Record<string, Partial<Pose>>;
export type GestureName = keyof typeof gestures;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mixPoint = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });

/** Hands swing from the shoulder, so they travel along a curve and not along a ruler. */
export const swingPoint = (a: Point, b: Point, t: number): Point => {
  const straight = mixPoint(a, b, t);
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const bow = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 0.16;
  // Away from the body, whichever side the hand is on.
  // Not a plain sign: `a` may still be moving, and the curve must not flip over on the way.
  const soft = (value: number) => Math.max(-1, Math.min(1, value / 90));
  const out = soft(a.x + b.x) * soft(dy);
  return { x: straight.x + out * dy * bow, y: straight.y - out * dx * bow };
};

/** Blend two poses. `weight` may differ per control, so parts can move one after another. */
export const blendPose = (a: Pose, b: Pose, weight: (key: keyof Pose) => number): Pose => {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(a) as Exclude<keyof Pose, "armL" | "armR" | "elbowL" | "elbowR" | "kneeL" | "kneeR" | "seen">[]) {
    const [from, to, t] = [a[key], b[key], weight(key)];
    if (typeof from === "number" && typeof to === "number") result[key] = mix(from, to, t);
    else if (typeof from === "object" && typeof to === "object") result[key] = (key === "handL" || key === "handR" || key === "targetL" || key === "targetR" ? swingPoint : mixPoint)(from, to, t);
    else result[key] = t < 0.3 ? from : to;
  }
  return result as unknown as Pose;
};
