import type { ReactNode } from "react";
import { brightness, tint } from "../core/color";
import type { CharacterDesign } from "./design";
import { Head } from "./head";
import { paintOf, placeHand, stretch, type Paint } from "./paint";
import { mixPoint, type Aim, type HandShape, type Point, type Pose } from "./pose";
import { jointsOf } from "./anchors";
import { isThing, type Thing } from "./doing";
import { around, bend, radians } from "./turn";

const WHITE = "#FFFDF7";


/** Two equal bones. Returns the middle joint. `flip` is which way it bends, from -1 to 1. */
const joint = (a: Point, b: Point, bone: number, flip: number): Point => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const distance = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.sqrt(Math.max(0, bone * bone - (distance / 2) ** 2)) * flip;
  return { x: (a.x + b.x) / 2 + (dy / distance) * bend, y: (a.y + b.y) / 2 - (dx / distance) * bend };
};

/** A tube with an outline: the same curve drawn twice. */
const Tube = ({ d, width, color, paint }: { d: string; width: number; color: string; paint: Paint }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={paint.outline.stroke} strokeWidth={width + paint.outline.strokeWidth * 2} />
    <path d={d} stroke={color} strokeWidth={width} />
  </g>
);

/** Hands that close round something. They are drawn finger by finger, and stay level while the arm turns. */
type Closing = "hold" | "grip" | "carry";
const CLOSING: Record<Closing, { palm: string; fingers: string[]; thumb: string; width: number }> = {
  // Wrapped round a cup: the palm is behind it and to the side, the fingers come round the front.
  hold: { palm: "M -30 -14 L -30 14", fingers: ["M -26 22 Q -4 33 16 27", "M -29 8 Q -4 19 22 13", "M -30 -7 Q -4 3 23 -2"], thumb: "M -32 -18 Q -18 -32 4 -27", width: 16 },
  // Closed round an upright handle.
  grip: { palm: "M -17 -10 L -17 12", fingers: ["M -10 24 L 9 23", "M -10 11 L 13 10", "M -10 -2 L 14 -3", "M -10 -15 L 11 -16"], thumb: "M -14 -20 Q -4 -33 12 -31", width: 14 },
  // Hooked round a level bar, seen from the side of the knuckles.
  carry: { palm: "M -15 -10 L 15 -10", fingers: ["M 21 -5 L 20 11", "M 8 -5 L 7 14", "M -5 -5 L -6 14", "M -18 -5 L -18 10"], thumb: "M -22 -12 Q -30 0 -22 10", width: 14 },
};
const isClosing = (shape: HandShape): shape is Closing => Object.hasOwn(CLOSING, shape);

/** `part` "back" goes behind the thing that is held, "front" over it. */
const ClosedHand = ({ shape, part, skin, paint }: { shape: Closing; part: "back" | "front"; skin: string; paint: Paint }) => {
  const { palm, fingers, thumb, width } = CLOSING[shape];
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

interface ArmProps {
  shoulder: Point; hand: Point; side: number; shape: HandShape; front: boolean; reach: number;
  /** Turn of the body in radians. */
  yaw: number;
  /** 1 when the middle of the hand, and not the wrist, has to be exactly at `hand`. */
  exact: number;
  /** Degrees the hand trails behind its own movement. */
  drag: number;
  /** Degrees that something hanging from the hand swings. */
  swing: number;
  design: CharacterDesign; paint: Paint; holding?: ReactNode | Thing; camo: string;
  /** Degrees that the thing is tipped, clockwise, and where its working end points. */
  tilt: number; aim: Aim; time: number;
  /** The far arm hangs behind the body. */
  tucked: boolean;
}

/**
 * The whole arm is drawn behind the body, and the forearm and hand again in front of it. The shoulder
 * then needs no visible join, and a hand can still reach the face.
 */
const Arm = ({ tucked, front, ...arm }: ArmProps) =>
  front ? (tucked ? null : <ArmPart {...arm} front tucked={false} />) : <><ArmPart {...arm} front={false} tucked={tucked} />{tucked ? <ArmPart {...arm} front tucked /> : null}</>;

const ArmPart = ({ shoulder, hand, side, shape, front, reach, yaw, exact, drag, swing, design, paint, holding, camo, tilt, aim, time, tucked }: ArmProps) => {
  const palmSize = 0.4 + 0.6 * design.proportions.limbs;
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  const shorten = Math.min(1, reach / Math.max(1, Math.hypot(dx, dy)));
  // Elbows point outwards. Passing shoulder height the arm goes through straight, so it never snaps.
  // A hand raised in front of the body keeps its elbow down, lower, so the forearm does not cross the face.
  const inside = Math.min(1, Math.max(0, (side * (shoulder.x - hand.x) - 10) / 40));
  const raised = Math.min(1, Math.max(-1, (dy + 10) / 50));
  const straightOn = side * (raised < 0 ? raised * (1 - 0.6 * inside) : raised);
  // Turned to one side, both elbows point backwards and down.
  const aside = Math.min(1, Math.max(0, (Math.abs(yaw) - 0.2) / 0.3));
  // A raised hand behind the shoulder would turn that elbow up, so there it bends the other way.
  const behind = Math.min(1, Math.max(0, (-Math.sign(yaw) * dx - 10) / 50)) * Math.min(1, Math.max(0, (90 - dy) / 60));
  const flip = straightOn * (1 - aside) - Math.sign(yaw) * aside * (1 - 2 * behind);
  const near = Math.sign(yaw) !== side;
  const elbow = (to: Point): Point => {
    const middle = joint(shoulder, to, reach / 2, flip);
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
  const control = elbow(end);
  // A hand in front of the body brings its forearm along. Beside the body only the cuff and hand are
  // in front, so a hanging sleeve tucks behind without a visible join.
  const { bodyWidth, belly } = design.proportions;
  const beside = Math.min(1, Math.max(0, (Math.abs(end.x) - 124 * (bodyWidth + belly * 0.18) * Math.hypot(Math.cos(yaw), 0.71 * Math.sin(yaw))) / 20));
  const whole = near && aside > 0.35;
  const split = whole || tucked ? 0 : !near && aside > 0.35 ? 0.92 : (design.outfit.sleeves === "short" ? 0.56 : 0.5) + (design.outfit.sleeves === "short" ? 0.36 : 0.42) * beside;
  const inner = mixPoint(control, end, split);
  const start = mixPoint(mixPoint(shoulder, control, split), inner, split);
  const angle = (Math.atan2(end.y - control.y, end.x - control.x) * 180) / Math.PI;
  const width = 44 * design.proportions.limbs;
  const { stroke, strokeWidth } = paint.outline;
  // Without outlines a slightly darker sleeve keeps the arm apart from the body.
  const short = design.outfit.sleeves === "short";
  const fabric = design.outfit.pattern === "varsity" ? design.colors.trim : design.colors.top;
  const cloth = strokeWidth > 0 ? fabric : tint(fabric, paint.ink, 0.1);
  const sleeve = short ? design.colors.skin : cloth;
  if (!front) {
    const hem = 0.46;
    const bend = mixPoint(shoulder, control, hem);
    const edge = mixPoint(bend, mixPoint(control, end, hem), hem);
    const upper = `M ${shoulder.x} ${shoulder.y} Q ${bend.x} ${bend.y} ${edge.x} ${edge.y}`;
    const along = (Math.atan2(edge.y - bend.y, edge.x - bend.x) * 180) / Math.PI;
    const loose = width * 1.42;
    if (short) {
      return (
        <g>
          <Tube d={`M ${shoulder.x} ${shoulder.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`} width={width} color={sleeve} paint={paint} />
          <path d={upper} fill="none" stroke={stroke} strokeWidth={loose + strokeWidth * 2} />
          <path d={upper} fill="none" stroke={cloth} strokeWidth={loose} />
          {printed(design) ? (
            // Printed on the cloth: it turns and travels with the arm.
            <>
              <pattern id={`${camo}${side}`} href={`#${camo}`} patternTransform={`translate(${edge.x} ${edge.y}) rotate(${along})`} />
              <path d={upper} fill="none" stroke={`url(#${camo}${side})`} strokeWidth={loose} />
            </>
          ) : null}
          <g transform={`translate(${edge.x} ${edge.y}) rotate(${along})`}>
            <path d={`M 0 ${-(loose + strokeWidth) / 2} Q 9 0 0 ${(loose + strokeWidth) / 2}`} {...paint.outline} strokeLinecap="round" fill="none" />
          </g>
        </g>
      );
    }
    return (
      <Tube
        d={`M ${shoulder.x} ${shoulder.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`}
        width={width} color={sleeve} paint={paint}
      />
    );
  }
  const gap = Math.max(1, Math.hypot(inner.x - start.x, inner.y - start.y));
  const back = { x: ((inner.x - start.x) / gap) * 3, y: ((inner.y - start.y) / gap) * 3 };
  const d = `M ${start.x} ${start.y} Q ${inner.x} ${inner.y} ${end.x} ${end.y}`;
  const size = palmSize;
  // A hand that holds something follows the forearm only a little, or the thing would spill.
  const away = aim === "free" ? (Math.cos(radians(angle)) < 0 ? -1 : 1) : aim < 0 ? -1 : 1;
  // While it is turned round it looks narrow, as a cup does, but never flat.
  const narrow = aim === "free" ? 1 : Math.max(0.35, Math.abs(aim));
  const steep = (Math.atan2(end.y - control.y, Math.abs(end.x - control.x)) * 180) / Math.PI;
  const level = Math.max(-26, Math.min(26, steep * 0.35)) * (aim === "free" ? 1 : 0.3) + away * tilt;
  // A finger that points at a place lies on the line from the shoulder, whatever the elbow does.
  const straighten = shape === "point" ? exact * (((Math.atan2(dy, dx) * 180) / Math.PI - angle + 540) % 360 - 180) : 0;
  const held = isThing(holding) ? holding.draw({ tilt: away * (tilt + swing), time }) : holding;
  const cuff = short
          ? <path d={`M -4 0 L ${26 * size} 0`} stroke={design.colors.skin} strokeWidth={Math.min(width, 46 * size)} />
          : <rect x={-9} y={-width / 2 - 6} width={24} height={width + 12} rx={9} fill={tint(design.colors.top, paint.ink, 0.24)} {...paint.outline} />;
  return (
    <g>
      <path d={d} fill="none" stroke={stroke} strokeWidth={width + strokeWidth * 2} strokeLinecap={whole || split > 0.9 ? "round" : "butt"} />
      {/* Starts a little earlier than the outline, to cover the seam between the two halves. */}
      <path d={`M ${start.x - back.x} ${start.y - back.y} L ${d.slice(2)}`} fill="none" stroke={sleeve} strokeWidth={width + 0.5} strokeLinecap={whole || split > 0.9 ? "round" : "butt"} />
      {whole && short ? <path d={`M ${shoulder.x} ${shoulder.y} L ${mixPoint(shoulder, control, 0.55).x} ${mixPoint(shoulder, control, 0.55).y}`} stroke={stroke} strokeWidth={width * 1.36 + strokeWidth * 2} strokeLinecap="round" /> : null}
      {whole && short ? <path d={`M ${shoulder.x} ${shoulder.y} L ${mixPoint(shoulder, control, 0.55).x} ${mixPoint(shoulder, control, 0.55).y}`} stroke={cloth} strokeWidth={width * 1.36} strokeLinecap="round" /> : null}
      <g transform={`translate(${end.x} ${end.y}) rotate(${angle})`}>
        {short ? <path d={`M -2 0 L ${22 * size} 0`} stroke={stroke} strokeWidth={Math.min(width, 46 * size) + strokeWidth * 2} /> : null}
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
      </g>
    </g>
  );
};

const Leg = ({ hip, foot, side, heading, bodyFacing, design, paint }: {
  hip: Point; foot: Point; side: number; heading: number; bodyFacing: number; design: CharacterDesign; paint: Paint;
}) => {
  const { proportions, colors, outfit } = design;
  const ankle = { x: foot.x, y: foot.y - 44 };
  const walking = Math.abs(heading);
  // Knees point outwards when standing and forwards when walking.
  const bend = side * 0.8 * (1 - walking) - heading * 0.9;
  const knee = joint(hip, ankle, (122 * proportions.legs - 28) / 2, bend);
  const forward = Math.max(-1, Math.min(1, heading + bodyFacing * 1.3));
  const facing = side * (1 - Math.abs(forward)) + forward;
  // Laces and soles must show on white shoes too.
  const laces = brightness(colors.shoes) > 215 ? tint(colors.shoes, paint.ink, 0.28) : tint(colors.shoes, WHITE, 0.85);
  const cropped = outfit.bottom === "cropped";
  // Where rolled trousers end, on the same curve as the leg.
  const roll = 0.56;
  const thigh = mixPoint(hip, knee, roll);
  const cuff = mixPoint(thigh, mixPoint(knee, ankle, roll), roll);
  const fall = (Math.atan2(cuff.y - thigh.y, cuff.x - thigh.x) * 180) / Math.PI;
  const loose = 58 * proportions.limbs;
  return (
    <g>
      <Tube
        d={`M ${hip.x} ${hip.y} Q ${knee.x} ${knee.y} ${ankle.x} ${ankle.y}`} width={(cropped ? 36 : 42) * proportions.limbs}
        color={outfit.bottom === "trousers" ? colors.bottom : colors.skin} paint={paint}
      />
      {cropped ? (
        <g>
          <Tube d={`M ${hip.x} ${hip.y} Q ${thigh.x} ${thigh.y} ${cuff.x} ${cuff.y}`} width={loose} color={colors.bottom} paint={paint} />
          <g transform={`translate(${cuff.x} ${cuff.y}) rotate(${fall})`}>
            <rect x={6} y={-loose / 2 - 3} width={25} height={loose + 6} rx={11} fill={tint(colors.bottom, paint.ink, 0.2)} {...paint.outline} />
          </g>
        </g>
      ) : null}
      {/* A turning foot passes through a narrower front view instead of vanishing. */}
      <g transform={`translate(${foot.x} ${foot.y}) scale(${(facing < 0 ? -1 : 1) * Math.max(0.6, Math.abs(facing))} 1)`}>
        {outfit.shoes === "sandals" ? (
          <>
            <path d="M -24 -10 C -28 -44 -14 -58 12 -48 C 34 -38 62 -34 64 -10 Z" fill={colors.skin} {...paint.outline} />
            <path d="M 52 -14 L 52 -20 M 40 -14 L 40 -22" {...paint.stroke} strokeWidth={5} />
            <path d="M 2 -12 Q 14 -30 34 -27 Q 24 -40 10 -46" fill="none" stroke={colors.shoes} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M -32 -4 L 70 -4" stroke={colors.shoes} strokeWidth={15} strokeLinecap="round" />
          </>
        ) : (
          <>
            {outfit.shoes === "high-tops" ? (
              <>
                <path d="M -30 -10 C -34 -40 -32 -70 -30 -92 L 26 -92 C 26 -74 28 -60 34 -44 Z" fill={colors.shoes} {...paint.outline} />
                <path d="M -24 -78 L 20 -78" stroke={colors.trim} strokeWidth={9} />
                <path d="M 4 -64 L 20 -62 M 8 -54 L 24 -50" stroke={laces} strokeWidth={5} strokeLinecap="round" />
              </>
            ) : null}
            <path d="M -30 -4 C -36 -50 -8 -62 16 -50 C 34 -44 66 -44 68 -14 L 68 -4 Z" fill={colors.shoes} {...paint.outline} />
            <path d="M -32 -5 L 70 -5" stroke={laces} strokeWidth={11} />
            {paint.outline.strokeWidth > 0 ? <path d="M -34 1 L 72 1" {...paint.stroke} strokeWidth={7} /> : null}
            <path d="M 12 -44 L 22 -32 M 25 -43 L 34 -31" stroke={laces} strokeWidth={5} strokeLinecap="round" />
          </>
        )}
      </g>
    </g>
  );
};

/** Fabrics that also run over the sleeves. */
const printed = ({ outfit }: CharacterDesign) => outfit.pattern === "camo" || outfit.pattern === "print";

/** Torso, drawn from the hips at 0 up to the neck. */
const Torso = ({ design, paint, id, yaw, turn, camo }: { design: CharacterDesign; paint: Paint; id: string; yaw: number; turn: number; camo: string }) => {
  const { colors, proportions, outfit } = design;
  const [w, h, b] = [proportions.bodyWidth, proportions.bodyHeight, proportions.belly * 34];
  // A body is about 0.7 times as deep as it is wide, and a belly sticks out in front.
  const slim = Math.hypot(Math.cos(yaw), 0.71 * Math.sin(yaw));
  const [bR, bL] = [b * (1 + Math.max(0, Math.sin(yaw)) * 0.8) * (yaw < 0 ? 1 + Math.sin(yaw) * 0.9 : 1), b * (1 + Math.max(0, -Math.sin(yaw)) * 0.8) * (yaw > 0 ? 1 - Math.sin(yaw) * 0.9 : 1)];
  // What is sewn on travels round the body. What reaches across the whole of it stays.
  const onBody = (x: number) => (Math.abs(x) > 142 * w ? x : around(x, 124 * w, yaw).x * (0.3 + 0.7 * slim));
  const fit = (d: string) => bend(stretch(d, w, h), onBody);
  /** A collar runs round the neck: its ends stay, its middle turns. */
  const collar = (d: string) => bend(stretch(d, w, 1), (x) => x * slim + Math.sin(yaw) * 46 * w * Math.max(0, 1 - (x / (104 * w)) ** 2));
  const d = stretch(`M -72 -206 C -116 -182 ${-130 - bL} ${-83 + b} ${-124 - bL * 0.35} 0 Q 0 32 ${124 + bR * 0.35} 0 C ${130 + bR} ${-83 + b} 116 -182 72 -206 Z`, w * slim, h);
  const dark = tint(colors.top, paint.ink, 0.24);
  // Details follow the head a little, which reads as the chest turning.
  const x = turn * 20 * Math.cos(yaw);
  const badge = (outfit.pattern === "hoodie" ? x : outfit.pattern === "varsity" ? x + 78 : x + 52) * w;
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      <path d={d} fill={colors.top} />
      <g clipPath={`url(#${id})`}>
        {printed(design) ? <rect x={-220 * w} y={-240 * h} width={440 * w} height={300 * h} fill={`url(#${camo})`} /> : null}
        {outfit.pattern === "stripe" ? <path d={fit("M -200 -104 Q 0 -68 200 -104 L 200 -68 Q 0 -32 -200 -68 Z")} fill={colors.trim} /> : null}
        {outfit.pattern === "buttons" ? (
          <>
            <path d={fit(`M ${x - 34} -230 L ${x * 1.2} -120 L ${x + 34} -230 Z`)} fill={WHITE} {...paint.outline} strokeWidth={paint.outline.strokeWidth * 0.8} />
            <path d={fit(`M ${x * 1.2} -120 L ${x * 1.2} 40`)} {...paint.stroke} strokeWidth={6} />
            {[-92, -56, -20].map((y) => <circle key={y} cx={onBody((x * 1.2 + 20) * w)} cy={y * h} r={9} fill={colors.trim} {...paint.outline} strokeWidth={paint.outline.strokeWidth * 0.6} />)}
          </>
        ) : null}
        {outfit.pattern === "tie" ? (
          <path d={fit(`M ${x - 13} -196 L ${x + 13} -196 L ${x * 1.1 + 22} -82 L ${x * 1.1} -54 L ${x * 1.1 - 22} -82 Z`)} fill={colors.trim} {...paint.outline} />
        ) : null}
        {outfit.sleeves === "long" ? <path d={fit("M -200 -24 Q 0 10 200 -24 L 200 60 L -200 60 Z")} fill={dark} /> : null}
        {outfit.pattern === "varsity" ? (
          <>
            <path d={fit("M -200 -34 Q 0 0 200 -34 L 200 -24 Q 0 10 -200 -24 Z")} fill={colors.trim} />
            <path d={fit(`M ${x - 44} -230 C ${x - 34} -150 ${x - 40} -70 ${x - 48} 60 L ${x + 48} 60 C ${x + 40} -70 ${x + 34} -150 ${x + 44} -230 Z`)} fill={WHITE} {...paint.outline} />
            {[-142, -102, -62].map((y) => <circle key={y} cx={onBody((x - 54) * w)} cy={y * h} r={6} fill={colors.trim} />)}
            <path d={fit(`M ${x - 100} -78 L ${x - 78} -38 M ${x + 100} -78 L ${x + 78} -38`)} stroke={colors.trim} strokeWidth={8} strokeLinecap="round" />
          </>
        ) : null}
        {outfit.pattern === "suit" ? (
          <>
            <path d={fit(`M ${x - 46} -230 L ${x * 1.2} -70 L ${x + 46} -230 Z`)} fill={WHITE} {...paint.outline} />
            <path d={fit(`M ${x - 12} -196 L ${x + 12} -196 L ${x * 1.1 + 17} -120 L ${x * 1.2} -84 L ${x * 1.1 - 17} -120 Z`)} fill={colors.trim} {...paint.outline} strokeWidth={paint.outline.strokeWidth * 0.8} />
            {[-1, 1].map((side) => (
              <path key={side} d={fit(`M ${x + side * 44} -232 L ${x + side * 84} -166 L ${x + side * 62} -148 L ${x + side * 70} -130 L ${x * 1.2} -62 Z`)} fill={dark} {...paint.outline} />
            ))}
            <path d={fit(`M ${x * 1.2} -62 L ${x * 1.2} 40`)} {...paint.stroke} strokeWidth={6} />
            <circle cx={onBody((x * 1.2 + 18) * w)} cy={-40 * h} r={7} fill={colors.trim} />
            <path d={fit(`M ${x + 72} -112 L ${x + 80} -130 L ${x + 88} -116 L ${x + 97} -126 L ${x + 100} -108 Z`)} fill={colors.trim} />
          </>
        ) : null}
        {outfit.pattern === "hoodie" ? (
          <>
            <path d={fit(`M ${x - 46} -230 C ${x - 40} -150 ${x - 48} -70 ${x - 56} 60 L ${x + 56} 60 C ${x + 48} -70 ${x + 40} -150 ${x + 46} -230 Z`)} fill={colors.trim} {...paint.outline} />
            <path d={fit(`M ${x - 92} -74 L ${x - 74} -34 M ${x + 92} -74 L ${x + 74} -34`)} {...paint.stroke} strokeWidth={6} />
          </>
        ) : null}
        {outfit.pattern === "apron" ? (
          <>
            <path d={fit(`M ${x - 62} -240 L ${x - 62} -150 Q ${x - 70} -110 -150 -96 L -190 70 L 190 70 L 150 -96 Q ${x + 70} -110 ${x + 62} -150 L ${x + 62} -240`)} fill={colors.trim} {...paint.outline} />
            <path d={fit(`M ${x - 44} -62 L ${x + 44} -62 L ${x + 38} -14 Q ${x} 0 ${x - 38} -14 Z`)} fill={tint(colors.trim, WHITE, 0.25)} {...paint.outline} strokeWidth={paint.outline.strokeWidth * 0.7} />
          </>
        ) : null}
      </g>
      {outfit.badge ? (
        <g transform={`translate(${onBody(badge)} ${(outfit.pattern === "hoodie" ? -108 : -138) * h}) scale(${Math.max(0.2, around(badge, 124 * w, yaw).squeeze)} 1)`}>
          <text textAnchor="middle" fontSize={34} fontWeight={800} fontFamily="monospace" fill={WHITE}>{outfit.badge}</text>
        </g>
      ) : null}
      <path d={d} fill="none" {...paint.outline} />
      {outfit.chain ? (
        <g fill="none" strokeLinecap="round">
          {[[paint.ink, 15], ["#F4B942", 8]].map(([color, width]) => (
            <path key={width} d={fit(`M ${x - 42} -204 Q ${x - 24} -146 ${x} -138 Q ${x + 24} -146 ${x + 42} -204`)} stroke={String(color)} strokeWidth={Number(width)} />
          ))}
          <circle cx={onBody(x * w)} cy={-124 * h} r={13} fill="#F4B942" stroke={paint.ink} strokeWidth={5} />
        </g>
      ) : null}
      <g transform={`translate(0 ${-216 * h})`}>
        {outfit.pattern === "hoodie" ? (
          <>
            {/* The hood lies round the neck, with its cords hanging down. */}
            <path d={collar(`M -104 8 C -104 -44 -60 -58 0 -58 C 60 -58 104 -44 104 8 C 100 34 72 40 ${x + 40} 62 C 44 24 30 14 0 14 C -30 14 -44 24 ${x - 40} 62 C -72 40 -100 34 -104 8 Z`)} fill={dark} {...paint.outline} />
            <path d={collar(`M ${x - 46} 50 L ${x - 50} 98 M ${x + 46} 50 L ${x + 50} 90`)} fill="none" stroke={WHITE} strokeWidth={7} strokeLinecap="round" />
          </>
        ) : null}
        {outfit.collar === "turtleneck" ? <rect x={-66 * w * slim + Math.sin(yaw) * 8} y={-24} width={132 * w * slim} height={48} rx={22} fill={dark} {...paint.outline} /> : null}
        {outfit.collar === "crew" ? <path d={collar("M -66 2 Q 0 46 66 2 L 56 -20 Q 0 12 -56 -20 Z")} fill={dark} {...paint.outline} /> : null}
        {outfit.collar === "shirt" ? (
          <path d={collar(`M -62 -12 L ${x - 48} 40 L ${x} 14 L ${x + 48} 40 L 62 -12 Z`)} fill={WHITE} {...paint.outline} />
        ) : null}
      </g>
    </g>
  );
};

export interface RigProps {
  design: CharacterDesign;
  pose: Pose;
  /** How far the hair trails behind, in degrees. */
  hair: number;
  /** How flat the hair is pressed, from 0 to 1. Negative lifts it. */
  press: number;
  /** Outline width. */
  outline: number;
  id: string;
  holding: { left?: ReactNode | Thing; right?: ReactNode | Thing };
  /** Seconds, for things that move by themselves. */
  time?: number;
  /** Degrees each hand trails behind, and what it holds swings. */
  trail?: { left: number; right: number; swingLeft: number; swingRight: number };
}

const STILL = { left: 0, right: 0, swingLeft: 0, swingRight: 0 };

/** Draws one pose of one design. Holds no timing: `Character` decides the pose. */
export const Rig = ({ design, pose, hair, press, outline, id, holding, trail = STILL, time = 0 }: RigProps) => {
  const paint = paintOf(design.colors.ink, outline);
  const { proportions, outfit, colors } = design;
  const { body, hip, yaw, neck, shoulder } = jointsOf(pose, design);
  const [ahead, across] = [Math.sin(yaw), Math.cos(yaw)];
  /** A hand seen straight on, brought round with the body. Raised hands are further in front of it. */
  const turnHand = ({ x, y }: Point): Point => {
    const raised = Math.min(1, Math.max(0, (-y + body.hip + 10) / 130));
    const turned = Math.min(1, Math.abs(ahead) * 1.8);
    // Arms that hang stay close to the shoulders, and almost straight.
    return { x: x * across * (1 - 0.34 * turned * (1 - raised)) + (12 + 124 * raised) * ahead * proportions.arms, y: y + 20 * turned * (1 - raised) };
  };
  const scaleY = 1 + pose.squash;
  const camo = `${id}-camo`;
  const limbs = [
    { side: -1, hand: pose.handL, shape: pose.shapeL, held: holding.left, reach: pose.reachL, target: pose.targetL, tilt: pose.tiltL, aim: pose.aimL, drag: trail.left, swing: trail.swingLeft },
    { side: 1, hand: pose.handR, shape: pose.shapeR, held: holding.right, reach: pose.reachR, target: pose.targetR, tilt: pose.tiltR, aim: pose.aimR, drag: trail.right, swing: trail.swingRight },
  ];
  // The arm on the far side is drawn first.
  const ordered = yaw > 0 ? limbs.toReversed() : limbs;
  const arms = (front: boolean) =>
    ordered.map(({ side, hand, shape, held, reach, target, tilt, aim, drag, swing }) => (
      <Arm
        key={side} side={side} shape={shape} front={front} holding={held} reach={body.reach} design={design} paint={paint} camo={camo}
        yaw={yaw} exact={reach} drag={drag} swing={swing}
        shoulder={shoulder(side)} tilt={tilt} aim={aim} time={time}
        tucked={reach < 0.2 && Math.abs(yaw) > 0.4 && Math.sign(yaw) === side && hand.y > -200}
        hand={mixPoint(turnHand(placeHand(hand, design, body)), target, reach)}
      />
    ));
  // Hips turn with the walk, which brings the legs together.
  const hips = body.hipX * Math.min(1 - 0.6 * Math.abs(pose.heading), 0.35 + 0.65 * across);
  // The leg on the far side is drawn first.
  const feet = [[-1, pose.footL], [1, pose.footR]] as const;
  return (
    <g transform={`translate(${pose.x} ${pose.y}) scale(${1 / scaleY} ${scaleY})`}>
      {outfit.pattern === "camo" ? (
        <pattern id={camo} width={240} height={200} patternUnits="userSpaceOnUse" x={-70} y={-20}>
          <path d="M 6 22 L 30 8 L 62 14 L 78 4 L 112 16 L 104 32 L 76 34 L 66 50 L 88 62 L 70 74 L 44 62 L 30 68 L 14 52 L 24 38 Z M 140 70 L 168 56 L 190 66 L 226 60 L 232 78 L 204 88 L 196 108 L 166 104 L 150 118 L 128 108 L 144 92 Z M 34 130 L 64 120 L 82 132 L 108 130 L 104 148 L 76 156 L 70 176 L 42 178 L 20 164 L 38 150 Z" fill={tint(colors.top, colors.ink, 0.26)} stroke={tint(colors.top, colors.ink, 0.26)} strokeWidth={8} strokeLinejoin="round" />
          <path d="M 134 14 L 166 8 L 184 20 L 216 14 L 222 34 L 192 42 L 172 36 L 150 44 L 130 32 Z M 12 92 L 44 84 L 70 94 L 102 86 L 108 104 L 78 112 L 50 108 L 26 114 Z M 136 144 L 164 134 L 186 142 L 224 132 L 220 156 L 190 162 L 182 182 L 150 180 L 130 166 Z" fill={tint(colors.top, WHITE, 0.2)} stroke={tint(colors.top, WHITE, 0.2)} strokeWidth={8} strokeLinejoin="round" />
        </pattern>
      ) : null}
      {outfit.pattern === "print" ? (
        <pattern id={camo} width={104} height={104} patternUnits="userSpaceOnUse" x={-52} y={-16}>
          <path d="M 52 6 L 98 52 L 52 98 L 6 52 Z" fill={colors.trim} />
          <path d="M 52 28 L 76 52 L 52 76 L 28 52 Z" fill={tint(colors.top, colors.ink, 0.45)} />
          <circle cx={52} cy={52} r={8} fill={WHITE} />
          <path d="M 0 -16 L 16 0 L 0 16 L -16 0 Z M 104 -16 L 120 0 L 104 16 L 88 0 Z M 0 88 L 16 104 L 0 120 L -16 104 Z M 104 88 L 120 104 L 104 120 L 88 104 Z" fill={WHITE} />
        </pattern>
      ) : null}
      {arms(false)}
      {(pose.heading + pose.facing < 0 ? feet : feet.toReversed()).map(([side, foot]) => (
        <Leg key={side} side={side} foot={{ x: foot.x * (Math.abs(pose.heading) + (1 - Math.abs(pose.heading)) * (0.3 + 0.7 * across)), y: foot.y }} bodyFacing={pose.facing * (1 - Math.abs(pose.heading))} hip={{ x: hip.x + side * hips, y: hip.y - 8 }} heading={pose.heading} design={design} paint={paint} />
      ))}
      <g transform={`rotate(${pose.lean} ${hip.x} ${hip.y}) translate(${hip.x} ${hip.y})`}>
        {outfit.bottom === "skirt" ? (
          <path d={stretch("M -118 -20 L 118 -20 L 150 52 Q 0 76 -150 52 Z", proportions.bodyWidth * Math.hypot(across, 0.76 * ahead), 0.4 + 0.6 * proportions.legs)} fill={colors.bottom} {...paint.outline} />
        ) : null}
        <Torso design={design} paint={paint} id={`${id}-b`} yaw={yaw} turn={pose.turn} camo={camo} />
      </g>
      <g transform={`translate(${neck.x} ${neck.y}) rotate(${pose.lean * 0.5 + pose.headTilt}) scale(${proportions.head}) translate(0 ${-4 - 124 * proportions.headHeight})`}>
        <Head pose={pose} hair={hair} press={press} id={id} design={design} paint={paintOf(colors.ink, outline / proportions.head)} />
      </g>
      {arms(true)}
    </g>
  );
};
