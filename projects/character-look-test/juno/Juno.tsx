import { useId, type ReactNode } from "react";
import type { HandShape, Point, Pose } from "./pose";

const INK = "#2B1B3D";
const SKIN = "#C67C52";
const SKIN_DARK = "#A35F3B";
const SWEATER = "#3BCEAC";
const SWEATER_DARK = "#27A98B";
const HAIR = "#5B1A7A";
const HAIR_LIGHT = "#7F35A3";
const TROUSERS = "#43386B";
const SHOE = "#EE4266";
const LINE = 9;

const ink = { stroke: INK, strokeWidth: LINE, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const turnAround = (p: Point, pivot: Point, degrees: number): Point => {
  const a = (degrees * Math.PI) / 180;
  const [dx, dy] = [p.x - pivot.x, p.y - pivot.y];
  return { x: pivot.x + dx * Math.cos(a) - dy * Math.sin(a), y: pivot.y + dx * Math.sin(a) + dy * Math.cos(a) };
};

/** Two equal bones. Returns the middle joint. `flip` is which way it bends, from -1 to 1. */
const joint = (a: Point, b: Point, bone: number, flip: number): Point => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const distance = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.sqrt(Math.max(0, bone * bone - (distance / 2) ** 2)) * flip;
  return { x: (a.x + b.x) / 2 + (dy / distance) * bend, y: (a.y + b.y) / 2 - (dx / distance) * bend };
};

/** A tube with an outline: the same curve drawn twice. */
const Tube = ({ d, width, color }: { d: string; width: number; color: string }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={INK} strokeWidth={width + LINE * 2} />
    <path d={d} stroke={color} strokeWidth={width} />
  </g>
);

const FINGERS: Record<HandShape, string[]> = {
  relaxed: ["M 4 -6 L 27 -5", "M 4 6 L 25 8"],
  open: ["M 0 0 L 36 -25", "M 0 0 L 46 -3", "M 0 0 L 37 20"],
  fist: [],
  point: ["M 0 -4 L 50 -6"],
};
const THUMB: Record<HandShape, string> = {
  relaxed: "M 0 -4 L 14 -25", open: "M -4 -4 L 4 -40", fist: "M 2 -8 L 17 -19", point: "M 0 -6 L 10 -29",
};

/** Points along +x. `side` mirrors it, so thumbs stay on the inside. */
const Hand = ({ at, angle, side, shape }: { at: Point; angle: number; side: number; shape: HandShape }) => {
  const d = [...FINGERS[shape], THUMB[shape]].join(" ");
  const palm = shape === "fist" || shape === "point" ? 27 : 24;
  return (
    <g transform={`translate(${at.x} ${at.y}) rotate(${angle}) scale(1 ${side})`} strokeLinecap="round" fill="none">
      <path d={d} stroke={INK} strokeWidth={17 + LINE * 2} />
      <circle r={palm} fill={SKIN} stroke={INK} strokeWidth={LINE * 2} />
      <path d={d} stroke={SKIN} strokeWidth={17} />
      <circle r={palm} fill={SKIN} />
      {shape === "fist" || shape === "point" ? (
        <path d="M 15 2 L 24 3 M 13 13 L 20 15" stroke={SKIN_DARK} strokeWidth={5} />
      ) : null}
    </g>
  );
};

/**
 * The whole arm is drawn behind the body, and the forearm and hand again in front of it. The shoulder
 * then needs no visible join, and a hand can still reach the face.
 */
const Arm = ({ shoulder, hand, side, shape, front }: {
  shoulder: Point; hand: Point; side: number; shape: HandShape; front: boolean;
}) => {
  const reach = 212;
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  const shorten = Math.min(1, reach / Math.max(1, Math.hypot(dx, dy)));
  const end = { x: shoulder.x + dx * shorten, y: shoulder.y + dy * shorten };
  // Elbows point outwards. Passing shoulder height the arm goes through straight, so it never snaps.
  const flip = side * Math.min(1, Math.max(-1, (dy + 10) / 50));
  const middle = joint(shoulder, end, reach / 2, flip);
  const control = { x: middle.x * 1.6 - (shoulder.x + end.x) * 0.3, y: middle.y * 1.6 - (shoulder.y + end.y) * 0.3 };
  const half = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const inner = half(control, end);
  const start = half(half(shoulder, control), inner);
  const angle = (Math.atan2(end.y - control.y, end.x - control.x) * 180) / Math.PI;
  if (!front) {
    return <Tube d={`M ${shoulder.x} ${shoulder.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`} width={44} color={SWEATER} />;
  }
  const gap = Math.max(1, Math.hypot(inner.x - start.x, inner.y - start.y));
  const back = { x: ((inner.x - start.x) / gap) * 3, y: ((inner.y - start.y) / gap) * 3 };
  const d = `M ${start.x} ${start.y} Q ${inner.x} ${inner.y} ${end.x} ${end.y}`;
  return (
    <g>
      <path d={d} fill="none" stroke={INK} strokeWidth={44 + LINE * 2} />
      {/* Starts a little earlier than the outline, to cover the seam between the two halves. */}
      <path d={`M ${start.x - back.x} ${start.y - back.y} L ${d.slice(2)}`} fill="none" stroke={SWEATER} strokeWidth={44.5} />
      <g transform={`translate(${end.x} ${end.y}) rotate(${angle})`}>
        <Hand at={{ x: 34, y: 0 }} angle={0} side={side} shape={shape} />
        <rect x={-9} y={-28} width={24} height={56} rx={9} fill={SWEATER_DARK} {...ink} />
      </g>
    </g>
  );
};

const Leg = ({ hip, foot, side }: { hip: Point; foot: Point; side: number }) => {
  const ankle = { x: foot.x, y: foot.y - 44 };
  const knee = joint(hip, ankle, 47, side * 0.8);
  return (
    <g>
      <Tube d={`M ${hip.x} ${hip.y} Q ${knee.x} ${knee.y} ${ankle.x} ${ankle.y}`} width={42} color={TROUSERS} />
      <g transform={`translate(${foot.x} ${foot.y}) scale(${side} 1)`}>
        <path d="M -30 -4 C -36 -50 -8 -62 16 -50 C 34 -44 66 -44 68 -14 L 68 -4 Z" fill={SHOE} {...ink} />
        <path d="M -32 -5 L 70 -5" stroke="#FFF8E7" strokeWidth={11} />
        <path d="M -34 1 L 72 1" {...ink} strokeWidth={7} />
        <path d="M 12 -44 L 22 -32 M 25 -43 L 34 -31" {...ink} strokeWidth={5} stroke="#FFF8E7" />
      </g>
    </g>
  );
};

const Eye = ({ x, y, rx, lid, cheek, look, id }: {
  x: number; y: number; rx: number; lid: number; cheek: number; look: Point; id: string;
}) => {
  const ry = 41 * Math.max(1, lid);
  const open = Math.min(1, lid);
  const top = -ry + (1 - open) * ry * 1.65;
  const bottom = ry - cheek * ry * 0.62;
  if (bottom - top < 12) {
    const bow = cheek > 0.4 ? -24 : 16;
    return <path d={`M ${x - rx} ${y + 6} Q ${x} ${y + 6 + bow} ${x + rx} ${y + 6}`} fill="none" {...ink} />;
  }
  const lidCurve = 10 * (1 - open);
  // The visible part of the eyeball, between the two lids.
  const edge = (h: number) => rx * Math.sqrt(Math.max(0, 1 - (h / ry) ** 2));
  const clip = `M ${-rx - 9} ${top} Q 0 ${top - lidCurve} ${rx + 9} ${top} L ${rx + 9} ${bottom} Q 0 ${bottom - cheek * 20} ${-rx - 9} ${bottom} Z`;
  const pupil = { x: look.x * rx * 0.42, y: look.y * ry * 0.42 + (top + bottom) * 0.18 };
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={id}><path d={clip} /></clipPath>
      <clipPath id={`${id}-ball`}><ellipse rx={rx} ry={ry} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <ellipse rx={rx} ry={ry} fill="#FFFDF7" />
        <g clipPath={`url(#${id}-ball)`}>
          <ellipse cx={pupil.x} cy={pupil.y} rx={18} ry={20 - (lid > 1.15 ? 5 : 0)} fill={INK} />
          <circle cx={pupil.x + 6} cy={pupil.y - 8} r={lid > 1.15 ? 5 : 6.5} fill="#FFFDF7" />
        </g>
        <ellipse rx={rx} ry={ry} fill="none" {...ink} strokeWidth={7} />
      </g>
      {open < 0.98 ? <path d={`M ${-edge(top) - 5} ${top} Q 0 ${top - lidCurve} ${edge(top) + 5} ${top}`} fill="none" {...ink} /> : null}
      {cheek > 0.05 ? <path d={`M ${-edge(bottom) - 2} ${bottom} Q 0 ${bottom - cheek * 20} ${edge(bottom) + 2} ${bottom}`} fill="none" {...ink} strokeWidth={7} /> : null}
    </g>
  );
};

const Mouth = ({ pose, id }: { pose: Pose; id: string }) => {
  const { mouthWidth: w, mouthOpen: open, smile } = pose;
  const corner = -smile * 15;
  const upper = smile * 11 - open * 0.12;
  if (open < 3) {
    return <path d={`M ${-w} ${corner} Q 0 ${smile * 24} ${w} ${corner * (1 - pose.mouthShift * 0.03)}`} fill="none" {...ink} />;
  }
  const lower = upper + open * 1.75;
  const round = open * 0.55 * (1 - Math.max(0, smile) * 0.75);
  const d = `M ${-w} ${corner} Q 0 ${upper} ${w} ${corner} C ${w + round} ${corner + open * 0.75} ${w * 0.55} ${lower * 0.82} 0 ${lower * 0.82} C ${-w * 0.55} ${lower * 0.82} ${-w - round} ${corner + open * 0.75} ${-w} ${corner} Z`;
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      <path d={d} fill="#5A1230" />
      <g clipPath={`url(#${id})`}>
        {open > 12 ? <ellipse cy={lower * 0.92} rx={w * 0.7} ry={open * 0.62} fill="#F0718A" /> : null}
        {smile > 0.3 ? <path d={`M ${-w} ${corner - 8} Q 0 ${upper - 8} ${w} ${corner - 8} L ${w} ${corner + 8} Q 0 ${upper + 17} ${-w} ${corner + 8} Z`} fill="#FFFDF7" /> : null}
      </g>
      <path d={d} fill="none" {...ink} />
    </g>
  );
};

const Head = ({ pose, hair, press, id }: { pose: Pose; hair: number; press: number; id: string }) => {
  const fx = pose.turn * 40;
  const fy = pose.nod * 22;
  // The far eye narrows as the head turns away.
  const eyeL = 33 - Math.max(0, -pose.turn) * 9;
  const eyeR = 33 - Math.max(0, pose.turn) * 9;
  const spread = 50 - Math.abs(pose.turn) * 5;
  const brow = (side: number, lift: number) => {
    const x = side * spread + fx;
    const y = -58 + fy - lift;
    // A positive angle lowers the inner ends: anger. A negative one raises them: worry.
    const inner = pose.browAngle * 0.9;
    const [left, right] = side < 0 ? [-inner, inner] : [inner, -inner];
    return `M ${x - 31} ${y + left + 4} Q ${x} ${y - 13} ${x + 31} ${y + right + 4}`;
  };
  const sway = `translate(0 -50) skewX(${-hair}) scale(${1 + press * 0.12} ${1 - press * 0.45}) translate(0 50)`;
  return (
    <g>
      <g transform={sway}>
        <path d="M -150 60 C -205 -30 -180 -160 -60 -190 C 60 -215 180 -150 172 -20 C 170 30 160 55 146 68 Z" fill={HAIR} {...ink} />
      </g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 139 - fx * 0.5} ${18 - fy * 0.5})`}>
          <ellipse rx={27} ry={31} fill={SKIN} {...ink} />
          <path d={`M ${side * 8} -11 Q ${-side * 8} 0 ${side * 5} 12`} fill="none" stroke={SKIN_DARK} strokeWidth={6} strokeLinecap="round" />
        </g>
      ))}
      <path
        d="M 0 -135 C 92 -135 141 -80 141 -4 C 141 78 92 124 0 124 C -92 124 -141 78 -141 -4 C -141 -80 -92 -135 0 -135 Z"
        fill={SKIN} {...ink}
      />
      <g transform={`translate(${fx} ${fy})`} fill={SKIN_DARK} opacity={0.75}>
        {[[-92, 44], [-78, 56], [-97, 62], [84, 44], [70, 56], [88, 62]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={4.2} />)}
      </g>
      <Eye x={-spread + fx} y={4 + fy} rx={eyeL} lid={pose.lidL} cheek={pose.cheek} look={{ x: pose.lookX, y: pose.lookY }} id={`${id}-l`} />
      <Eye x={spread + fx} y={4 + fy} rx={eyeR} lid={pose.lidR} cheek={pose.cheek} look={{ x: pose.lookX, y: pose.lookY }} id={`${id}-r`} />
      <path d={`M ${fx * 1.5 - 13} ${42 + fy * 1.2} Q ${fx * 1.5} ${58 + fy * 1.2} ${fx * 1.5 + 13} ${42 + fy * 1.2}`} fill="none" {...ink} strokeWidth={8} />
      <g transform={`translate(${fx * 1.15 + pose.mouthShift} ${76 + fy * 1.1})`}><Mouth pose={pose} id={`${id}-m`} /></g>
      <path d={brow(-1, pose.browL)} fill="none" stroke={HAIR} strokeWidth={17} strokeLinecap="round" />
      <path d={brow(1, pose.browR)} fill="none" stroke={HAIR} strokeWidth={17} strokeLinecap="round" />
      <g transform={sway}>
        {/* Pencil, tucked behind the wave. */}
        <g transform={`translate(-104 -186) rotate(${-40 + hair * 0.8})`}>
          <path d="M -15 60 L -15 -56 L 0 -90 L 15 -56 L 15 60 Z" fill="#FF8C42" {...ink} />
          <path d="M -15 -56 L 0 -90 L 15 -56 Z" fill="#FFE3C2" {...ink} />
          <path d="M -5 -78 L 0 -90 L 5 -78 Z" fill={INK} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        </g>
        <path
          d="M -151 12 C -190 -86 -150 -190 -52 -198 C 0 -262 132 -276 188 -206 C 226 -156 196 -96 146 -104 C 164 -76 160 -30 148 8 C 142 -50 124 -92 74 -112 C 12 -94 -62 -98 -104 -108 C -132 -78 -146 -30 -151 12 Z"
          fill={HAIR} {...ink}
        />
        <path d="M -118 -126 C -96 -160 -64 -170 -30 -168 C 20 -214 100 -230 150 -192" fill="none" stroke={HAIR_LIGHT} strokeWidth={15} strokeLinecap="round" />
        <path d="M 146 -104 C 124 -108 112 -124 118 -142" fill="none" {...ink} />
        <path d="M -56 -104 C -38 -130 -8 -144 26 -142" fill="none" {...ink} strokeWidth={7} />
      </g>
    </g>
  );
};

export interface JunoProps {
  pose: Pose;
  /** How far the hair trails behind, in degrees. */
  hair?: number;
  /** How flat the hair is pressed, from 0 to 1. */
  press?: number;
  children?: ReactNode;
}

/** Look test only. Becomes a proper engine rig once the design is approved. */
export const Juno = ({ pose, hair = 0, press = 0, children }: JunoProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const hip = { x: pose.bodyX, y: -122 + pose.bodyY };
  const inBody = (x: number, y: number) => turnAround({ x: x + pose.bodyX, y: y + pose.bodyY }, hip, pose.lean);
  const neck = inBody(0, -338);
  const scaleY = 1 + pose.squash;
  const arms = (front: boolean) => (
    <>
      <Arm shoulder={inBody(-90, -284)} hand={pose.handL} side={-1} shape={pose.shapeL} front={front} />
      <Arm shoulder={inBody(90, -284)} hand={pose.handR} side={1} shape={pose.shapeR} front={front} />
    </>
  );
  return (
    <g transform={`translate(${pose.x} ${pose.y}) scale(${1 / scaleY} ${scaleY})`}>
      {arms(false)}
      <Leg hip={{ x: hip.x - 42, y: hip.y - 8 }} foot={pose.footL} side={-1} />
      <Leg hip={{ x: hip.x + 42, y: hip.y - 8 }} foot={pose.footR} side={1} />
      <g transform={`rotate(${pose.lean} ${hip.x} ${hip.y}) translate(${pose.bodyX} ${pose.bodyY})`}>
        <clipPath id={`${id}-b`}>
          <path d="M -72 -328 C -116 -304 -130 -205 -124 -122 Q 0 -90 124 -122 C 130 -205 116 -304 72 -328 Z" />
        </clipPath>
        <path d="M -72 -328 C -116 -304 -130 -205 -124 -122 Q 0 -90 124 -122 C 130 -205 116 -304 72 -328 Z" fill={SWEATER} />
        <g clipPath={`url(#${id}-b)`}>
          <path d="M -140 -226 Q 0 -190 140 -226 L 140 -190 Q 0 -154 -140 -190 Z" fill="#FFF8E7" />
          <path d="M -140 -146 Q 0 -112 140 -146 L 140 -80 L -140 -80 Z" fill={SWEATER_DARK} />
        </g>
        <path d="M -72 -328 C -116 -304 -130 -205 -124 -122 Q 0 -90 124 -122 C 130 -205 116 -304 72 -328 Z" fill="none" {...ink} />
        <rect x={-66} y={-362} width={132} height={48} rx={22} fill={SWEATER_DARK} {...ink} />
      </g>
      <g transform={`translate(${neck.x} ${neck.y}) rotate(${pose.lean * 0.5 + pose.headTilt}) translate(0 -128)`}>
        <Head pose={pose} hair={hair} press={press} id={id} />
      </g>
      {arms(true)}
      {children}
    </g>
  );
};
