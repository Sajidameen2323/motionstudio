import { Fragment, type CSSProperties, type ReactNode } from "react";
import type { Ease } from "../core/easing";
import { MotionStudioError, pick } from "../core/errors";
import { useClock, useStagger } from "../core/hooks";
import { motionAt } from "../core/motion";
import type { Duration, Gap } from "../core/tokens";
import { useStyle } from "../styles/context";
import { letterShadow } from "../styles/material";
import { useFormat } from "../timeline/context";

/** Progress runs from 0 (hidden) to 1 (in place). Overshooting eases pass 1 on the way. */
type Reveal = (progress: number) => { style: CSSProperties; masked?: boolean };

/**
 * Ways for text to appear and leave.
 * - `rise`: slides up from behind an invisible edge. Titles and statements.
 * - `pop`: scales up from nothing. Single words with energy.
 * - `drift`: fades in while settling a short distance. Quiet, secondary lines.
 * - `type`: appears at once, unit by unit. Use with `by="letter"` for a typed look.
 * @capability typography
 * @preview typography
 * @example <Text reveal="rise" by="word">Pictures stand still.</Text>
 */
export const textReveals = {
  // 1.4em clears the mask even for ascenders and dots.
  // By its own height, so that a block of several lines is hidden completely too.
  rise: (p: number) => ({ masked: true, style: { transform: `translateY(calc(${1 - p} * (100% + 0.35em)))` } }),
  pop: (p: number) => ({
    style: { transform: `scale(${Math.max(0, p)})`, transformOrigin: "50% 70%" },
  }),
  drift: (p: number) => ({
    style: { opacity: Math.min(1, Math.max(0, p)), transform: `translateY(${(1 - p) * 0.35}em)` },
  }),
  type: (p: number) => ({ style: { visibility: p > 0 ? "visible" : "hidden" } }),
} satisfies Record<string, Reveal>;

export type TextRevealName = keyof typeof textReveals;

export interface TextProps {
  /** The words. Use "\n" to choose where lines break. */
  children: string;
  /** "display" for headlines, "body" for reading text. Default "display". */
  role?: "display" | "body";
  /** Font size in pixels of the video format. Default depends on role and format. */
  size?: number;
  /** Default: the style's ink. */
  color?: string;
  /** Horizontal alignment, and which edge `x` refers to. Default "center". */
  align?: "left" | "center" | "right";
  /** Pixels from the left. Default: the matching edge, or middle, of the safe area. */
  x?: number;
  /** Vertical middle of the block, in pixels from the top. Default: middle of the frame. */
  y?: number;
  /** Widest the block may be before it wraps. Default: the safe area's width. */
  width?: number;
  /** How it appears. Default "rise". */
  reveal?: TextRevealName;
  /** What moves as one piece. Default "word". */
  by?: "letter" | "word" | "line" | "all";
  /** Seconds into the scene at which the first piece starts. Below 0, such as -1, it is already there in the first frame. Default 0. */
  at?: number;
  /** Start time of every piece, for example word times from `useNarration`. Replaces `at` and `gap`. */
  times?: readonly number[];
  /** Time each piece takes. Default "medium". */
  duration?: Duration;
  /** Delay between pieces. Default depends on `by`. */
  gap?: Gap;
  /** Default: the style's easing. */
  ease?: Ease;
  /** Seconds into the scene at which it leaves again. Default: it stays. */
  out?: number;
  /** Words to show in the accent colour. Punctuation and case are ignored. */
  emphasis?: readonly string[];
  /** Draw a line under, or a marker block behind, the emphasised words. Default "none". */
  mark?: "none" | "underline" | "marker";
}

const plain = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Animated text, placed in pixels of the video format. Put it beside a `Stage`, not inside it:
 * a stage holds SVG. Emphasis marks draw themselves once their word has arrived.
 * @capability typography
 * @preview typography
 * @example <Text y={400} size={140} emphasis={["motion"]} mark="underline">This is motion</Text>
 */
export const Text = ({
  children, role = "display", size, color, align = "center", x, y, width, reveal = "rise",
  by = "word", at = 0, times, duration = "medium", gap, ease, out, emphasis = [], mark = "none",
}: TextProps) => {
  const { palette, type, motion, medium } = useStyle();
  const format = useFormat();
  const { time } = useClock();
  const startOf = useStagger({ at, gap: gap ?? { letter: "tight" as const, word: "normal" as const, line: "loose" as const, all: 0 }[by] });
  const leaveAt = useStagger({ at: out ?? 0, gap: 0.02 });
  const show = pick<Reveal>(textReveals, reveal, "text reveal");
  const display = role === "display";

  const lines = children.split("\n").map((line) => line.split(/\s+/).filter(Boolean));
  const units = {
    all: 1,
    line: lines.length,
    word: lines.flat().length,
    letter: lines.flat().reduce((sum, word) => sum + [...word].length, 0),
  }[by];
  if (times && times.length !== units) {
    throw new MotionStudioError(
      `Text "${children}" has ${units} pieces by ${by}, but \`times\` has ${times.length}.`,
    );
  }
  const unknown = emphasis.find((word) => !lines.flat().some((other) => plain(other) === plain(word)));
  if (unknown !== undefined) {
    throw new MotionStudioError(`Cannot emphasise "${unknown}": it is not in "${children}".`);
  }

  const startAt = (unit: number) => times?.[unit] ?? startOf(unit);
  const piece = (unit: number, key: number, content: ReactNode, block = false) => {
    const arrive = motionAt(
      time,
      { from: 0, to: 1, at: startAt(unit), duration, ...(ease === undefined ? {} : { ease }) },
      motion,
    );
    const leave =
      out === undefined
        ? 0
        : motionAt(time, { from: 0, to: 1, at: leaveAt(unit), duration: "fast", ease: "exit" }, motion);
    const { style, masked } = show(arrive - leave);
    const display = block ? "block" : "inline-block";
    const inner = <span key={key} style={{ display, ...style }}>{content}</span>;
    return masked ? (
      <span key={key} style={{ display, clipPath: "inset(-0.14em -0.4em -0.24em -0.4em)" }}>{inner}</span>
    ) : (
      inner
    );
  };

  let wordIndex = 0;
  let letterIndex = 0;
  const renderWord = (word: string, key: number, line: number) => {
    const unit = wordIndex++;
    const firstLetter = letterIndex;
    const letters = [...word];
    letterIndex += letters.length;
    const marked = emphasis.some((other) => plain(other) === plain(word));
    const arrival = startAt({ all: 0, line, word: unit, letter: firstLetter + letters.length - 1 }[by]);
    const drawn =
      marked && mark !== "none"
        ? motionAt(time, { from: 0, to: 1, at: arrival + 0.25, duration: "medium", ease: "move" }, motion) -
          (out === undefined ? 0 : motionAt(time, { from: 0, to: 1, at: out, duration: "quick", ease: "exit" }, motion))
        : 0;
    const onMarker = marked && mark === "marker";
    const content = by === "letter" ? letters.map((letter, i) => piece(firstLetter + i, i, letter)) : word;
    return (
      <span
        key={key}
        style={{
          display: "inline-block", position: "relative", whiteSpace: "nowrap",
          color: marked && !onMarker ? palette.accent : undefined,
        }}
      >
        {marked && mark !== "none" ? (
          <span
            style={{
              position: "absolute", left: "-0.06em", right: "-0.06em", transformOrigin: "0 50%",
              transform: `scaleX(${drawn})`, borderRadius: "0.06em",
              ...(onMarker
                ? { top: "0.08em", bottom: "-0.06em", backgroundColor: palette.series[1] }
                : { bottom: "-0.14em", height: "0.08em", backgroundColor: palette.accent }),
            }}
          />
        ) : null}
        <span style={{ position: "relative" }}>{by === "word" ? piece(unit, 0, content) : content}</span>
      </span>
    );
  };

  const body = lines.map((words, line) => {
    const content = words.map((word, index) => (
      <Fragment key={index}>
        {index > 0 ? " " : null}
        {renderWord(word, index, line)}
      </Fragment>
    ));
    return <div key={line}>{by === "line" ? piece(line, 0, content, true) : content}</div>;
  });

  const { safe } = format;
  const safeWidth = format.width - safe.left - safe.right;
  const anchor = { left: 0, center: 0.5, right: 1 }[align];
  return (
    <div
      style={{
        position: "absolute", left: x ?? safe.left + safeWidth * anchor, top: y ?? format.height / 2,
        width: width ?? safeWidth, transform: `translate(${-anchor * 100}%, -50%)`, textAlign: align,
        fontFamily: `"${display ? type.display : type.body}"`,
        fontWeight: display ? type.displayWeight : type.bodyWeight,
        fontSize: size ?? Math.min(format.width, format.height) * (display ? 0.13 : 0.045),
        letterSpacing: display ? `${type.tracking}em` : undefined,
        // An underline needs room above the next line.
        lineHeight: display ? type.leading * (mark === "underline" ? 1.24 : 1.08) : 1.35,
        color: color ?? palette.ink,
        textShadow: display ? letterShadow(medium.relief, palette.line ?? palette.ink, color ?? palette.ink) : undefined,
      }}
    >
      {by === "all" ? piece(0, 0, body, true) : body}
    </div>
  );
};
