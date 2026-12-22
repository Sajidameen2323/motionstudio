import { getLength, getPointAtLength, getTangentAtLength } from "@remotion/paths";
import type { ReactNode } from "react";
import type { Ease } from "../core/easing";
import { MotionStudioError } from "../core/errors";
import { useMotion } from "../core/hooks";
import type { Duration } from "../core/tokens";
import { useStyle } from "../styles/context";

const lengthOf = (d: string): number => {
  let length = 0;
  try {
    length = getLength(d);
  } catch {
    // Reported below together with empty paths.
  }
  if (length > 0) return length;
  throw new MotionStudioError(`"${d}" is not a drawable SVG path. Example: "M 0 0 L 200 100".`);
};

/** The library returns null only past the end of a path, where callers here never ask. */
const or0 = (point: { x: number; y: number } | null) => point ?? { x: 0, y: 0 };

export interface DrawProps {
  /** SVG path data, in pixels of the video format. */
  d: string;
  /** Seconds into the scene at which drawing starts. Default 0. */
  at?: number;
  /** Default "slow". */
  duration?: Duration;
  /** Default "move". */
  ease?: Ease;
  /** Line colour. Default: the style's ink. */
  stroke?: string;
  /** Line width. Default 8. */
  strokeWidth?: number;
  /** Put an arrow head on the moving end. Default false. */
  arrow?: boolean;
  /** Seconds into the scene at which it is erased again, from its start. Default: it stays. */
  out?: number;
}

/**
 * A line that draws itself, optionally with an arrow head that leads it. Use inside a `Stage`.
 * @capability objects
 * @preview objects
 * @example <Draw d="M 300 700 Q 900 300 1500 700" arrow at={0.5} />
 */
export const Draw = ({
  d, at = 0, duration = "slow", ease = "move", stroke, strokeWidth = 8, arrow = false, out,
}: DrawProps) => {
  const { palette } = useStyle();
  const color = stroke ?? palette.ink;
  const length = lengthOf(d);
  const end = useMotion({ from: 0, to: 1, at, duration, ease }) * length;
  const start = useMotion({ from: 0, to: out === undefined ? 0 : 1, at: out ?? 0, duration: "medium", ease: "move" }) * length;
  if (end - start <= 0.01) return null;
  const tip = or0(getPointAtLength(d, end));
  const before = or0(getPointAtLength(d, Math.max(0, end - strokeWidth * 2)));
  const angle = (Math.atan2(tip.y - before.y, tip.x - before.x) * 180) / Math.PI;
  const head = strokeWidth * 3 * Math.min(1, (end - start) / (strokeWidth * 8));
  return (
    <g fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} strokeDasharray={`${end - start} ${length * 2}`} strokeDashoffset={-start} />
      {arrow ? (
        <path
          d={`M ${-head} ${-head * 0.8} L 0 0 L ${-head} ${head * 0.8}`}
          transform={`translate(${tip.x} ${tip.y}) rotate(${angle})`}
        />
      ) : null}
    </g>
  );
};

export interface TravelProps {
  /** SVG path data to follow. Draw the children around 0,0. */
  d: string;
  /** Seconds into the scene at which it sets off. Default 0. */
  at?: number;
  /** Default "grand". */
  duration?: Duration;
  /** Default "move". */
  ease?: Ease;
  /** Turn to face the direction of travel. Default false. */
  orient?: boolean;
  children?: ReactNode;
}

/**
 * Moves its children along a path. Use inside a `Stage`.
 * @capability objects
 * @preview objects
 * @example <Travel d="M 200 800 C 600 200 1300 200 1700 800" orient><polygon points="-30,-20 30,0 -30,20" /></Travel>
 */
export const Travel = ({ d, at = 0, duration = "grand", ease = "move", orient = false, children }: TravelProps) => {
  const length = lengthOf(d);
  const progress = useMotion({ from: 0, to: 1, at, duration, ease });
  const position = Math.min(1, Math.max(0, progress)) * length;
  const { x, y } = or0(getPointAtLength(d, position));
  const tangent = orient ? or0(getTangentAtLength(d, position)) : { x: 1, y: 0 };
  const angle = (Math.atan2(tangent.y, tangent.x) * 180) / Math.PI;
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>{children}</g>;
};
