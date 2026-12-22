import { useId } from "react";
import { useClock } from "../core/hooks";
import { oscillate } from "../core/principles";
import { useStyle } from "../styles/context";

export interface MugProps {
  /** Default: the style's surface colour. */
  color?: string;
  /** Band round the mug. Default: the style's accent. */
  band?: string;
  /** Colour of the drink. Default tea. */
  drink?: string;
  /** How full, 0 to 1. Default 0.8. */
  fill?: number;
  /** Where the hand holds it. "handle" goes with the hand shape "grip", "cup" with "hold". Default "handle". */
  by?: "handle" | "cup";
  /** Degrees. Positive leans it away from the holding hand, as for a sip. The drink stays level. Default 0. */
  tilt?: number;
  /** Warm vapour above the drink. Default true. */
  steam?: boolean;
  /** Default 1: about 90 units tall, made for a hand of `Character` at the same scale. */
  size?: number;
}

/**
 * A mug. To hold and drink from it use `things.mug()`. The hand is at 0: closed round the handle with `hands: { right: "grip" }`, or round the
 * cup with "hold" and `by="cup"`. The rim is about 46 units above the hand, and the cup reaches 108 units
 * away from it.
 * @capability objects
 * @preview objects
 * @example <Mug band="#EE4266" />
 */
export const Mug = ({ color, band, drink = "#B5651D", fill = 0.8, tilt = 0, steam = true, size = 1, by = "handle" }: MugProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { time } = useClock();
  const { palette, shape } = useStyle();
  const line = { stroke: shape.outline > 0 ? (palette.line ?? palette.ink) : "none", strokeWidth: shape.outline * 1.1, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const body = "M -42 -46 L 42 -46 C 42 8 38 40 26 44 L -26 44 C -38 40 -42 8 -42 -46 Z";
  // Held by the handle it is drawn the other way round, with the cup away from the hand.
  const lean = by === "handle" ? -tilt : tilt;
  const level = -46 + (1 - fill) * 74;
  return (
    <g transform={by === "handle" ? `scale(${size}) rotate(${tilt}) translate(66 4) rotate(${-tilt}) scale(-1 1)` : `scale(${size})`}>
      {steam && fill > 0 && Math.abs(tilt) < 4 ? [-16, 10].map((x, i) => {
        const age = (time * 0.45 + i * 0.5) % 1;
        const sway = oscillate(time, { period: 2.1, phase: i * 0.4, amplitude: 9 });
        return (
          <path
            key={x} d={`M ${x} ${-62 - age * 34} q ${12 + sway} -16 0 -32 q ${-12 + sway} -16 0 -32`}
            fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" opacity={0.6 * Math.sin(Math.PI * age)}
          />
        );
      }) : null}
      <g transform={`rotate(${lean})`}>
        <path d="M 38 -26 C 78 -34 78 26 34 18" fill="none" stroke={line.stroke === "none" ? (color ?? palette.surface) : line.stroke} strokeWidth={13 + line.strokeWidth * 1.6} strokeLinecap="round" />
        <path d="M 38 -26 C 78 -34 78 26 34 18" fill="none" stroke={color ?? palette.surface} strokeWidth={13} strokeLinecap="round" />
        <path d={body} fill={color ?? palette.surface} {...line} />
        <clipPath id={`${id}-cup`}><path d={body} /></clipPath>
        <g clipPath={`url(#${id}-cup)`}>
          <path d="M -60 -4 Q 0 12 60 -4 L 60 12 Q 0 28 -60 12 Z" fill={band ?? palette.accent} />
        </g>
        <ellipse cy={-46} rx={42} ry={11} fill={color ?? palette.surface} {...line} />
        <clipPath id={`${id}-rim`}><ellipse cy={-46} rx={38} ry={8} /></clipPath>
        {fill > 0 ? (
          <g clipPath={`url(#${id}-rim)`}>
            <ellipse cy={-46} rx={42} ry={11} fill={palette.ink} opacity={0.25} />
            {/* Turned back by the tilt, so the surface stays level. */}
            <g transform={`translate(0 -46) rotate(${-lean})`}><rect x={-60} y={-9 + Math.min(12, (level + 46) * 0.25)} width={120} height={40} fill={drink} /></g>
          </g>
        ) : null}
      </g>
    </g>
  );
};
