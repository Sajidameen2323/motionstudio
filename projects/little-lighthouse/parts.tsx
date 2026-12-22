import { useId, type ReactNode } from "react";
import { Character, createRandom, oscillate, Piece, useClock, type Beat, type PlaceDrawing } from "@motionstudio/engine";
import { isla } from "../../cast/isla";

/** Where things stand in the world, in every scene. */
export const HOUSE = { x: 430, y: 720 };
export const LAMP = { x: HOUSE.x, y: HOUSE.y - 412 };
export const BOAT = { x: 1500, y: 800 };
const HORIZON = 600;
const LEFT = -1700;
const WIDE = 5400;

/** A colour between two "#rrggbb" colours. */
export const mix = (a: string, b: string, t: number): string => {
  const part = (color: string, i: number) => Number.parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
  const share = Math.min(1, Math.max(0, t));
  return `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * share).toString(16).padStart(2, "0")).join("")}`;
};

const rng = createRandom("coast");
const STARS = Array.from({ length: 90 }, (_, i) => ({ x: LEFT + rng.range(`x${i}`, 0, WIDE), y: rng.range(`y${i}`, -700, HORIZON - 60), r: rng.range(`r${i}`, 2, 5) }));

/** One sheet of paper cut into waves. */
const wave = (y: number, length: number, height: number, shift: number) => {
  const start = LEFT - length + (((shift % length) + length) % length);
  const humps = Math.ceil((WIDE + length * 2) / length);
  return `M ${start} ${y} ${Array.from({ length: humps }, () => `q ${length * 0.3} ${-height} ${length * 0.5} ${-height} q ${length * 0.14} 0 ${length * 0.14} ${height * 0.35} q ${length * 0.1} ${height * 0.65} ${length * 0.36} ${height * 0.65}`).join(" ")} V 2400 H ${start} Z`;
};

const SEA = [
  { y: HORIZON + 20, length: 190, height: 14, depth: 0.45, day: "#3F8E9C", night: "#1C3560" },
  { y: HORIZON + 72, length: 260, height: 24, depth: 0.65, day: "#37808F", night: "#193056" },
  { y: HORIZON + 150, length: 340, height: 36, depth: 0.85, day: "#2E7182", night: "#162A4C" },
  { y: HORIZON + 250, length: 430, height: 48, depth: 1, day: "#266274", night: "#122342" },
  { y: HORIZON + 370, length: 540, height: 62, depth: 1.12, day: "#1E5365", night: "#0E1C37" },
] as const;

export interface Weather {
  /** 0 is sunset, 1 is night. */
  night: number;
  /** 0 is calm, 1 is a storm. */
  storm?: number;
  stars?: number;
  /** Boats on the far water, drawn behind the next wave. */
  between?: (depth: number) => ReactNode;
}

/** Sky, sea and cliff, all of them sheets of paper. */
export const coast = ({ night, storm = 0, stars = night, between }: Weather): PlaceDrawing => ({ clock }) => {
  const sky = (a: string, b: string, stormy: string) => mix(mix(a, b, night), stormy, storm * 0.8);
  return [
    {
      depth: 0.08,
      art: (
        <>
          <rect x={LEFT} y={-1400} width={WIDE} height={4000} fill={sky("#F2A65A", "#1B2350", "#1A1F3B")} />
          {[["#F4B76B", "#202B5E", "#1E2443", 120], ["#F7C987", "#28366F", "#232A4C", 300], ["#FBDCA6", "#324381", "#2A3256", 450]].map(([a, b, c, y]) => (
            <Piece key={y}><path d={wave(Number(y), 900, 40, Number(y) * 3)} fill={sky(String(a), String(b), String(c))} /></Piece>
          ))}
          {STARS.map((star, i) => <circle key={i} cx={star.x} cy={star.y} r={star.r} fill="#FFF1C9" opacity={stars * (0.55 + oscillate(clock, { period: 2.5 + (i % 5) * 0.6, amplitude: 0.35, phase: i / 7 }))} />)}
          <Piece><circle cx={1330} cy={380 + night * 520} r={96} fill="#FFE3A1" /></Piece>
        </>
      ),
    },
    {
      depth: 0.2,
      art: [0, 1, 2, 3, 4].map((i) => (
        <Piece key={i}>
          <path
            transform={`translate(${LEFT + (((i * 1070 + clock * (14 + storm * 120)) % WIDE) + WIDE) % WIDE} ${70 + (i % 3) * 110}) scale(${1 + storm * 0.9})`}
            d="M -170 40 A 46 46 0 0 1 -140 -44 A 76 76 0 0 1 8 -76 A 66 66 0 0 1 116 -36 A 42 42 0 0 1 150 40 Z"
            fill={mix(mix("#FFF0D6", "#3E4F8C", night), "#39405F", storm)} opacity={0.94}
          />
        </Piece>
      )),
    },
    ...SEA.map(({ y, length, height, depth, day, night: dark }, i) => ({
      depth,
      art: (
        <>
          {depth === 1 ? <Cliff night={night} /> : null}
          <g transform={`translate(0 ${oscillate(clock, { period: 3.2 - storm * 1.4, amplitude: 5 + storm * 16, phase: i * 0.23 })})`}>
            <Piece><path d={wave(y, length, height * (1 + storm * 1.5), clock * (i % 2 ? -1 : 1) * (16 + i * 5) * (1 + storm * 3.5))} fill={mix(day, dark, Math.max(night, storm))} /></Piece>
          </g>
          {between?.(depth)}
        </>
      ),
    })),
  ];
};

const Cliff = ({ night }: { night: number }) => (
  <>
    <Piece><path d={`M ${LEFT} ${HOUSE.y - 30} L -300 ${HOUSE.y - 34} Q 60 ${HOUSE.y - 30} 250 ${HOUSE.y - 6} L 640 ${HOUSE.y} L 700 ${HOUSE.y + 60} L 676 ${HOUSE.y + 130} L 760 ${HOUSE.y + 230} L 740 1500 H ${LEFT} Z`} fill={mix("#8A5A44", "#38304E", night)} /></Piece>
    <path d={`M 80 ${HOUSE.y + 90} l 130 30 l 40 80 M 420 ${HOUSE.y + 80} l 90 50 l 110 -10`} fill="none" stroke={mix("#744834", "#2B2540", night)} strokeWidth={12} strokeLinejoin="round" />
    <Piece><path d={`M ${LEFT} ${HOUSE.y - 60} L -300 ${HOUSE.y - 62} Q 60 ${HOUSE.y - 60} 250 ${HOUSE.y - 30} L 650 ${HOUSE.y - 20} Q 690 ${HOUSE.y} 660 ${HOUSE.y + 22} Q 600 ${HOUSE.y + 8} 560 ${HOUSE.y + 34} Q 480 ${HOUSE.y + 10} 400 ${HOUSE.y + 36} Q 300 ${HOUSE.y} 200 ${HOUSE.y + 20} Q 60 ${HOUSE.y - 10} -120 ${HOUSE.y + 6} Q -300 ${HOUSE.y - 20} ${LEFT} ${HOUSE.y} Z`} fill={mix("#7D9A4F", "#2C4A52", night)} /></Piece>
  </>
);

export interface Face {
  /** 0 is closed, 1 open, above 1 wide. */
  left: number;
  right: number;
  look?: readonly [x: number, y: number];
  /** -1 is afraid, 0 calm, 1 happy. */
  mood: number;
}

/** Only his eyes: drawn on top of the dark. */
export const Eyes = ({ left, right, look = [0, 0] }: Pick<Face, "left" | "right" | "look">) => (
  <g transform={`translate(${HOUSE.x} ${HOUSE.y - 262})`}>
    {[left, right].map((open, i) => {
      const x = i ? 27 : -27;
      return open < 0.12 ? (
        <path key={i} d={`M ${x - 17} ${i ? -6 : 4} Q ${x} 10 ${x + 17} ${i ? 4 : -6}`} fill="none" stroke="#2A2140" strokeWidth={7} strokeLinecap="round" />
      ) : (
        <g key={i} transform={`translate(${x} 0)`}>
          <ellipse rx={18} ry={21 * Math.min(1.25, open)} fill="#FFFFFF" stroke="#2A2140" strokeWidth={3} />
          <ellipse cx={look[0] * 7} cy={look[1] * 8 * Math.min(1, open)} rx={9.5} ry={11 * Math.min(1, open)} fill="#2A2140" />
          <circle cx={look[0] * 7 + 3.5} cy={look[1] * 8 - 4} r={3} fill="#FFFFFF" />
        </g>
      );
    })}
  </g>
);

/** The little lighthouse. `lamp` is the strength of his light, 0 to 1. */
export const Lighthouse = ({ left, right, look, mood, lamp, night, shiver = 0 }: Face & { lamp: number; night: number; shiver?: number }) => {
  const { time } = useClock();
  const white = mix("#FFF4E0", "#AEB4D6", night * (1 - lamp * 0.5));
  const red = mix("#D9483B", "#8F3A55", night * (1 - lamp * 0.5));
  const shake = shiver * oscillate(time, { period: 0.22, amplitude: 4 });
  const worry = Math.max(0, -mood) * 12;
  return (
    <g transform={`translate(${shake} 0)`}>
      <g transform={`translate(${HOUSE.x} ${HOUSE.y}) rotate(${oscillate(time, { period: 5, amplitude: 0.6 })})`}>
        <Piece><path d="M -98 4 L -66 -360 H 66 L 98 4 Z" fill={white} /></Piece>
        <path d="M -90 -84 L -82 -174 H 82 L 90 -84 Z" fill={red} /><path d="M -67 -346 L -66 -360 H 66 L 67 -346 Z" fill={red} />
        <path d="M -26 4 V -40 Q -26 -66 0 -66 Q 26 -66 26 -40 V 4 Z" fill={mix("#6B4434", "#3A2E4C", night)} />
        <Piece><rect x={-86} y={-376} width={172} height={22} rx={5} fill={mix("#4A4458", "#2A2740", night)} /></Piece>
        <rect x={-46} y={-448} width={92} height={74} fill={mix("#7C86A8", "#FFE9A3", lamp)} />
        {lamp > 0 ? <circle cy={-412} r={26 * lamp} fill="#FFFDF0" /> : null}
        <path d="M -46 -448 V -374 M 0 -448 V -374 M 46 -448 V -374" stroke={mix("#4A4458", "#2A2740", night)} strokeWidth={7} />
        <Piece><path d="M -66 -444 Q -50 -508 0 -520 Q 50 -508 66 -444 Z" fill={red} /></Piece>
        <circle cy={-526} r={10} fill={red} />
        <path d={`M -44 ${-296 + worry * 0.4} Q -30 ${-302 - worry} -12 ${-298 - worry} M 44 ${-296 + worry * 0.4} Q 30 ${-302 - worry} 12 ${-298 - worry}`} fill="none" stroke="#2A2140" strokeWidth={6} strokeLinecap="round" />
        <ellipse cx={-46} cy={-230} rx={13} ry={8} fill="#F08A7A" opacity={0.7} /><ellipse cx={46} cy={-230} rx={13} ry={8} fill="#F08A7A" opacity={0.7} />
        {mood < -0.7 ? <ellipse cy={-212} rx={9} ry={11} fill="#2A2140" /> : <path d={`M -18 ${-216 - mood * 3} Q 0 ${-216 + mood * 20} 18 ${-216 - mood * 3}`} fill="none" stroke="#2A2140" strokeWidth={6} strokeLinecap="round" />}
      </g>
      <Eyes left={left} right={right} {...(look ? { look } : {})} />
    </g>
  );
};

/** A name of its own for every light: while one scene fades into the next, both are on screen. */
const useName = () => `light${useId().replace(/\W/g, "")}`;

/** A soft round light. */
export const Glow = ({ x, y, r, strength }: { x: number; y: number; r: number; strength: number }) => {
  const id = useName();
  return (
    <>
      <defs><radialGradient id={id}><stop offset="0" stopColor="#FFE9A0" stopOpacity={0.75 * strength} /><stop offset="0.45" stopColor="#FFD871" stopOpacity={0.3 * strength} /><stop offset="1" stopColor="#FFD871" stopOpacity={0} /></radialGradient></defs>
      <circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
    </>
  );
};

/**
 * Light from the lamp to a place in the world. The strength is in the colours: a see-through group
 * over the dark showed its edges as a box.
 */
export const Beam = ({ to, width, strength }: { to: readonly [x: number, y: number]; width: number; strength: number }) => {
  const id = useName();
  const [dx, dy] = [to[0] - LAMP.x, to[1] - LAMP.y];
  const long = Math.max(1, Math.hypot(dx, dy));
  const [nx, ny] = [(-dy / long) * width, (dx / long) * width];
  if (strength <= 0) return null;
  return (
    <g>
      <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={LAMP.x} y1={LAMP.y} x2={to[0]} y2={to[1]}><stop offset="0" stopColor="#FFF3B8" stopOpacity={0.6 * strength} /><stop offset="0.75" stopColor="#FFE58A" stopOpacity={0.3 * strength} /><stop offset="1" stopColor="#FFE58A" stopOpacity={0} /></linearGradient></defs>
      {[1, 0.55].map((part) => <path key={part} d={`M ${LAMP.x - nx * 0.07} ${LAMP.y - ny * 0.07} L ${to[0] - nx * part} ${to[1] - ny * part} L ${to[0] + nx * part} ${to[1] + ny * part} L ${LAMP.x + nx * 0.07} ${LAMP.y + ny * 0.07} Z`} fill={`url(#${id})`} />)}
    </g>
  );
};

/** The lamp turns: towards the right, towards us, towards the left, and away. */
export const TurningBeam = ({ turn, strength }: { turn: number; strength: number }) => {
  const across = Math.cos(turn * 2 * Math.PI);
  const near = Math.max(0, Math.sin(turn * 2 * Math.PI));
  return (
    <>
      <Glow x={LAMP.x} y={LAMP.y} r={240 + near ** 6 * 320} strength={strength} />
      <Beam to={[LAMP.x + across * 2100, LAMP.y + 170 + near * 260]} width={130 + near * 190} strength={strength * (0.35 + 0.65 * Math.abs(across))} />
    </>
  );
};

/** A paper boat with a lantern, about 260 wide, floating on 0,0. */
export const Boat = ({ lit, children, color = "#C9553F", glow = 1 }: { lit: number; children?: ReactNode; color?: string; glow?: number }) => (
  <g>
    {lit > 0 ? <Glow x={104} y={-120} r={210 * glow} strength={lit} /> : null}
    <path d="M 104 -20 V -150 Q 104 -164 92 -164" fill="none" stroke="#4B3A44" strokeWidth={9} strokeLinecap="round" />
    <rect x={86} y={-142} width={36} height={44} rx={8} fill={mix("#58546E", "#FFE9A3", lit)} stroke="#4B3A44" strokeWidth={6} />
    {children}
    <Piece><path d="M -150 -44 Q 0 -14 160 -50 Q 138 34 88 40 H -84 Q -134 30 -150 -44 Z" fill={color} /></Piece>
    <path d="M -144 -28 Q 0 2 152 -32" fill="none" stroke="#FFF4E0" strokeWidth={9} opacity={0.85} />
  </g>
);

/** Isla's boat, rocking on the water in front of the cliff. */
export const IslaBoat = ({ rock, acting }: { rock: number; acting: readonly Beat[] }) => {
  const { time } = useClock();
  return (
    <g transform={`translate(${BOAT.x} ${BOAT.y + 34 + oscillate(time, { period: 2.6 - rock * 0.8, amplitude: 8 + rock * 16 })}) rotate(${oscillate(time, { period: 3.1 - rock, amplitude: 2 + rock * 6, phase: 0.2 })})`}>
      <Boat lit={1}><Character design={isla} x={-28} y={30} scale={0.46} shadow={false} acting={acting} /></Boat>
    </g>
  );
};
