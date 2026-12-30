import type { ReactNode } from "react";
import { tint } from "../core/color";
import { handSize } from "./anchors";
import type { CharacterDesign } from "./design";
import { isThing, type Thing } from "./doing";
import { taper, type Paint } from "./paint";
import type { Aim, HandShape, Point } from "./pose";
import { radians } from "./turn";

/** Hands that close round something. They are drawn finger by finger, and stay level while the arm turns. */
type Closing = "hold" | "grip" | "carry" | "pinch";
const CLOSING: Record<Exclude<Closing, "pinch">, { palm: string; fingers: string[]; thumb: string; width: number }> = {
  // Wrapped round a cup: the palm is behind it and to the side, the fingers come round the front.
  hold: { palm: "M -30 -14 L -30 14", fingers: ["M -26 22 Q -4 33 16 27", "M -29 8 Q -4 19 22 13", "M -30 -7 Q -4 3 23 -2"], thumb: "M -32 -18 Q -18 -32 4 -27", width: 16 },
  // Closed round an upright handle.
  grip: { palm: "M -17 -10 L -17 12", fingers: ["M -10 24 L 9 23", "M -10 11 L 13 10", "M -10 -2 L 14 -3", "M -10 -15 L 11 -16"], thumb: "M -14 -20 Q -4 -33 12 -31", width: 14 },
  // Hooked round a level bar, seen from the side of the knuckles.
  carry: { palm: "M -15 -10 L 15 -10", fingers: ["M 21 -5 L 20 11", "M 8 -5 L 7 14", "M -5 -5 L -6 14", "M -18 -5 L -18 10"], thumb: "M -22 -12 Q -30 0 -22 10", width: 14 },
};
export const isClosing = (shape: HandShape): shape is Closing => shape === "pinch" || Object.hasOwn(CLOSING, shape);

/** `part` "back" goes behind the thing that is held, "front" over it. */
const ClosedHand = ({ shape, part, skin, paint }: { shape: Closing; part: "back" | "front"; skin: string; paint: Paint }) => {
  const { palm, fingers, thumb, width } = CLOSING[shape === "pinch" ? "hold" : shape];
  const { stroke, strokeWidth } = paint.outline;
  const line = (d: string, thick: number, edge: number, key: string) => (
    <g key={key}>
      <path d={d} stroke={stroke} strokeWidth={thick + edge * 2} />
      <path d={d} stroke={skin} strokeWidth={thick} />
    </g>
  );
  if (part === "back") return <g fill="none" strokeLinecap="round">{line(palm, 38, strokeWidth, "palm")}{shape === "hold" ? null : line(thumb, width, strokeWidth, "thumb")}</g>;
  // Without outlines a darker line keeps the fingers apart.
  const apart = strokeWidth > 0 ? strokeWidth * 0.62 : 0;
  return (
    <g fill="none" strokeLinecap="round">
      {fingers.map((d) => line(d, width, apart, d))}
      {strokeWidth > 0 ? null : fingers.map((d) => <path key={d} d={d} stroke={tint(skin, paint.ink, 0.22)} strokeWidth={3} transform={`translate(0 ${width / 2})`} />)}
      {shape === "hold" ? line(thumb, width, strokeWidth * 0.8, "thumb") : null}
    </g>
  );
};

const FINGERS: Record<Exclude<HandShape, Closing>, string[]> = {
  relaxed: ["M 4 -6 L 27 -5", "M 4 6 L 25 8"],
  open: ["M 0 0 L 36 -25", "M 0 0 L 46 -3", "M 0 0 L 37 20"],
  fist: [],
  point: ["M 0 -4 L 50 -6"],
  thumb: [],
  peace: ["M 0 -6 L 50 -22", "M 0 4 L 52 8"],
};
const THUMB: Record<Exclude<HandShape, Closing>, string> = {
  relaxed: "M 0 -4 L 14 -25", open: "M -4 -4 L 4 -40", fist: "M 2 -8 L 17 -19", point: "M 0 -6 L 10 -29", thumb: "M -4 -8 L -2 -50", peace: "M 2 -8 L 17 -19",
};

/** Points along +x. `side` mirrors it, so thumbs stay on the inside. */
const Hand = ({ side, shape, skin, paint }: { side: number; shape: Exclude<HandShape, Closing>; skin: string; paint: Paint }) => {
  const d = [...FINGERS[shape], THUMB[shape]].join(" ");
  const closed = shape === "fist" || shape === "point" || shape === "thumb" || shape === "peace";
  const palm = closed ? 27 : 24;
  const { stroke, strokeWidth } = paint.outline;
  return (
    <g transform={`scale(1 ${side})`} strokeLinecap="round" fill="none">
      <path d={d} stroke={stroke} strokeWidth={17 + strokeWidth * 2} />
      <circle r={palm} fill={skin} stroke={stroke} strokeWidth={strokeWidth * 2} />
      <path d={d} stroke={skin} strokeWidth={17} />
      <circle r={palm} fill={skin} />
      {closed ? <path d="M 15 2 L 24 3 M 13 13 L 20 15" stroke={tint(skin, paint.ink, 0.25)} strokeWidth={5} /> : null}
    </g>
  );
};

/** Finger bones as [from, to, thickness], index finger first. The palm is around 0 and the fingers point along +x. */
type Bone = readonly [Point, Point, number];
const bone = (x1: number, y1: number, x2: number, y2: number, r = 6.6): Bone => [{ x: x1, y: y1 }, { x: x2, y: y2 }, r];
const CURLED = [bone(10, -12, 20, -12, 7.4), bone(12, -4, 22, -3.5, 7.6), bone(11, 5, 21, 5, 7.4), bone(8, 13, 17, 13, 6.4)];
const NATURAL: Record<Exclude<HandShape, Closing>, { fingers: readonly Bone[]; thumb: Bone; over: boolean }> = {
  relaxed: { fingers: [bone(8, -10, 34, -5), bone(10, -3, 38, 3, 6.9), bone(9, 5, 34, 10), bone(6, 12, 26, 16, 5.8)], thumb: bone(-12, -13, 14, -21, 6.8), over: false },
  open: { fingers: [bone(11, -13, 40, -25), bone(14, -5, 50, -9, 6.9), bone(13, 5, 47, 9), bone(8, 13, 36, 24, 5.8)], thumb: bone(-7, -14, 14, -37), over: false },
  fist: { fingers: CURLED, thumb: bone(-4, -16, 15, 0), over: true },
  point: { fingers: [bone(10, -8, 53, -6, 6.8), ...CURLED.slice(1)], thumb: bone(-4, -16, 14, 1), over: true },
  thumb: { fingers: CURLED, thumb: bone(-2, -14, 2, -45, 7.2), over: false },
  peace: { fingers: [bone(11, -12, 48, -22), bone(13, -4, 51, 4, 6.9), ...CURLED.slice(2)], thumb: bone(-4, -14, 14, 7), over: true },
};

/** A hand with a palm, four fingers and a thumb, on the same places as the simple one. */
const NaturalHand = ({ side, shape, skin, paint }: { side: number; shape: Exclude<HandShape, Closing>; skin: string; paint: Paint }) => {
  const { fingers, thumb, over } = NATURAL[shape];
  const drawn = paint.outline.strokeWidth > 0;
  // Without outlines a darker edge keeps the fingers apart.
  const edge = drawn ? { ...paint.outline, strokeWidth: paint.outline.strokeWidth * 0.85 } : { ...paint.outline, stroke: tint(skin, paint.ink, 0.2), strokeWidth: 2.5 };
  const one = ([a, b, r]: Bone, key: string | number) => <path key={key} d={taper(a, b, r + 0.8, r)} fill={skin} {...edge} />;
  if (shape === "relaxed") {
    const lines = ["M 43 -2 C 33 -4 24 -5 15 -5", "M 45 8 C 34 7 24 5 14 4", "M 38 15.5 C 30 14 20 12 11 11"];
    return (
      <g transform={`scale(1 ${side})`}>
        <path d="M -44 -12.5 C -30 -12.5 -18 -18 -6 -19 C 6 -20 24 -18 39 -11 C 46 -7 46 -3 43 -2 C 52 0 52 8 45 8 C 49 12 45 17 38 15.5 C 38 20 31 21.5 25 19.5 C 14 19 4 20 -6 18 C -18 16 -28 12.5 -44 12.5 Z" fill={skin} />
        <path d="M -40 -12.5 C -28 -12.5 -18 -18 -6 -19 C 6 -20 24 -18 39 -11 C 46 -7 46 -3 43 -2 C 52 0 52 8 45 8 C 49 12 45 17 38 15.5 C 38 20 31 21.5 25 19.5 C 14 19 4 20 -6 18 C -18 16 -28 12.5 -40 12.5" fill="none" {...edge} />
        {lines.map((d) => <path key={d} d={d} fill="none" {...edge} strokeWidth={edge.strokeWidth * 0.75} />)}
        <path d="M -20 -12 C -14 -20 -2 -26 10 -27 C 18 -28 22 -22 15 -18 C 7 -14 2 -8 -4 -2 Z" fill={skin} />
        <path d="M -20 -16 C -14 -21 -2 -26 10 -27 C 18 -28 22 -22 15 -18 C 7 -14 2 -8 -4 -2" fill="none" {...edge} />
      </g>
    );
  }
  const palm = "M -44 -12.5 C -30 -12.5 -18 -19 -4 -19 C 8 -20 17 -19 17 -10 L 17 12 C 16 19 4 20 -6 18 C -18 16 -28 12.5 -44 12.5";
  return (
    <g transform={`scale(1 ${side})`}>
      {over ? null : one(thumb, "thumb")}
      {fingers.toReversed().map(one)}
      <path d={palm} fill={skin} />
      <path d={over ? "M -40 -12.5 C -26 -13 -16 -19 -4 -19 L 10 -19 M 8 19 C 4 20 -2 19 -6 18 C -18 16 -26 12.5 -40 12.5" : "M 2 -19 L 12 -19 M 8 19 C 4 20 -2 19 -6 18 C -18 16 -26 12.5 -40 12.5 M -40 -12.5 C -30 -12.5 -24 -14.5 -18 -17"} fill="none" {...edge} />
      {shape === "open" ? <path d="M -3 -13 C 4 -8 2 2 -6 7" fill="none" {...edge} strokeWidth={edge.strokeWidth * 0.6} /> : null}
      {over ? one(thumb, "thumb") : null}
    </g>
  );
};

/**
 * The closed hands of the natural build. The middle of what they hold is at 0 and the fingers point along +x. `way` is where they want to
 * point, in degrees, when the thing is level, and `bend` how far the wrist gives way for that. So the hand always goes on from the forearm.
 */
const CLOSED: Record<Closing, { way: number; bend: number; palm: readonly [Point, Point, number, number]; behind: readonly Bone[]; fingers: readonly Bone[]; thumb: Bone | null }> = {
  // The back of the hand is to us, the fingers go round the front and the thumb behind.
  hold: { way: 0, bend: 38, palm: [{ x: -20, y: 2 }, { x: -9, y: 3 }, 16.5, 18], behind: [bone(-18, -9, 5, -25, 7)], thumb: null,
    fingers: [bone(-6, -10, 21, -11, 6.8), bone(-4, -1, 26, -1, 7), bone(-5, 8, 23, 9, 6.8), bone(-8, 16, 14, 18, 6)] },
  grip: { way: 0, bend: 62, palm: [{ x: -20, y: 0 }, { x: -11, y: 0 }, 16.5, 18], behind: [], thumb: bone(-17, -15, 2, -2),
    fingers: [bone(-6, -13, 8, -13.5, 7.2), bone(-4, -4.5, 11, -4.5, 7.4), bone(-5, 4.5, 10, 4.5, 7.2), bone(-8, 13, 5, 13, 6.3)] },
  // The fingers hook under a level bar.
  carry: { way: 90, bend: 75, palm: [{ x: -20, y: 0 }, { x: -11, y: 0 }, 16.5, 18], behind: [bone(-15, -14, 4, -18, 6.6)], thumb: null,
    fingers: [bone(-6, -13, 8, -13.5, 7.2), bone(-4, -4.5, 11, -4.5, 7.4), bone(-5, 4.5, 10, 4.5, 7.2), bone(-8, 13, 5, 13, 6.3)] },
  // Between the tips of thumb and first finger. The others are curled up.
  pinch: { way: 0, bend: 28, palm: [{ x: -28, y: 2 }, { x: -20, y: 3 }, 14.5, 16], behind: [bone(-20, -9, -2, -18, 6.4), bone(-2, -18, 5, -5, 5.8)], thumb: bone(-22, 0, 2, 3, 6.4),
    fingers: [bone(-16, 9, -4, 10.5, 6.4), bone(-19, 17, -8, 18, 6)] },
};

/** `wrist` is where the forearm ends, and `arm` how thick it is there. */
const NaturalClosed = ({ shape, part, wrist, arm, skin, paint }: { shape: Closing; part: "back" | "front"; wrist: Point; arm: number; skin: string; paint: Paint }) => {
  const { way, bend, palm: [heel, knuckles, r1, r2], behind, fingers, thumb } = CLOSED[shape];
  const forearm = (Math.atan2(-wrist.y, -wrist.x) * 180) / Math.PI;
  const turn = forearm + Math.max(-bend, Math.min(bend, ((way - forearm + 540) % 360) - 180));
  const drawn = paint.outline.strokeWidth > 0;
  const edge = drawn ? { ...paint.outline, strokeWidth: paint.outline.strokeWidth * 0.85 } : { ...paint.outline, stroke: tint(skin, paint.ink, 0.2), strokeWidth: 2.5 };
  const one = ([a, b, r]: Bone) => <path key={`${a.x} ${a.y} ${b.x}`} d={taper(a, b, r + 0.6, r)} fill={skin} {...edge} />;
  if (part === "back") return <g transform={`rotate(${turn})`}>{behind.map(one)}</g>;
  // The wrist as the turned hand sees it. From there the arm widens into the palm without a line across.
  const c = Math.cos(radians(-turn)), s = Math.sin(radians(-turn));
  const w = { x: wrist.x * c - wrist.y * s, y: wrist.x * s + wrist.y * c };
  const long = Math.max(1, Math.hypot(heel.x - w.x, heel.y - w.y));
  const along = { x: -Math.cos(radians(forearm - turn)), y: -Math.sin(radians(forearm - turn)) };
  // A little way up the forearm, whose own line is there already.
  const start = { x: w.x + along.x * 7, y: w.y + along.y * 7 };
  const n = { x: along.y, y: -along.x }, m = { x: -(heel.y - w.y) / long, y: (heel.x - w.x) / long };
  const at = (p: Point, by: Point, r: number) => `${(p.x + by.x * r).toFixed(1)} ${(p.y + by.y * r).toFixed(1)}`;
  // Where the forearm comes in very near the palm, its direction counts and not that of the short way between them.
  const q = long < 12 ? n : m;
  const edges = [1, -1].map((side) => `M ${at(start, n, arm * side)} L ${at(w, n, arm * side)} Q ${at(w, q, (arm + 1) * side)} ${at(heel, q, r1 * side)}`);
  const bridge = `M ${at(start, n, arm)} L ${at(w, n, arm)} Q ${at(w, q, arm + 1)} ${at(heel, q, r1)} L ${at(heel, q, -r1)} Q ${at(w, q, -arm - 1)} ${at(w, n, -arm)} L ${at(start, n, -arm)} Z`;
  const palm = taper(heel, knuckles, r1, r2);
  return (
    <g transform={`rotate(${turn})`}>
      <path d={palm} fill={skin} {...edge} />
      <path d={edges.join(" ")} fill="none" {...edge} />
      {fingers.toReversed().map(one)}
      {/* Colour once more, so that no line runs across the wrist or the back of the hand. */}
      <path d={bridge} fill={skin} /><path d={taper(heel, { x: knuckles.x - 3, y: knuckles.y }, r1 - edge.strokeWidth / 2, r2 - edge.strokeWidth / 2)} fill={skin} />
      {thumb ? one(thumb) : null}
    </g>
  );
};

/** The forearm rolls, so that the thumb is on top of a level arm, and inside when the arm hangs or is raised. */
const rolled = (side: number, angle: number) => {
  const from = (((side > 0 ? angle : 180 - angle) + 180 + 360) % 360) - 180;
  const roll = from < -100 ? Math.min(1, (from + 150) / 14) : Math.max(-1, 1 - (from - 40) / 12);
  const seen = Math.max(-1, Math.min(1, roll));
  return side * (seen < 0 ? Math.min(-0.62, seen) : Math.max(0.62, seen));
};

export interface HandAtProps {
  side: number; shape: HandShape;
  shoulder: Point; elbow: Point; wrist: Point;
  /** Where the middle of the palm was asked to be. */
  hand: Point;
  /** Direction of the forearm, in degrees. */
  angle: number; aside: number; exact: number; drag: number; swing: number; tilt: number; aim: Aim; time: number;
  holding?: ReactNode | Thing; design: CharacterDesign; paint: Paint;
  /** End of the sleeve. It lies under a thing in the hand, and over a free one. */
  cuff: ReactNode;
  /** Natural build, closed hands: "back" is the thing and what is behind it, "front" the hand itself. The arm is drawn between them. */
  part?: "back" | "front";
}

/** A hand and what it holds, with the wrist at 0 and the forearm coming from the left. Every build uses it, so contacts are the same. */
export const HandAt = ({ side, shape, shoulder, elbow: control, wrist: end, hand, angle, aside, exact, drag, swing, tilt, aim, time, holding, design, paint, cuff, part }: HandAtProps) => {
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  const size = handSize(design);
  // A hand that holds something follows the forearm only a little, or the thing would spill.
  const away = aim === "free" ? (Math.cos(radians(angle)) < 0 ? -1 : 1) : aim < 0 ? -1 : 1;
  // While it is turned round it looks narrow, as a cup does, but never flat.
  const narrow = aim === "free" ? 1 : Math.max(0.35, Math.abs(aim));
  const steep = (Math.atan2(end.y - control.y, Math.abs(end.x - control.x)) * 180) / Math.PI;
  const level = Math.max(-26, Math.min(26, steep * 0.35)) * (aim === "free" ? 1 : 0.3) + away * tilt;
  // A finger that points at a place lies on the line from the shoulder, whatever the elbow does.
  const straighten = shape === "point" ? exact * (((Math.atan2(dy, dx) * 180) / Math.PI - angle + 540) % 360 - 180) : 0;
  const held = isThing(holding) ? holding.draw({ tilt: away * (tilt + swing), time }) : holding;
  if (part !== undefined && isClosing(shape)) {
    const turned = radians(angle);
    const [x, y] = [-34 * away * Math.cos(turned), -34 * Math.sin(turned)];
    const [c, s] = [Math.cos(radians(-level)), Math.sin(radians(-level))];
    const hand = <g transform={`scale(${size})`}><NaturalClosed shape={shape} part={part} wrist={{ x: x * c - y * s, y: x * s + y * c }} arm={(11.2 * design.proportions.limbs) / size} skin={design.colors.skin} paint={paint} /></g>;
    return (
      <g transform={`translate(${34 * size} 0) rotate(${-angle}) scale(${away} 1) rotate(${level})`}>
        {hand}
        {part === "back" && held ? <g transform={isThing(holding) ? `rotate(${-level}) scale(${narrow} 1)` : `rotate(${away * swing - level})`}>{held}</g> : null}
      </g>
    );
  }
  const Free = design.build === "natural" ? NaturalHand : Hand;
  return (
    <>
        {/* What is held lies over the sleeve. */}
        {isClosing(shape) ? cuff : null}
        {isClosing(shape) ? (
          <g transform={`translate(${34 * size} 0) rotate(${-angle}) scale(${away} 1) rotate(${level})`}>
            <g transform={`scale(${size})`}><ClosedHand shape={shape} part="back" skin={design.colors.skin} paint={paint} /></g>
            {held ? <g transform={isThing(holding) ? `rotate(${-level}) scale(${narrow} 1)` : `rotate(${away * swing - level})`}>{held}</g> : null}
            <g transform={`scale(${size})`}><ClosedHand shape={shape} part="front" skin={design.colors.skin} paint={paint} /></g>
          </g>
        ) : (
          <g transform={`translate(${34 * size} 0) rotate(${drag * (1 - exact) + straighten})`}>
            {held ? <g transform={isThing(holding) ? `rotate(${-angle - drag}) scale(${away * narrow} 1)` : `translate(14 0) rotate(${-angle - drag})`}>{held}</g> : null}
            <g transform={`scale(${size})`}>
              {/* A thumb stays up whichever way the arm points. */}
              <Free side={design.build === "natural" && shape !== "thumb" ? rolled(side, angle) : shape === "thumb" || aside > 0.5 ? (Math.abs(angle) > 90 ? -1 : 1) : side} shape={shape} skin={design.colors.skin} paint={paint} />
            </g>
          </g>
        )}
        {isClosing(shape) ? null : cuff}
    </>
  );
};
