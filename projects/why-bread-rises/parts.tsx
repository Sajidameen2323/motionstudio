import { motionAt, oscillate, useClock, useStyle } from "@motionstudio/engine";
import type { ReactNode } from "react";

export const DOUGH = "#F6DDA6";
export const DOUGH_SHADE = "#E0B873";
export const CRUST = "#C97B36";
export const GAS = "#DDF6FF";

/** The kitchen, drawn in pixels of a 1080 x 1920 frame. `children` stand behind the counter, `onCounter` on top of it. */
export const COUNTER = 1270;
export const Kitchen = ({ children, onCounter }: { children?: ReactNode; onCounter?: ReactNode }) => {
  const { palette } = useStyle();
  const line = { stroke: palette.ink, strokeWidth: 8, strokeLinejoin: "round" as const };
  return (
    <>
      <rect width={1080} height={1920} fill="#8FD8CB" />
      {Array.from({ length: 12 }, (_, row) => (
        <g key={row} stroke="#7CC9BB" strokeWidth={6}>
          <path d={`M 0 ${row * 120} H 1080`} />
          {Array.from({ length: 7 }, (_, column) => (
            <path key={column} d={`M ${column * 180 + (row % 2) * 90} ${row * 120} v 120`} />
          ))}
        </g>
      ))}
      <g {...line}>
        <path d="M 90 700 v 60 M 400 700 v 60" strokeWidth={14} />
        <rect x={-20} y={668} width={500} height={36} fill="#A9683C" />
        <rect x={50} y={548} width={110} height={120} rx={16} fill="#FFF8E7" />
        <rect x={42} y={526} width={126} height={34} rx={10} fill={palette.accent} />
        <rect x={190} y={578} width={90} height={90} rx={14} fill="#FF8C42" />
        <rect x={183} y={558} width={104} height={30} rx={10} fill="#FFF8E7" />
        <path d="M 320 668 q -14 -80 50 -84 q 64 4 50 84 z" fill={CRUST} />
      </g>
      {children}
      <g {...line}>
        <rect x={-20} y={COUNTER} width={1120} height={64} fill="#FFF8E7" />
        <rect x={-20} y={COUNTER + 64} width={1120} height={700} fill="#B9744A" />
      </g>
      <path d={`M 0 ${COUNTER + 76} H 1080`} stroke="#955731" strokeWidth={18} />
      {onCounter}
    </>
  );
};

/** One bubble of gas around 0, 0. It is named, because that is the point of the video. */
export const GasBubble = ({ r, label = true }: { r: number; label?: boolean }) => {
  const { palette, type } = useStyle();
  return (
    <g>
      <circle r={r} fill={GAS} fillOpacity={0.92} stroke={palette.ink} strokeWidth={Math.min(8, r * 0.12)} />
      <path d={`M ${-r * 0.66} ${-r * 0.2} A ${r * 0.7} ${r * 0.7} 0 0 1 ${-r * 0.12} ${-r * 0.68}`} fill="none" stroke="#fff" strokeWidth={r * 0.13} strokeLinecap="round" />
      {label && (
        <text y={r * 0.22} textAnchor="middle" fontFamily={type.display} fontWeight={700} fontSize={r * 0.66} fill={palette.ink}>
          CO<tspan dy={r * 0.16} fontSize={r * 0.42}>2</tspan>
        </text>
      )}
    </g>
  );
};

/** A burp: the bubble swells at the mouth, then wobbles away. */
export const Burp = ({ x, y, at, to, r = 70, seconds = 1.8 }: { x: number; y: number; at: number; to: readonly [number, number]; r?: number; seconds?: number }) => {
  const { time } = useClock();
  if (time < at) return null;
  const grown = motionAt(time, { from: 0.15, to: 1, at, duration: 0.4, ease: "overshoot" });
  const gone = motionAt(time, { from: 0, to: 1, at: at + 0.15, duration: seconds, ease: "enter" });
  const wobble = oscillate(time - at, { period: 0.5, amplitude: 0.07 * (1 - gone) });
  return (
    <g transform={`translate(${x + (to[0] - x) * gone + oscillate(time - at, { period: 1.6, amplitude: 14 })} ${y + (to[1] - y) * gone}) scale(${grown * (1 + wobble)} ${grown * (1 - wobble)})`}>
      <GasBubble r={r} />
    </g>
  );
};

export type Face = {
  /** 0 is shut, 1 wide open. */
  mouth?: number;
  look?: readonly [number, number];
  /** 0 is shut, 1 open. */
  eyes?: number;
  cheeks?: number;
};

/** A yeast cell, about 400 wide, around 0, 0. The bump is a bud: that is how yeast multiplies. */
export const YeastCell = ({ mouth = 0, look = [0, 0], eyes = 1, cheeks = 0, color = "#FFB84D" }: Face & { color?: string }) => {
  const { palette } = useStyle();
  const line = { stroke: palette.ink, strokeWidth: 8, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <g {...line}>
      <ellipse cx={-150} cy={-150} rx={74} ry={66} fill={color} />
      <ellipse rx={196 + cheeks * 26} ry={184} fill={color} />
      <path d="M -120 -110 Q -70 -156 -6 -158" fill="none" stroke="#FFE0A3" strokeWidth={22} />
      {[-68, 68].map((x) => (
        <g key={x} transform={`translate(${x} -42)`}>
          <ellipse rx={42} ry={Math.max(4, 50 * eyes)} fill="#fff" />
          {eyes > 0.3 && <circle cx={look[0] * 18} cy={look[1] * 20} r={19} fill={palette.ink} stroke="none" />}
        </g>
      ))}
      <ellipse cx={-128} cy={40} rx={30} ry={20} fill="#FF8C6B" stroke="none" opacity={0.75} />
      <ellipse cx={128} cy={40} rx={30} ry={20} fill="#FF8C6B" stroke="none" opacity={0.75} />
      {mouth < 0.08 ? (
        <path d="M -42 64 Q 0 96 42 64" fill="none" />
      ) : (
        <ellipse cy={78} rx={30 + 26 * mouth} ry={10 + 56 * mouth} fill="#7A1F3D" />
      )}
    </g>
  );
};

/** A slice of bread around 0, 0, about 300 wide. `bitten` from 0 to 1. The holes are real holes. */
const HOLES = [[-70, -70, 24], [-5, -90, 15], [60, -62, 27], [-92, 5, 15], [-30, -10, 28], [35, 12, 17], [88, 8, 20], [-72, 70, 23], [0, 72, 19], [62, 78, 25], [-10, 118, 9], [100, -100, 9]] as const;
export const BreadSlice = ({ bitten = false, id }: { bitten?: boolean; id: string }) => {
  const { palette } = useStyle();
  const outline = "M -110 140 V -20 C -176 -50 -160 -152 -70 -152 H 70 C 160 -152 176 -50 110 -20 V 140 Q 110 156 94 156 H -94 Q -110 156 -110 140 Z";
  const bites = [[-118, -132, 52], [-62, -158, 50], [-150, -78, 44]] as const;
  return (
    <g>
      <mask id={id}>
        <rect x={-220} y={-220} width={440} height={440} fill="#fff" />
        {bitten && bites.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#000" />)}
      </mask>
      <g mask={`url(#${id})`}>
        <path d={outline} fill={CRUST} stroke={palette.ink} strokeWidth={10} strokeLinejoin="round" />
        <path d={outline} fill="#FFEBC2" transform="scale(0.86)" />
        {HOLES.map(([x, y, r]) => (
          <g key={`${x} ${y}`} transform={`translate(${x * 0.9} ${y * 0.9})`}>
            <ellipse rx={r} ry={r * 0.82} fill="#C08A4B" />
            <ellipse cy={r * 0.16} rx={r * 0.86} ry={r * 0.6} fill="#DDAE6C" />
          </g>
        ))}
      </g>
    </g>
  );
};
