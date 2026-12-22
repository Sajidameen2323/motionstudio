import { useClock } from "../core/hooks";
import { motionAt } from "../core/motion";
import { createRandom } from "../core/random";
import { resolveDuration, type Duration } from "../core/tokens";
import { useStyle } from "../styles/context";

export interface BurstProps {
  /** Horizontal centre, in pixels of the video format. */
  x: number;
  /** Vertical centre, in pixels of the video format. */
  y: number;
  /** Seconds into the scene at which it goes off. */
  at: number;
  /** How far it reaches, in pixels. Default 180. */
  radius?: number;
  /** "lines" for impacts and emphasis, "dots" for celebration. Default "lines". */
  kind?: "lines" | "dots";
  /** Number of pieces. Default 12. */
  count?: number;
  /** Default: the style's accent for lines, its series colours for dots. */
  color?: string;
  /** Default "medium". */
  duration?: Duration;
}

/**
 * A short burst around a point, to underline the moment something happens. Use inside a `Stage`,
 * at the same time as the action it belongs to.
 * @capability effects
 * @preview effects
 * @example <Burst x={960} y={540} at={landing} />
 */
export const Burst = ({
  x, y, at, radius = 180, kind = "lines", count = 12, color, duration = "medium",
}: BurstProps) => {
  const { palette, motion } = useStyle();
  const { time } = useClock();
  const length = resolveDuration(duration, motion.tempo);
  if (time < at || time >= at + length) return null;
  const head = motionAt(time, { from: 0.35, to: 1, at, duration: length, ease: "enter" });
  const tail = motionAt(time, { from: 0.3, to: 1, at: at + length * 0.12, duration: length * 0.88, ease: "enter" });
  const random = createRandom(`burst-${x}-${y}-${at}`);
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: count }, (_, i) => {
        const angle = ((i + random.range(`a${i}`, -0.2, 0.2)) / count) * 2 * Math.PI;
        const reach = radius * random.range(`r${i}`, 0.75, 1);
        const at2 = (share: number) => [Math.cos(angle) * reach * share, Math.sin(angle) * reach * share] as const;
        const [hx, hy] = at2(head);
        if (kind === "dots") {
          const size = radius * random.range(`s${i}`, 0.04, 0.09) * (1 - tail ** 4);
          return <circle key={i} cx={hx} cy={hy} r={size} fill={color ?? palette.series[i % palette.series.length]} />;
        }
        const [tx, ty] = at2(tail);
        return (
          <line
            key={i} x1={tx} y1={ty} x2={hx} y2={hy} stroke={color ?? palette.accent}
            strokeWidth={Math.max(4, radius * 0.045)} strokeLinecap="round" opacity={head - tail > 0.004 ? 1 : 0}
          />
        );
      })}
    </g>
  );
};

export interface RippleProps {
  /** Horizontal centre, in pixels of the video format. */
  x: number;
  /** Vertical centre, in pixels of the video format. */
  y: number;
  /** Seconds into the scene at which the first ring starts. */
  at: number;
  /** Final radius. Default 240. */
  radius?: number;
  /** Number of rings. Default 2. */
  rings?: number;
  /** Default: the style's accent. */
  color?: string;
  /** Time each ring takes. Default "slow". */
  duration?: Duration;
}

/**
 * Rings that spread from a point and thin out. Signals, sound and gentle contact.
 * @capability effects
 * @preview effects
 * @example <Ripple x={960} y={540} at={1.2} rings={3} />
 */
export const Ripple = ({ x, y, at, radius = 240, rings = 2, color, duration = "slow" }: RippleProps) => {
  const { palette, motion } = useStyle();
  const { time } = useClock();
  return Array.from({ length: rings }, (_, i) => {
    const p = motionAt(time, { from: 0, to: 1, at: at + i * 0.18, duration, ease: "enter" }, motion);
    if (p <= 0 || p >= 1) return null;
    return (
      <circle
        key={i} cx={x} cy={y} r={radius * p} fill="none" stroke={color ?? palette.accent}
        strokeWidth={Math.max(0.1, radius * 0.07 * (1 - p))}
      />
    );
  });
};
