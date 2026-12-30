import type { ReactNode } from "react";
import { tint } from "../core/color";
import { handSize } from "./anchors";
import type { CharacterDesign } from "./design";
import { isThing, type Thing } from "./doing";
import type { Paint } from "./paint";
import type { Aim, HandShape, Point } from "./pose";
import { radians } from "./turn";

/** Hands that close round something. They are drawn finger by finger, and stay level while the arm turns. */
type Closing = "hold" | "grip" | "carry" | "pinch" | "palm";
const CLOSING: Record<Exclude<Closing, "pinch">, { palm: string; fingers: string[]; thumb: string; width: number }> = {
  // Wrapped round a cup: the palm is behind it and to the side, the fingers come round the front.
  hold: { palm: "M -30 -14 L -30 14", fingers: ["M -26 22 Q -4 33 16 27", "M -29 8 Q -4 19 22 13", "M -30 -7 Q -4 3 23 -2"], thumb: "M -32 -18 Q -18 -32 4 -27", width: 16 },
  // Closed round an upright handle.
  grip: { palm: "M -17 -10 L -17 12", fingers: ["M -10 24 L 9 23", "M -10 11 L 13 10", "M -10 -2 L 14 -3", "M -10 -15 L 11 -16"], thumb: "M -14 -20 Q -4 -33 12 -31", width: 14 },
  // Hooked round a level bar, seen from the side of the knuckles.
  // Flat, turned up, from the side: what stands on it has its foot at 0.
  palm: { palm: "M -26 20 L 6 20", fingers: ["M 14 13 L 48 8"], thumb: "M -20 10 Q -8 2 4 2", width: 15 },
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
  if (part === "back") return <g fill="none" strokeLinecap="round">{line(palm, 38, strokeWidth, "palm")}{shape === "hold" || shape === "palm" ? null : line(thumb, width, strokeWidth, "thumb")}</g>;
  // Without outlines a darker line keeps the fingers apart.
  const apart = strokeWidth > 0 ? strokeWidth * 0.62 : 0;
  return (
    <g fill="none" strokeLinecap="round">
      {fingers.map((d) => line(d, width, apart, d))}
      {strokeWidth > 0 ? null : fingers.map((d) => <path key={d} d={d} stroke={tint(skin, paint.ink, 0.22)} strokeWidth={3} transform={`translate(0 ${width / 2})`} />)}
      {shape === "hold" || shape === "palm" ? line(thumb, width, strokeWidth * 0.8, "thumb") : null}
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
}

/** A hand and what it holds, with the wrist at 0 and the forearm coming from the left. The natural build draws its own, in `natural/hand.tsx`, on the same places. */
export const HandAt = ({ side, shape, shoulder, elbow: control, wrist: end, hand, angle, aside, exact, drag, swing, tilt, aim, time, holding, design, paint, cuff }: HandAtProps) => {
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  const size = handSize(design);
  // A hand that holds something follows the forearm only a little, or the thing would spill.
  const away = aim === "free" ? (Math.cos(radians(angle)) < 0 ? -1 : 1) : aim < 0 ? -1 : 1;
  // While it is turned round it looks narrow, as a cup does, but never flat.
  const narrow = aim === "free" ? 1 : Math.max(0.35, Math.abs(aim));
  const steep = (Math.atan2(end.y - control.y, Math.abs(end.x - control.x)) * 180) / Math.PI;
  const level = shape === "palm" ? 0 : Math.max(-26, Math.min(26, steep * 0.35)) * (aim === "free" ? 1 : 0.3) + away * tilt;
  // A finger that points at a place lies on the line from the shoulder, whatever the elbow does.
  const straighten = shape === "point" ? exact * (((Math.atan2(dy, dx) * 180) / Math.PI - angle + 540) % 360 - 180) : 0;
  const held = isThing(holding) ? holding.draw({ tilt: away * (tilt + swing), time }) : holding;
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
              <Hand side={shape === "thumb" || aside > 0.5 ? (Math.abs(angle) > 90 ? -1 : 1) : side} shape={shape} skin={design.colors.skin} paint={paint} />
            </g>
          </g>
        )}
        {isClosing(shape) ? null : cuff}
    </>
  );
};
