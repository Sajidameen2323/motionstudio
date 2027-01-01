import type { ReactNode } from "react";
import { tint } from "../core/color";
import type { CharacterDesign } from "./design";
import { Foot } from "./foot";
import { Head } from "./head";
import { paintOf, stretch, type Paint } from "./paint";
import { mixPoint, type Aim, type HandShape, type Point, type Pose } from "./pose";
import { type Bend, bendArm, bendLeg, besideHead, limbsOf } from "./limbs";
import type { Thing } from "./doing";
import { HandAt } from "./hands";
import { NaturalRig } from "./natural/rig";
import { around, bend } from "./turn";

const WHITE = "#FFFDF7";

/** A tube with an outline: the same curve drawn twice. */
const Tube = ({ d, width, color, paint }: { d: string; width: number; color: string; paint: Paint }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={paint.outline.stroke} strokeWidth={width + paint.outline.strokeWidth * 2} />
    <path d={d} stroke={color} strokeWidth={width} />
  </g>
);

export interface ArmProps {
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
  /** Where the elbow is while the arm moves. */
  bend?: Bend | undefined;
}

/**
 * The whole arm is drawn behind the body, and the forearm and hand again in front of it. The shoulder
 * then needs no visible join, and a hand can still reach the face.
 */
const Arm = ({ tucked, front, ...arm }: ArmProps) =>
  front ? (tucked ? null : <ArmPart {...arm} front tucked={false} />) : <><ArmPart {...arm} front={false} tucked={tucked} />{tucked ? <ArmPart {...arm} front tucked /> : null}</>;

const ArmPart = ({ shoulder, hand, side, shape, front, reach, yaw, exact, drag, swing, design, paint, holding, camo, tilt, aim, time, tucked, bend }: ArmProps) => {
  const palmSize = 0.4 + 0.6 * design.proportions.limbs;
  const { control, end, aside, near } = bendArm({ shoulder, hand, side, reach, yaw, exact, design, ...(bend === undefined ? {} : { bend }) });
  // A hand in front of the body brings its forearm along. Beside the body only the cuff and hand are
  // in front, so a hanging sleeve tucks behind without a visible join.
  const { bodyWidth, belly } = design.proportions;
  const beside = Math.min(1, Math.max(0, (Math.abs(end.x) - 124 * (bodyWidth + belly * 0.18) * Math.hypot(Math.cos(yaw), 0.71 * Math.sin(yaw))) / 20));
  // Stretched up to the own forehead, an arm is in front of the head from the shoulder on.
  const up = near && !tucked && shoulder.y - end.y > reach * 0.7 && Math.hypot(end.x - shoulder.x, end.y - shoulder.y) > reach * 0.85;
  const whole = (near && aside > 0.35) || up;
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
        <HandAt {...{ side, shape, angle, aside, exact, drag, swing, tilt, aim, time, holding, design, paint, cuff }} shoulder={shoulder} hand={hand} elbow={control} wrist={end} />
      </g>
    </g>
  );
};

export interface LegProps { hip: Point; foot: Point; side: number; heading: number; bodyFacing: number; design: CharacterDesign; paint: Paint }
const Leg = ({ hip, foot, side, heading, bodyFacing, design, paint }: LegProps) => {
  const { proportions, colors, outfit } = design;
  const { ankle, knee, forward } = bendLeg({ hip, foot, side, heading, bodyFacing, design });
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
      <Foot {...{ foot, side, forward, design, paint }} />
    </g>
  );
};

/** Fabrics that also run over the sleeves. */
const printed = ({ outfit }: CharacterDesign) => outfit.pattern === "camo" || outfit.pattern === "print";

/** What is printed on a top or sewn to it: stripes, ties, zips, aprons. `fit` lays a drawing of the front on the body. */
export const TopDetails = ({ design, paint, fit, onBody, x, dark }: { design: CharacterDesign; paint: Paint; fit: (d: string) => string; onBody: (x: number) => number; x: number; dark: string }) => {
  const { colors, outfit, proportions: { bodyWidth: w, bodyHeight: h } } = design;
  return (
    <>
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
    </>
  );
};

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
        <TopDetails {...{ design, paint, fit, onBody, x, dark }} />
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
  /** Between legs and arms, in drawing units of the character's place. */
  table?: ReactNode;
  /** Seconds, for things that move by themselves. */
  time?: number;
  /** Degrees each hand trails behind, and what it holds swings. */
  trail?: { left: number; right: number; swingLeft: number; swingRight: number };
}

const STILL = { left: 0, right: 0, swingLeft: 0, swingRight: 0 };

/** Fabrics as patterns that the parts of the body fill themselves with. */
export const ClothPatterns = ({ design: { colors, outfit }, id: camo }: { design: CharacterDesign; id: string }) => (
  <>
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
  </>
);

/** Draws one pose of one design. Holds no timing: `Character` decides the pose. */
export const Rig = (props: RigProps) => (props.design.build === "natural" ? <NaturalRig {...props} /> : <ClassicRig {...props} />);

const ClassicRig = ({ design, pose, hair, press, outline, id, holding, trail = STILL, time = 0 }: RigProps) => {
  const paint = paintOf(design.colors.ink, outline);
  const { proportions, outfit, colors } = design;
  const { joints, arms: placed, legs } = limbsOf(pose, design);
  const { body, onBody, yaw, onHead } = joints;
  const [ahead, across] = [Math.sin(yaw), Math.cos(yaw)];
  const scaleY = 1 + pose.squash;
  const camo = `${id}-camo`;
  const limbs = [
    { ...placed[0], shape: pose.shapeL, held: holding.left, tilt: pose.tiltL, aim: pose.aimL, drag: trail.left, swing: trail.swingLeft },
    { ...placed[1], shape: pose.shapeR, held: holding.right, tilt: pose.tiltR, aim: pose.aimR, drag: trail.right, swing: trail.swingRight },
  ];
  // The arm on the far side is drawn first.
  const ordered = yaw > 0 ? limbs.toReversed() : limbs;
  const arms = (front: boolean) =>
    ordered.map(({ held, ...arm }) => (
      <Arm key={arm.side} {...arm} tucked={arm.tucked || besideHead(arm, joints, design)} front={front} holding={held} reach={body.reach} design={design} paint={paint} camo={camo} yaw={yaw} time={time} />
    ));
  return (
    <g transform={`translate(${pose.x} ${pose.y}) scale(${1 / scaleY} ${scaleY})`}>
      <ClothPatterns design={design} id={camo} />
      {arms(false)}
      {/* The leg on the far side is drawn first. */}
      {(pose.heading + pose.facing < 0 ? legs : legs.toReversed()).map((leg) => (
        <Leg key={leg.side} {...leg} design={design} paint={paint} />
      ))}
      <g transform={onBody}>
        {outfit.bottom === "skirt" ? (
          <path d={stretch("M -118 -20 L 118 -20 L 150 52 Q 0 76 -150 52 Z", proportions.bodyWidth * Math.hypot(across, 0.76 * ahead), 0.4 + 0.6 * proportions.legs)} fill={colors.bottom} {...paint.outline} />
        ) : null}
        <Torso design={design} paint={paint} id={`${id}-b`} yaw={yaw} turn={pose.turn} camo={camo} />
      </g>
      <g transform={onHead}>
        <Head pose={pose} hair={hair} press={press} id={id} design={design} paint={paintOf(colors.ink, outline / proportions.head)} />
      </g>
      {arms(true)}
    </g>
  );
};
