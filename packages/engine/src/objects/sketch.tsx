import { getLength, getPointAtLength, getSubpaths } from "@remotion/paths";
import { MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import { motionAt } from "../core/motion";
import { resolveDuration, type Duration } from "../core/tokens";
import { useStyle } from "../styles/context";
import { useFormat } from "../timeline/context";

export interface SketchStroke {
  /** SVG path data, in pixels of the stage. */
  d: string;
  /** Colour washed in once the line is finished. Default: none. */
  fill?: string;
  /** Line colour. Default: the style's ink. */
  stroke?: string;
}

export interface SketchProps {
  /** The drawing, stroke by stroke, in the order a person would draw it. */
  strokes: readonly SketchStroke[];
  /** Seconds into the scene at which drawing starts. Default 0. */
  at?: number;
  /** Time for the whole drawing. Longer lines get a larger share. Default "grand". */
  duration?: Duration;
  /** Line width. Default: the style's outline, at least 7. */
  width?: number;
  /** Show the marker pen that draws. Default true. */
  pen?: boolean;
}

/**
 * A drawing that draws itself one line after another, led by a marker pen, then fills with colour.
 * The heart of a whiteboard video. Use inside a `Stage`.
 * @capability objects
 * @preview sketch
 * @example <Sketch at={0.5} strokes={[{ d: "M 700 700 V 450 L 900 300 L 1100 450 V 700 Z", fill: palette.series[0] }, { d: "M 860 700 V 560 H 940 V 700" }]} />
 */
export const Sketch = ({ strokes, at = 0, duration = "grand", width, pen = true }: SketchProps) => {
  const { palette, shape, motion } = useStyle();
  const { time } = useClock();
  const { height } = useFormat();
  if (strokes.length === 0) throw new MotionStudioError("Sketch needs at least one stroke.");
  // A letter "o" is one shape of two lines. The pen draws them in turn, and the colour comes after the last.
  const lines = strokes.flatMap(({ d, fill, stroke }) => {
    const parts = getSubpaths(d);
    return parts.map((part, i) => ({ d: part, whole: d, stroke, fill: i === parts.length - 1 ? fill : undefined }));
  });
  const lengths = lines.map(({ d }) => {
    const length = getLength(d);
    if (!(length > 0)) throw new MotionStudioError(`Sketch cannot draw "${d}": it has no length.`);
    return length;
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const seconds = resolveDuration(duration, motion.tempo);
  const line = width ?? Math.max(7, shape.outline);
  // Lifting the pen between strokes takes a little time too.
  const lift = lines.length > 1 ? Math.min(0.12, (seconds * 0.25) / (lines.length - 1)) : 0;
  const drawing = seconds - lift * (lines.length - 1);
  const timed = lines.map((stroke, i) => {
    const length = lengths[i] ?? 0;
    const long = (length / total) * drawing;
    const before = lengths.slice(0, i).reduce((sum, other) => sum + other, 0);
    const from = at + (before / total) * drawing + lift * i;
    return { ...stroke, length, from, until: from + long, part: motionAt(time, { from: 0, to: 1, at: from, duration: long, ease: "move" }, motion) };
  });
  const active = timed.findLast(({ from }) => time >= from);
  const after = active && timed[timed.indexOf(active) + 1];
  const end = active && getPointAtLength(active.d, active.length * active.part);
  const next = after && getPointAtLength(after.d, 0);
  const move = active && after ? Math.min(1, Math.max(0, (time - active.until) / lift)) : 0;
  const leave = motionAt(time, { from: 0, to: 1, at: at + seconds, duration: "medium", ease: "exit" }, motion);
  return (
    <g strokeLinecap="round" strokeLinejoin="round" strokeWidth={line}>
      {timed.map(({ d, whole, fill, stroke, length, until, part }, i) => (
        <g key={i}>
          {fill === undefined ? null : <path d={whole} fill={fill} opacity={motionAt(time, { from: 0, to: 1, at: until, duration: "fast", ease: "linear" }, motion)} />}
          {part > 0 ? <path d={d} fill="none" stroke={stroke ?? palette.ink} strokeDasharray={`${length * part} ${length * 2}`} /> : null}
        </g>
      ))}
      {pen && active && end && leave < 1 ? (
        <g transform={`translate(${end.x + ((next?.x ?? end.x) - end.x) * move + leave * height * 0.5} ${end.y + ((next?.y ?? end.y) - end.y) * move + leave * height}) rotate(34)`} stroke={palette.ink} strokeWidth={5}>
          <path d="M -9 -30 L -4 0 L 4 0 L 9 -30 Z" fill={active.stroke ?? palette.ink} />
          <path d="M -21 -62 Q -20 -34 -11 -28 H 11 Q 20 -34 21 -62 Z" fill="#C9D3DA" />
          <rect x={-24} y={-262} width={48} height={202} rx={9} fill="#F7FAFB" />
          <rect x={-24} y={-262} width={48} height={50} rx={9} fill={active.stroke ?? palette.ink} />
          <path d="M -24 -120 H 24 M -24 -180 H 24" fill="none" />
        </g>
      ) : null}
    </g>
  );
};
