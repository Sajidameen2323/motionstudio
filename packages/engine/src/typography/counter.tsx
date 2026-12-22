import type { Ease } from "../core/easing";
import { finite } from "../core/errors";
import { useMotion } from "../core/hooks";
import type { Duration } from "../core/tokens";
import { useStyle } from "../styles/context";
import { useFormat } from "../timeline/context";

export interface CounterProps {
  /** Final value. */
  to: number;
  /** Starting value. Default 0. */
  from?: number;
  /** Seconds into the scene at which counting starts. Default 0. */
  at?: number;
  /** Default "grand". */
  duration?: Duration;
  /** Default "glide": quick in the middle, slow enough to read at the end. */
  ease?: Ease;
  /** Digits after the decimal point. Default 0. */
  decimals?: number;
  /** Text before the number, for example "$". */
  prefix?: string;
  /** Text after the number, for example "%". */
  suffix?: string;
  /** Font size in pixels of the video format. Default: a fifth of the frame's short side. */
  size?: number;
  /** Default: the style's ink. */
  color?: string;
  /** Horizontal alignment, and which edge `x` refers to. Default "center". */
  align?: "left" | "center" | "right";
  /** Pixels from the left. Default: middle of the frame. */
  x?: number;
  /** Vertical middle, in pixels from the top. Default: middle of the frame. */
  y?: number;
}

/**
 * A number that counts to its value. Digits have equal widths, so the number does not jitter.
 * @capability typography
 * @preview typography
 * @example <Counter to={24} suffix=" fps" at={0.5} />
 */
export const Counter = ({
  to, from = 0, at = 0, duration = "grand", ease = "glide", decimals = 0, prefix = "", suffix = "",
  size, color, align = "center", x, y,
}: CounterProps) => {
  const { palette, type } = useStyle();
  const { width, height } = useFormat();
  const value = useMotion({ from: finite(from, "Counter from"), to, at, duration, ease });
  const digits = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
  const shift = { left: 0, center: -50, right: -100 }[align];
  return (
    <div
      style={{
        position: "absolute", left: x ?? width / 2, top: y ?? height / 2,
        transform: `translate(${shift}%, -50%)`, whiteSpace: "pre", lineHeight: 1, fontVariantNumeric: "tabular-nums",
        fontFamily: `"${type.display}"`, fontWeight: type.displayWeight,
        fontSize: size ?? Math.min(width, height) * 0.2, color: color ?? palette.ink,
      }}
    >
      {prefix}
      {[...digits].map((character, index) => (
        /\d/.test(character) ? (
          // An invisible 0 gives every digit its room, also in fonts with very wide letters.
          <span key={digits.length - index} style={{ display: "inline-grid", minWidth: "0.64em", justifyItems: "center" }}>
            <span style={{ gridArea: "1 / 1", visibility: "hidden" }}>0</span>
            <span style={{ gridArea: "1 / 1" }}>{character}</span>
          </span>
        ) : <span key={digits.length - index}>{character}</span>
      ))}
      {suffix}
    </div>
  );
};
