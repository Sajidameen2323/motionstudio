import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { oscillate } from "../core/principles";
import { createRandom } from "../core/random";
import { useStyle } from "../styles/context";
import { useFormat } from "../timeline/context";

interface PatternProps {
  width: number;
  height: number;
  time: number;
  color: string;
  colors: readonly string[];
  id: string;
}

/** Plain functions, not components: they hold no state. */
const tile = (shape: (size: number, color: string) => ReactNode, size: number) => {
  return ({ width, height, time, color, id }: PatternProps) => (
    <>
      <pattern
        id={id} width={size} height={size} patternUnits="userSpaceOnUse"
        patternTransform={`translate(${time * 8} ${time * 5})`}
      >
        {shape(size, color)}
      </pattern>
      <rect width={width} height={height} fill={`url(#${id})`} />
    </>
  );
};

const rays = ({ width, height, time, color }: PatternProps) => {
  const [cx, cy, radius] = [width / 2, height / 2, Math.hypot(width, height)];
  const count = 14;
  const point = (turn: number) => {
    const angle = (turn / count + time / 60) * 2 * Math.PI;
    return `${cx + Math.cos(angle) * radius} ${cy + Math.sin(angle) * radius}`;
  };
  return Array.from({ length: count }, (_, i) => (
    <path key={i} d={`M ${cx} ${cy} L ${point(i)} L ${point(i + 0.5)} Z`} fill={color} />
  ));
};

const blobs = ({ width, height, time, colors }: PatternProps) => {
  const random = createRandom("backdrop-blobs");
  return colors.map((color, i) => (
    <circle
      key={i}
      cx={width * ((i + 0.5) / colors.length) + oscillate(time, { period: random.range(`p${i}`, 9, 14), amplitude: width * 0.06, phase: i * 0.3 })}
      cy={height * random.range(`y${i}`, 0.1, 0.9) + oscillate(time, { period: random.range(`q${i}`, 8, 12), amplitude: height * 0.08, phase: i * 0.2 })}
      r={Math.min(width, height) * random.range(`r${i}`, 0.22, 0.4)}
      fill={color}
    />
  ));
};

const isometric = ({ width, height, color }: PatternProps) => {
  const [w, h] = [96, 55.4];
  const lines = [];
  for (let x = -height * 1.8; x < width + height * 1.8; x += w) {
    lines.push(`M ${x} 0 l ${height * (w / h)} ${height}`, `M ${x} 0 l ${-height * (w / h)} ${height}`);
  }
  return <path d={lines.join(" ")} stroke={color} strokeWidth={2} fill="none" />;
};

/** Wide slanted bands that slide past each other. */
const bands = ({ width, height, time, colors }: PatternProps) =>
  [[0.16, 0.12, 3], [0.36, 0.05, 0], [0.8, 0.2, 3], [1.06, 0.07, 2]].map(([at = 0, thick = 0, index = 0], i) => {
    const x = width * at + oscillate(time, { period: 9 + i * 2, amplitude: width * 0.03, phase: i * 0.27 });
    return <path key={i} d={`M ${x} ${-10} h ${width * thick} l ${-height * 0.6} ${height + 20} h ${-width * thick} Z`} fill={colors[index]} />;
  });

/** Soft light from above, like a studio wall. */
const spot = ({ width, height, time, id }: PatternProps) => (
  <>
    <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={width * (0.5 + oscillate(time, { period: 16, amplitude: 0.03 }))} cy={height * 0.32} r={Math.max(width, height) * 0.62}>
      <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} /><stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
    </radialGradient>
    <rect width={width} height={height} fill={`url(#${id})`} />
  </>
);

/**
 * Background patterns. All move slowly and stay quiet behind the subject.
 * - `dots`, `grid`: technical and neutral.
 * - `rays`: a slow sunburst. Announcements and comedy.
 * - `blobs`: large soft circles in the style's colours. Warm and abstract.
 * - `bands`: wide slanted bands that slide. Energetic.
 * - `isometric`: a slanted grid, for `IsoScene`.
 * - `spot`: soft light from above. Products and portraits.
 * @capability effects
 * @preview backdrops
 * @example <Backdrop pattern="dots" />
 */
export const backdrops = {
  dots: tile((size, color) => <circle cx={size / 2} cy={size / 2} r={4} fill={color} />, 56),
  grid: tile((size, color) => <path d={`M ${size} 0 L 0 0 L 0 ${size}`} fill="none" stroke={color} strokeWidth={3} />, 90),
  rays,
  blobs,
  bands,
  isometric,
  spot,
} satisfies Record<string, (props: PatternProps) => ReactNode>;

export type BackdropName = keyof typeof backdrops;

export interface BackdropProps {
  /** Default: plain colour. */
  pattern?: BackdropName;
  /** Base colour. Default: the style's background. */
  color?: string;
  /** Colour of dots, lines or rays. Default: the style's muted colour. */
  patternColor?: string;
  /** Opacity of the pattern. Default 0.22. */
  strength?: number;
}

/**
 * Full-frame background. Put it first in a scene, with `<Stage background="transparent">` on top.
 * @capability effects
 * @preview backdrops
 * @example <><Backdrop pattern="grid" /><Stage background="transparent">...</Stage></>
 */
export const Backdrop = ({ pattern, color, patternColor, strength = 0.22 }: BackdropProps) => {
  const { palette } = useStyle();
  const { width, height } = useFormat();
  const { time } = useClock();
  const draw = pattern === undefined ? null : pick(backdrops, pattern, "backdrop");
  return (
    <AbsoluteFill style={{ backgroundColor: color ?? palette.background }}>
      {draw ? (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} opacity={strength}>
          {draw({
            width, height, time, color: patternColor ?? palette.muted, colors: palette.series,
            id: `backdrop-${pattern}`,
          })}
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
