import { finite, MotionStudioError } from "../core/errors";
import { useClock, useStagger } from "../core/hooks";
import { motionAt } from "../core/motion";
import { useStyle } from "../styles/context";
import { useFormat } from "../timeline/context";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** 0 while away, 1 while there. */
const usePresence = (at: number, out: number | undefined) => {
  const { motion } = useStyle();
  const { time } = useClock();
  const come = motionAt(time, { from: 0, to: 1, at, duration: "medium", ease: "enter" }, motion);
  return come - (out === undefined ? 0 : motionAt(time, { from: 0, to: 1, at: out, duration: "fast", ease: "exit" }, motion));
};

export interface CalloutProps {
  /** The spot it points at, in pixels of the stage. `screenPointAt` gives it for a 3D object. */
  x: number;
  /** The spot it points at, in pixels from the top of the stage. */
  y: number;
  /** One or two words. "\n" starts a second, smaller line. */
  children: string;
  /** Where the words are, seen from the spot. Default [90, -110]: up and to the right. */
  offset?: readonly [number, number];
  /** Seconds into the scene at which it appears. Default 0. */
  at?: number;
  /** Seconds into the scene at which it leaves. Default: it stays. */
  out?: number;
  /** Font size. Default 40. */
  size?: number;
  /** Colour of words and line. Default: the style's ink. */
  color?: string;
}

/**
 * Names a part of the picture: a dot, a line that draws itself, and the words. Use inside a `Stage`.
 * A `Camera` around it enlarges it too: divide `size` and `offset` by the zoom to keep it as it is.
 * @capability typography
 * @preview labels
 * @example <Callout x={960} y={540} at={useCue("nucleus")}>Nucleus</Callout>
 */
export const Callout = ({ x, y, children, offset = [90, -110], at = 0, out, size = 40, color }: CalloutProps) => {
  const { palette } = useStyle();
  const p = usePresence(at, out);
  if (p <= 0) return null;
  const [dx, dy] = offset;
  const side = dx < 0 ? -1 : 1;
  const ink = color ?? palette.ink;
  const [first = "", ...more] = children.split("\n");
  const bend = [x + dx * clamp(p * 1.6), y + dy * clamp(p * 1.6)] as const;
  const end = bend[0] + side * size * 0.9 * clamp(p * 2 - 1);
  return (
    <g fill={ink}>
      <circle cx={x} cy={y} r={size * 0.2 * clamp(p * 3)} fill={palette.accent} stroke={ink} strokeWidth={3} />
      <path d={`M ${x} ${y} L ${bend[0]} ${bend[1]} H ${end}`} fill="none" stroke={ink} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      <g opacity={clamp(p * 2.5 - 1.4)} textAnchor={side < 0 ? "end" : "start"}>
        <text x={x + dx + side * size * 1.25} y={y + dy + size * 0.35} fontSize={size} fontWeight={800}>{first}</text>
        {more.map((line, i) => <text key={i} x={x + dx + side * size * 1.25} y={y + dy + size * (1.35 + i)} fontSize={size * 0.72} opacity={0.85}>{line}</text>)}
      </g>
    </g>
  );
};

export interface LowerThirdProps {
  /** Who or what: the large line. */
  title: string;
  /** Role, place or date: the small line. */
  detail?: string;
  /** Seconds into the scene at which it appears. Default 0.4. */
  at?: number;
  /** Seconds into the scene at which it leaves. Default: it stays. */
  out?: number;
  /** Default "left". */
  side?: "left" | "right";
}

/**
 * Introduces a person, place or time at the bottom of the frame. Place it beside a `Stage`, not inside it.
 * @capability typography
 * @preview labels
 * @example <LowerThird title="Ada Lovelace" detail="Mathematician, 1815 to 1852" at={1} out={5} />
 */
export const LowerThird = ({ title, detail, at = 0.4, out, side = "left" }: LowerThirdProps) => {
  const { palette, type } = useStyle();
  const { width, height, safe } = useFormat();
  const p = usePresence(at, out);
  const size = Math.min(width, height) * 0.058;
  const line = (late: number) => `translateY(${(1 - clamp(p * 1.5 - late)) * 1.5}em)`;
  return (
    <div style={{ position: "absolute", [side]: safe[side], bottom: safe.bottom + height * 0.02, display: "flex", flexDirection: side === "left" ? "row" : "row-reverse", gap: size * 0.5, color: palette.ink, textAlign: side }}>
      <div style={{ width: size * 0.13, backgroundColor: palette.accent, transform: `scaleY(${clamp(p * 1.6)})`, transformOrigin: "50% 100%" }} />
      <div>
        <div style={{ overflow: "hidden", padding: "0.1em 0", fontFamily: `"${type.display}"`, fontWeight: type.displayWeight, fontSize: size, lineHeight: 1.1, letterSpacing: `${type.tracking}em` }}>
          <div style={{ transform: line(0.15) }}>{title}</div>
        </div>
        {detail === undefined ? null : (
          <div style={{ overflow: "hidden", fontFamily: `"${type.body}"`, fontWeight: type.bodyWeight, fontSize: size * 0.56, lineHeight: 1.4 }}>
            <div style={{ transform: line(0.35), opacity: 0.85 }}>{detail}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface StepsProps {
  /** Two to six short steps. */
  items: readonly string[];
  /** Seconds into the scene at which the first appears. Default 0. */
  at?: number;
  /** When each step is spoken about, for example from `useCue`. It lights up then. Replaces `at`. */
  times?: readonly number[];
  /** Left edge, in pixels. Default: the safe area. */
  x?: number;
  /** Middle of the list, in pixels from the top. Default: middle of the frame. */
  y?: number;
  /** Width before a step wraps. Default: the safe area's. */
  width?: number;
  /** Font size. Default: 5.4% of the frame's short side. */
  size?: number;
}

/**
 * A numbered list that grows with the explanation. The step being discussed stands out, earlier ones
 * step back. Place it beside a `Stage`, not inside it.
 * @capability typography
 * @preview labels
 * @example <Steps items={["Boil the water", "Add the tea", "Wait"]} times={[useCue("boil"), useCue("tea"), useCue("wait")]} />
 */
export const Steps = ({ items, at = 0, times, x, y, width, size }: StepsProps) => {
  const { palette, type, shape, motion } = useStyle();
  const format = useFormat();
  const { time } = useClock();
  const startOf = useStagger({ at, gap: 0.9 });
  if (items.length < 2 || items.length > 6) throw new MotionStudioError(`Steps shows 2 to 6 items, got ${items.length}.`);
  if (times && times.length !== items.length) throw new MotionStudioError(`Steps has ${items.length} items, but \`times\` has ${times.length}.`);
  const { safe } = format;
  const em = finite(size ?? Math.min(format.width, format.height) * 0.054, "Steps size");
  const starts = items.map((_, i) => times?.[i] ?? startOf(i));
  return (
    <div style={{ position: "absolute", left: x ?? safe.left, top: y ?? format.height / 2, width: width ?? format.width - safe.left - safe.right, transform: "translateY(-50%)", display: "flex", flexDirection: "column", gap: em * 0.62, fontFamily: `"${type.body}"`, fontWeight: type.bodyWeight, fontSize: em, lineHeight: 1.2, color: palette.ink }}>
      {items.map((item, i) => {
        const start = starts[i] ?? 0;
        const p = motionAt(time, { from: 0, to: 1, at: start, duration: "medium" }, motion);
        const passed = i === items.length - 1 ? 0 : motionAt(time, { from: 0, to: 1, at: starts[i + 1] ?? Infinity, duration: "fast", ease: "linear" }, motion);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: em * 0.6, opacity: clamp(p * 3) * (1 - passed * 0.45) }}>
            <div
              style={{
                flex: "none", width: em * 1.55, height: em * 1.55, borderRadius: Math.min(shape.radius * 1.4, em), transform: `scale(${Math.max(0, p)})`,
                display: "grid", placeItems: "center", fontFamily: `"${type.display}"`, fontWeight: type.displayWeight, lineHeight: 1,
                backgroundColor: passed > 0.5 ? palette.muted : palette.accent, color: palette.background,
                border: shape.outline > 0 ? `${shape.outline * 0.7}px solid ${palette.ink}` : undefined, boxSizing: "border-box",
              }}
            >
              {i + 1}
            </div>
            <div style={{ transform: `translateX(${(1 - p) * em}px)` }}>{item}</div>
          </div>
        );
      })}
    </div>
  );
};

export interface SpeechBubbleProps {
  /** A few words. Use "\n" to choose where lines break. */
  children: string;
  /** Where the tail points, in pixels: beside the speaker's mouth. */
  x: number;
  /** Where the tail points, in pixels from the top. */
  y: number;
  /** Which way the bubble sits from there. Default "right". */
  side?: "left" | "right";
  /** Seconds into the scene at which it pops up. Default 0. */
  at?: number;
  /** Seconds into the scene at which it leaves. Default: it stays. */
  out?: number;
  /** Font size. Default: 5% of the frame's short side. */
  size?: number;
  /** A cloud with dots, for what nobody says aloud. Default false. */
  thought?: boolean;
}

/**
 * What a character says or thinks, as in a comic. Good for silent jokes. Place it beside a `Stage`, not inside it.
 * @capability typography
 * @preview labels
 * @example <SpeechBubble x={760} y={420} at={1.2}>{"It worked\nyesterday."}</SpeechBubble>
 */
export const SpeechBubble = ({ children, x, y, side = "right", at = 0, out, size, thought = false }: SpeechBubbleProps) => {
  const { palette, type, shape, motion } = useStyle();
  const format = useFormat();
  const { time } = useClock();
  const em = size ?? Math.min(format.width, format.height) * 0.05;
  const grown = motionAt(time, { from: 0, to: 1, at, duration: "fast", ease: "overshoot" }, motion);
  const gone = out === undefined ? 0 : motionAt(time, { from: 0, to: 1, at: out, duration: "quick", ease: "exit" }, motion);
  const scale = Math.max(0, grown - gone);
  if (scale === 0) return null;
  const right = side === "right" ? 1 : -1;
  const line = Math.max(5, shape.outline);
  const ink = palette.line ?? palette.ink;
  // White paper and dark words in every style, or the bubble would get lost in the picture.
  const paper = "#FFFDF8";
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
      <svg width={1} height={1} overflow="visible" style={{ position: "absolute" }} fill={paper} stroke={ink} strokeWidth={line} strokeLinejoin="round">
        {thought ? (
          <><circle cx={right * em * 0.2} cy={-em * 0.1} r={em * 0.17} /><circle cx={right * em * 0.75} cy={-em * 0.7} r={em * 0.28} /></>
        ) : <path d={`M 0 0 L ${right * em * 0.75} ${-em * 1.7} H ${right * em * 2} Z`} />}
      </svg>
      <div
        style={{
          position: "absolute", bottom: em * 1.05, [side === "right" ? "left" : "right"]: em * 0.3, whiteSpace: "pre", textAlign: "center",
          padding: `${em * 0.55}px ${em * 0.9}px`, borderRadius: thought ? em * 2 : em * 0.9, border: `${line}px solid ${ink}`, backgroundColor: paper, color: "#221B2B",
          fontFamily: `"${type.body}"`, fontWeight: Math.max(600, type.bodyWeight), fontSize: em, lineHeight: 1.2,
        }}
      >
        {children}
      </div>
      {thought ? null : (
        <svg width={1} height={1} overflow="visible" style={{ position: "absolute" }}>
          <path d={`M ${right * em * 0.86} ${-em * 1.05 - line * 1.1} H ${right * em * 1.42}`} stroke={paper} strokeWidth={line * 1.6} />
        </svg>
      )}
    </div>
  );
};
