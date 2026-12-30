import type { ReactNode } from "react";
import { tint } from "../../core/color";
import { handSize } from "../anchors";
import type { CharacterDesign } from "../design";
import { isThing, type Thing } from "../doing";
import type { Paint } from "../paint";
import type { Aim, HandShape, Point } from "../pose";
import { radians } from "../turn";
import { shadow } from "./colors";
import { brush, mix, shape as outlineOf, within, type P } from "./ink";

/**
 * One hand with joints. Every shape is the same bones at other places, so a hand opens, closes and points by moving its fingers, and a
 * frame in the middle is a drawing too. The middle of the palm is at 0, the fingers point along +x and the thumb is on the side of -y.
 */

/** Knuckle, middle joint and tip, and how thick the finger is at its start and its tip. */
type Finger = readonly [knuckle: P, middle: P, tip: P, start: number, end: number];
interface Bones {
  /** Index finger first. */
  fingers: readonly [Finger, Finger, Finger, Finger];
  thumb: Finger;
  /** How long the back of the hand looks: 1 seen flat, less when it is bent away round a thing. */
  palm: number;
  /** Half of its width. */
  wide: number;
  /** How far the whole hand is moved down, to lie under a thing. */
  under: number;
}
const f = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, start = 6.9, end = 5.9): Finger => [[x1, y1], [x2, y2], [x3, y3], start, end];

/** Fingers folded into the palm. */
const FOLDED = [f(13, -13, 21, -13.5, 3, -12.5, 6.9, 6.4), f(15, -4.5, 24, -4.5, 4, -4, 7, 6.6), f(14, 4.5, 23, 5, 4, 4.8, 6.8, 6.3), f(11, 12.8, 18, 13.4, 3, 12.6, 6, 5.6)] as const;
const flat = { palm: 1, wide: 1, under: 0 };
const BONES: Record<HandShape, Bones> = {
  // Middle and ring finger stay together. That is what makes four fingers look like a hand and not like a rake.
  relaxed: { ...flat, fingers: [f(11, -11.5, 31, -13, 47, -8), f(15, -3.5, 37, -3, 54, 3, 7.1, 6), f(14, 4.8, 34, 7, 49, 13), f(9, 12.2, 25, 16.5, 36, 22, 5.9, 5)], thumb: f(-19, -8, -3, -20, 15, -23, 9.6, 5.9) },
  open: { ...flat, fingers: [f(11, -12.5, 31, -23, 48, -33), f(15.5, -4, 39, -9, 60, -14, 7.1, 6), f(15, 4.8, 38, 4.5, 58, 3.5), f(9.5, 12.5, 27, 18, 43, 21.5, 5.9, 5)], thumb: f(-19, -8, -4, -27, 9, -43, 9.8, 6) },
  fist: { ...flat, palm: 0.94, fingers: FOLDED, thumb: f(-19, -9, -6, -20, 13, -9.5, 9.6, 6.6) },
  point: { ...flat, palm: 0.94, fingers: [f(11, -11.5, 33, -13, 54, -12.5, 7, 5.9), FOLDED[1], FOLDED[2], FOLDED[3]], thumb: f(-19, -8, -5, -14, 13, -3.5, 9.6, 6.4) },
  thumb: { ...flat, palm: 0.94, fingers: FOLDED, thumb: f(-15, -10, -8, -28, -9, -48, 9.8, 6.8) },
  peace: { ...flat, palm: 0.96, fingers: [f(11, -11.5, 31, -20, 51, -28, 7, 5.9), f(15, -3.5, 36, -1, 57, 3, 7.1, 6), FOLDED[2], FOLDED[3]], thumb: f(-19, -8, -4, -11, 13, 4, 9.6, 6.4) },
  // The back of the hand is to us, the fingers go round the front and the thumb behind.
  hold: { palm: 0.6, wide: 1, under: 0, fingers: [f(-6, -11, 9, -14, 21, -12.5), f(-3, -2, 13, -4, 27, -2.5, 7.1, 6), f(-4, 6.8, 11, 6.5, 24, 7.5), f(-8, 14.5, 4, 16, 15, 16.8, 6, 5.2)], thumb: f(-22, -8, -10, -21, 6, -26, 9, 5.9) },
  grip: { palm: 0.6, wide: 1, under: 0, fingers: [f(-6, -13, 6, -14, 13, -13, 7, 6.4), f(-3, -4.3, 10, -5, 16, -4, 7.1, 6.6), f(-4, 4.5, 9, 4.3, 15, 5, 6.9, 6.3), f(-8, 12.8, 3, 13, 9, 13.4, 6.1, 5.6)], thumb: f(-22, -9, -10, -13, 4, -7, 9, 6.2) },
  carry: { palm: 0.6, wide: 1, under: 0, fingers: [f(-6, -13, 6, -14, 13, -13, 7, 6.4), f(-3, -4.3, 10, -5, 16, -4, 7.1, 6.6), f(-4, 4.5, 9, 4.3, 15, 5, 6.9, 6.3), f(-8, 12.8, 3, 13, 9, 13.4, 6.1, 5.6)], thumb: f(-22, -9, -10, -20, 4, -20, 9, 5.8) },
  // The tips of thumb and first finger meet at 0. The other fingers stay out of the way, loosely curled.
  pinch: { palm: 0.5, wide: 0.92, under: 3, fingers: [f(-15, -9, -1, -17, 5, -5, 6.9, 5.3), f(-13, -2, 3, 4, 10, 13, 7, 5.7), f(-14, 6, -1, 13, 4, 21, 6.7, 5.5), f(-18, 13, -8, 20, -5, 27, 5.8, 4.8)], thumb: f(-27, -3, -13, 0, 0, 3, 8.2, 5.2) },
  // From the side, turned up: what it carries stands on y = 0.
  palm: { palm: 0.96, wide: 0.66, under: 11.5, fingers: [f(8, 13.5, 31, 15, 51, 8.5, 7.6, 6), f(10, 9.5, 34, 9.5, 56, 2, 7.2, 5.8), f(9, 8.5, 32, 8, 54, 0.5, 6.6, 5.4), f(6, 8, 28, 8, 48, 1, 6, 5)], thumb: f(-20, 12, -3, 8, 13, 2.5, 8.4, 5.6) },
};
/** Shapes that carry something. `way` is where the fingers want to point when the thing is level, `bend` how far the wrist gives way for that. */
const HOLDS: Partial<Record<HandShape, { way: number; bend: number }>> = { hold: { way: 0, bend: 38 }, grip: { way: 0, bend: 62 }, carry: { way: 90, bend: 75 }, pinch: { way: 0, bend: 28 }, palm: { way: 0, bend: 84 } };
/** Which fingers are behind what they hold. -1 is the thumb. */
const BEHIND: Partial<Record<HandShape, readonly number[]>> = { hold: [-1], carry: [-1], pinch: [0, 1, 2, 3] };

type Shapes = Partial<Record<HandShape, number>>;
const blended = (shapes: Shapes): Bones => {
  const all = Object.entries(shapes) as [HandShape, number][];
  const sum = (of: (bones: Bones) => number) => all.reduce((total, [name, share]) => total + of(BONES[name]) * share, 0);
  const finger = (of: (bones: Bones) => Finger): Finger => {
    const joint = (i: 0 | 1 | 2): P => [sum((b) => of(b)[i][0]), sum((b) => of(b)[i][1])];
    return [joint(0), joint(1), joint(2), sum((b) => of(b)[3]), sum((b) => of(b)[4])];
  };
  return {
    fingers: [finger((b) => b.fingers[0]), finger((b) => b.fingers[1]), finger((b) => b.fingers[2]), finger((b) => b.fingers[3])],
    thumb: finger((b) => b.thumb), palm: sum((b) => b.palm), wide: sum((b) => b.wide), under: sum((b) => b.under),
  };
};

const at = (n: number) => Math.round(n * 10) / 10;
/** A finger as one outline: straight between its joints, soft in the bend, round at the tip. */
const fingerPath = ([a, b, c, start, end]: Finger, grow = 0): string => {
  const line = Array.from({ length: 9 }, (_, i): P => {
    const t = i / 8;
    // Through the middle joint, and a little straighter on both sides of it than a plain curve.
    const k: P = [2 * b[0] - (a[0] + c[0]) / 2, 2 * b[1] - (a[1] + c[1]) / 2];
    const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return [p * a[0] + q * k[0] + r * c[0], p * a[1] + q * k[1] + r * c[1]];
  });
  const side = (way: number) => line.map((p, i): P => {
    const [u, v] = [line[Math.max(0, i - 1)] ?? p, line[Math.min(8, i + 1)] ?? p];
    const long = Math.max(0.01, Math.hypot(v[0] - u[0], v[1] - u[1]));
    // The last joint is a little fuller than the place before it.
    const t = i / 8;
    const r = mix(start, end, t) - 0.45 * Math.sin(Math.PI * within((t - 0.45) / 0.4)) + grow;
    return [p[0] - ((v[1] - u[1]) / long) * r * way, p[1] + ((v[0] - u[0]) / long) * r * way];
  });
  const [one, two] = [side(-1), side(1).toReversed()];
  const r = at(end + grow);
  const [tip, base] = [two[0] ?? c, one[0] ?? a];
  const smooth = (points: P[]) => points.slice(1).map((p) => `L ${at(p[0])} ${at(p[1])}`).join(" ");
  return `M ${at(base[0])} ${at(base[1])} ${smooth(one)} A ${r} ${r} 0 0 1 ${at(tip[0])} ${at(tip[1])} ${smooth(two)} A ${at(start + grow)} ${at(start + grow)} 0 0 1 ${at(base[0])} ${at(base[1])} Z`;
};

const HEEL = -27;
/** The back of the hand: narrow at the wrist, fuller at the ball of the thumb, and round along the knuckles. */
const palmPath = ({ palm, wide, under }: Bones) => {
  const p = (x: number, y: number): P => [-34 + (x + 34) * palm, y * wide + under];
  return outlineOf([p(HEEL - 4, -12.6), p(-18, -16.6), p(-5, -19.4), p(8, -19)], [p(8, -19), p(16.5, -13), p(20, -4), p(19, 5), p(14, 13.5), p(7, 18.4)], [p(7, 18.4), p(-6, 18.4), p(-18, 15.6), p(HEEL - 4, 12.6)]);
};

export interface NaturalHandProps {
  side: number; shape: HandShape;
  /** How much of each shape it is while it changes. */
  shapes?: Shapes | undefined;
  /** Direction of the forearm, in degrees. */
  angle: number; exact: number; drag: number; swing: number; tilt: number; aim: Aim; time: number;
  shoulder: Point; elbow: Point; wrist: Point; hand: Point;
  holding?: ReactNode | Thing; design: CharacterDesign; paint: Paint;
  /** "back" goes behind the arm, "front" over it. */
  part: "back" | "front";
  /** Degrees the hand bends at the wrist in a clip. */
  bent?: number;
}

/** Thumbs are on top of a level arm, and inside when the arm hangs or is raised: the forearm rolls. */
const rolled = (side: number, angle: number) => {
  const from = (((side > 0 ? angle : 180 - angle) + 180 + 360) % 360) - 180;
  const roll = from < -100 ? Math.min(1, (from + 150) / 14) : Math.max(-1, 1 - (from - 40) / 12);
  const seen = Math.max(-1, Math.min(1, roll));
  return side * (seen < 0 ? Math.min(-0.62, seen) : Math.max(0.62, seen));
};
const between = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** Whether a hand of this shape has its fingers round or under something. */
export const carries = (shape: HandShape) => HOLDS[shape] !== undefined;

/** A hand and what it holds. The wrist is at 0 and nothing is turned, so the forearm comes from `angle`. */
export const NaturalHand = ({ side, shape, shapes = { [shape]: 1 }, angle, exact, drag, swing, tilt, aim, time, shoulder, elbow, wrist, hand, holding, design, paint, part, bent = 0 }: NaturalHandProps) => {
  const size = handSize(design);
  const skin = design.colors.skin;
  const away = aim === "free" ? (Math.cos(radians(angle)) < 0 ? -1 : 1) : aim < 0 ? -1 : 1;
  const narrow = aim === "free" ? 1 : Math.max(0.35, Math.abs(aim));
  const steep = (Math.atan2(wrist.y - elbow.y, Math.abs(wrist.x - elbow.x)) * 180) / Math.PI;
  // A hand that holds something follows the forearm only a little, or the thing would spill.
  const level = shape === "palm" ? 0 : Math.max(-26, Math.min(26, steep * 0.35)) * (aim === "free" ? 1 : 0.3) + away * tilt;
  /** Direction of the fingers against the forearm, and which side of the hand is up. */
  const stand = (one: HandShape): readonly [number, number] => {
    const holds = HOLDS[one];
    if (holds) {
      const way = away > 0 ? holds.way + level : 180 - holds.way - level;
      return [Math.max(-holds.bend, Math.min(holds.bend, between(way - angle))), away];
    }
    // A finger that points at a place lies on the line from the shoulder, whatever the elbow does.
    const straighten = one === "point" ? exact * between((Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x) * 180) / Math.PI - angle) : 0;
    return [drag * (1 - exact) + straighten + (one === "point" ? 0 : bent), one === "thumb" ? (Math.abs(between(angle)) > 90 ? -1 : 1) : rolled(side, angle)];
  };
  const all = Object.entries(shapes) as [HandShape, number][];
  const turn = all.reduce((sum, [one, share]) => sum + stand(one)[0] * share, 0);
  const up = all.reduce((sum, [one, share]) => sum + stand(one)[1] * share, 0);
  const seen = Math.abs(up) < 0.4 ? 0.4 * (Math.sign(up) || side) : up;
  const bones = blended(shapes);
  const behind = BEHIND[shape] ?? [];
  const drawn = paint.outline.strokeWidth > 0;
  // Without outlines a darker edge keeps the fingers apart.
  const edge = drawn ? { ...paint.outline, strokeWidth: paint.outline.strokeWidth * 0.86 } : { ...paint.outline, stroke: tint(skin, paint.ink, 0.2), strokeWidth: 2.5 };
  const half = edge.strokeWidth / 2;

  // Where the forearm comes in, as the turned and mirrored hand sees it.
  const local = (x: number, y: number): P => { const [c, s] = [Math.cos(radians(-turn)), Math.sin(radians(-turn))]; return [x * c - y * s, (x * s + y * c) / seen]; };
  const arm = (11.2 * design.proportions.limbs) / size;
  const wide = 13 * bones.wide;
  const heel = -34 + (HEEL + 34) * bones.palm;
  // The hand lies further back over an arm that stands under it.
  const slide = bones.under > 6 ? Math.max(0, local(-34, 0)[0] + 34) * 0.55 : 0;
  const elbowSide = [local(-42, -arm), local(-34, -arm), local(-34, arm), local(-42, arm)] as const;
  const swap = seen < 0;
  const [a, b, c, d] = swap ? [elbowSide[3], elbowSide[2], elbowSide[1], elbowSide[0]] : elbowSide;
  const [top, bottom]: [P, P] = [[heel + slide + 5, bones.under - wide - 1.5], [heel + slide + 5, bones.under + wide + 1.5]];
  const bridge = `M ${a.join(" ")} L ${b.join(" ")} Q ${mix(b[0], heel + slide, 0.55)} ${mix(b[1], bones.under - wide, 0.7)} ${top.join(" ")} L ${bottom.join(" ")} Q ${mix(c[0], heel + slide, 0.55)} ${mix(c[1], bones.under + wide, 0.7)} ${c.join(" ")} L ${d.join(" ")} Z`;
  const palm = palmPath(bones);
  /** Covers the line across the start of a finger, so that it grows out of the hand. */
  const joined = ([k, m, , start]: Finger, by = 7, thin = 0) => {
    const long = Math.max(0.01, Math.hypot(m[0] - k[0], m[1] - k[1]));
    const [x, y] = [(m[0] - k[0]) / long, (m[1] - k[1]) / long];
    const r = start - half - thin;
    return `M ${at(k[0] - x * by - y * r)} ${at(k[1] - y * by + x * r)} L ${at(k[0] + x * 5 - y * r)} ${at(k[1] + y * 5 + x * r)} L ${at(k[0] + x * 5 + y * r)} ${at(k[1] + y * 5 - x * r)} L ${at(k[0] - x * by + y * r)} ${at(k[1] - y * by - x * r)} Z`;
  };
  /** Folded into the palm, a finger lies on it with a line all round. */
  const folded = ([k, m, tip]: Finger) => tip[0] < m[0] - 4 && tip[0] < k[0] + 4;
  const one = (finger: Finger, key: string) => {
    if (!folded(finger)) return <g key={key}><path d={fingerPath(finger)} fill={skin} {...edge} /><path d={joined(finger)} fill={skin} /></g>;
    // Bent double, only the part from the middle joint to the tip is to be seen, with the round of the joint at its end.
    const [, m, tip, start, end] = finger;
    return <path key={key} d={fingerPath([[m[0] - 3, m[1]], [mix(m[0], tip[0], 0.5), mix(m[1], tip[1], 0.5)], tip, start, end])} fill={skin} {...edge} />;
  };
  const thumbOver = shape === "fist" || shape === "point" || shape === "peace" || shape === "grip" || shape === "pinch" || shape === "palm";
  const thumb = (
    <g key="thumb">
      <path d={fingerPath(bones.thumb)} fill={skin} {...edge} />
      <path d={joined(bones.thumb, 5, thumbOver ? 0.4 : 0)} fill={skin} />
      <path d={fingerPath([bones.thumb[0], bones.thumb[0], [mix(bones.thumb[0][0], bones.thumb[1][0], 0.3), mix(bones.thumb[0][1], bones.thumb[1][1], 0.3)], bones.thumb[3], bones.thumb[3] - 1], -half)} fill={skin} />
    </g>
  );
  const open = bones.palm > 0.9 && bones.wide > 0.9 && !folded(bones.fingers[1]);
  const body = (
    <g>
      <g transform={slide === 0 ? undefined : `translate(${slide} 0)`}><path d={palm} fill={skin} {...edge} /></g>
      <path d={bridge} fill={skin} {...edge} />
      <g transform={slide === 0 ? undefined : `translate(${slide} 0)`}><path d={palm} fill={skin} /></g>
      {/* Colour once more up the forearm, so that no line runs across the wrist. */}
      <path d={bridge} fill={skin} />
      <path d={`M ${a.join(" ")} L ${d.join(" ")}`} stroke={skin} strokeWidth={edge.strokeWidth * 1.6} />
    </g>
  );
  const inHand = (children: ReactNode) => <g transform={`translate(${34 * size * Math.cos(radians(angle))} ${34 * size * Math.sin(radians(angle))}) rotate(${angle + turn}) scale(${size} ${size * seen})`}>{children}</g>;
  const held = isThing(holding) ? holding.draw({ tilt: away * (tilt + swing), time }) : holding;
  const loose = !carries(shape);
  const thing = held ? (
    <g transform={`translate(${34 * size * Math.cos(radians(angle))} ${34 * size * Math.sin(radians(angle))}) ${isThing(holding) ? `scale(${away * narrow} 1)` : shape === "palm" || loose ? "" : `scale(${away} 1) rotate(${away * swing})`}`}>{held}</g>
  ) : null;
  if (part === "back") {
    if (shape === "palm") return null;
    return <g>{inHand(<>{behind.includes(-1) ? thumb : null}{[3, 2, 1, 0].filter((i) => behind.includes(i)).map((i) => one(bones.fingers[i as 0 | 1 | 2 | 3], String(i)))}</>)}{thing}</g>;
  }
  const fingers = [3, 2, 1, 0].filter((i) => !behind.includes(i)).map((i) => ({ i, finger: bones.fingers[i as 0 | 1 | 2 | 3] }));
  const moved = slide === 0 ? undefined : `translate(${slide} 0)`;
  return (
    <g>
      {inHand(
        <>
          {thumbOver || behind.includes(-1) ? null : <path d={fingerPath(bones.thumb)} fill={skin} {...edge} />}
          {shape === "palm" ? <g transform={moved}>{fingers.map(({ finger, i }) => one(finger, String(i)))}</g> : null}
          {body}
          {shape === "palm" ? null : fingers.map(({ finger, i }) => one(finger, String(i)))}
          {/* The ball of the thumb, and the fold beside it. */}
          {thumbOver || behind.includes(-1) ? null : <path d={fingerPath([bones.thumb[0], bones.thumb[0], [mix(bones.thumb[0][0], bones.thumb[1][0], 0.42), mix(bones.thumb[0][1], bones.thumb[1][1], 0.42)], bones.thumb[3], bones.thumb[3] - 1.2], -half)} fill={skin} />}
          {open ? <path d={brush([[-2, -14], [2.5, -5], [-3, 6]], 2.6)} fill={shadow(skin, 0.6)} opacity={0.55} /> : null}
          {thumbOver && shape !== "palm" ? thumb : null}
        </>,
      )}
      {shape === "palm" ? <>{thing}{inHand(<g transform={moved}>{thumb}</g>)}</> : null}
    </g>
  );
};
