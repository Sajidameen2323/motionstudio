import { useLayoutEffect, useState } from "react";
import { useDelayRender } from "remotion";
import { finite, MotionStudioError } from "../core/errors";
import { useClock, useStagger } from "../core/hooks";
import { motionAt } from "../core/motion";
import { fontsOf, useStyle } from "../styles/context";
import type { StyleDefinition } from "../styles/types";
import { useFormat } from "../timeline/context";

interface Measured {
  /** Of text set at 100 pixels. */
  width: number;
  up: number;
}

let pencil: CanvasRenderingContext2D | null = null;
const measure = (text: string, { display, displayWeight, tracking }: StyleDefinition["type"]): Measured => {
  pencil ??= document.createElement("canvas").getContext("2d");
  if (!pencil) return { width: text.length * 50, up: 72 };
  pencil.font = `${displayWeight} 100px "${display}"`;
  return {
    width: Math.max(1, pencil.measureText(text).width + tracking * 100 * [...text].length),
    // Capitals only, so every line sits equally tight.
    up: pencil.measureText("H").actualBoundingBoxAscent,
  };
};

/** Widths are only true once the font is there. The frame waits for it. */
const useFontReady = (style: StyleDefinition): boolean => {
  const { promise, done } = fontsOf(style);
  const [ready, setReady] = useState(done);
  const { delayRender, continueRender } = useDelayRender();
  useLayoutEffect(() => {
    if (ready) return;
    const handle = delayRender("Measuring text");
    void promise.then(() => {
      setReady(true);
      continueRender(handle);
    });
    return () => continueRender(handle);
  }, [ready, promise, delayRender, continueRender]);
  return ready;
};

export interface BigWordsProps {
  /** The words, one to seven lines separated by "\n". Every line is made as wide as the block. */
  children: string;
  /** Seconds into the scene at which the first line lands. Default 0. */
  at?: number;
  /** When each line lands, for example from `useCue`. Replaces `at`. */
  times?: readonly number[];
  /** Seconds into the scene at which it leaves again. Default: it stays. */
  out?: number;
  /** How lines arrive: "slam" from close to the viewer, "slide" from alternating sides, "rise" from below. Default "slam". */
  enter?: "slam" | "slide" | "rise";
  /** Lines in the accent colour, counted from 0. Default: none. */
  accent?: readonly number[];
  /** Keep the capitals as written. Default false: everything is in capitals. */
  asWritten?: boolean;
  /** Middle of the block, in pixels. Default: middle of the safe area. */
  x?: number;
  /** Middle of the block, in pixels from the top. Default: middle of the safe area. */
  y?: number;
  /** Width of the block. Default: the safe area's. */
  width?: number;
  /** Tallest the block may be. It shrinks to fit. Default: the safe area's height. */
  height?: number;
}

/**
 * A poster of words: each line is as wide as the block, so short words become huge. The centre of
 * a kinetic typography video. Place it beside a `Stage`, not inside it.
 * @capability typography
 * @preview big-words
 * @example <BigWords times={[0.2, 0.6, 1.1]} accent={[1]}>{"Stop\nscrolling\nand look"}</BigWords>
 */
export const BigWords = ({ children, at = 0, times, out, enter = "slam", accent = [], asWritten = false, x, y, width, height }: BigWordsProps) => {
  const style = useStyle();
  const { palette, type, motion } = style;
  const format = useFormat();
  const { time } = useClock();
  const startOf = useStagger({ at, gap: "beat" });
  const ready = useFontReady(style);
  const lines = children.split("\n").map((line) => (asWritten ? line.trim() : line.trim().toUpperCase())).filter(Boolean);
  if (lines.length < 1 || lines.length > 7) throw new MotionStudioError(`BigWords shows 1 to 7 lines, got ${lines.length}.`);
  if (times && times.length !== lines.length) throw new MotionStudioError(`BigWords has ${lines.length} lines, but \`times\` has ${times.length}.`);
  if (!ready) return null;
  const { safe } = format;
  const wide = finite(width ?? format.width - safe.left - safe.right, "BigWords width");
  const tall = finite(height ?? format.height - safe.top - safe.bottom, "BigWords height");
  const gap = 0.035 * wide;
  const sized = lines.map((text) => {
    const { width: w, up } = measure(text, type);
    const size = (wide / w) * 100;
    return { text, size, up: (up / 100) * size };
  });
  const natural = sized.reduce((sum, { up }) => sum + up, 0) + gap * (sized.length - 1);
  const shrink = Math.min(1, tall / natural);
  const leave = out === undefined ? 0 : motionAt(time, { from: 0, to: 1, at: out, duration: "quick", ease: "exit" }, motion);
  return (
    <div style={{ position: "absolute", left: x ?? safe.left + (format.width - safe.left - safe.right) / 2, top: y ?? safe.top + (format.height - safe.top - safe.bottom) / 2, opacity: 1 - leave, transform: `scale(${1 - leave * 0.12})` }}>
      {sized.map(({ text, size, up }, i) => {
        const above = sized.slice(0, i + 1).reduce((sum, line) => sum + line.up, 0) + gap * i;
        const base = (above - natural / 2) * shrink;
        const start = times?.[i] ?? startOf(i);
        const p = motionAt(time, { from: 0, to: 1, at: start, duration: "fast" }, motion);
        if (time < start) return null;
        const away = 1 - p;
        const move = {
          slam: `scale(${1 + away * 1.4})`,
          slide: `translateX(${(i % 2 === 0 ? -1 : 1) * away * format.width}px)`,
          rise: `translateY(${away * up * 1.1}px)`,
        }[enter];
        return (
          <svg key={i} width={1} height={1} overflow="visible" style={{ position: "absolute", left: 0, top: 0 }}>
            <g
              style={{ transformOrigin: `0px ${base - (up * shrink) / 2}px`, transform: move, opacity: enter === "slam" ? Math.min(1, p * 3) : 1 }}
            >
              <text
                y={base} textAnchor="middle" fontFamily={`"${type.display}"`} fontWeight={type.displayWeight} fontSize={size * shrink}
                letterSpacing={`${type.tracking}em`} fill={accent.includes(i) ? palette.accent : palette.ink}
              >
                {text}
              </text>
            </g>
          </svg>
        );
      })}
    </div>
  );
};
