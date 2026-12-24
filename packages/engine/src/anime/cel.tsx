import { useId, type ReactNode } from "react";
import { finite, MotionStudioError } from "../core/errors";
import { useStyle } from "../styles/context";

const numbers = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

export interface CelProps {
  /** Where the light comes from, in degrees: -90 is above, -135 the upper left, 0 the right. Default -125. */
  light?: number;
  /** Width of the hard shadow on the side away from the light, in the units of the drawing. 0 leaves it out. Default 26. */
  shade?: number;
  /** Colour the shadow is multiplied with. Cold and violet for skin and cloth, never grey. Default "#7A6A9C". */
  shadeColor?: string;
  /** Thickness of the ink line around the outside, in the units of the drawing. 0 leaves it out. Default 5. */
  ink?: number;
  /** Colour of the ink line. Default: the style's line. */
  inkColor?: string;
  /** Colour of a thin, hard edge of light from behind. It lifts a dark figure off a dark picture. Default: none. */
  rim?: string;
  /** Where that light comes from, in degrees. Default: opposite `light`. */
  rimFrom?: number;
  /** Width of the edge of light. Default 6. */
  rimWidth?: number;
  /** Fills the whole outline with this colour, details and all: a figure that is only a shape. */
  flat?: string;
  children?: ReactNode;
}

/**
 * Turns flat shapes into an anime cel: an ink line, one hard shadow and an edge of light, all worked out from the outline.
 * Draw plain colours and wrap each form that has a volume of its own (head, arm, cloak) in one. Use inside a `Stage`.
 * @capability anime
 * @preview anime
 * @example <Cel light={-60} rim="#FF9A5C"><path d={cloak} fill="#8E2A22" /></Cel>
 */
export const Cel = ({
  light = -125, shade = 26, shadeColor = "#7A6A9C", ink = 5, inkColor, rim, rimFrom, rimWidth = 6, flat, children,
}: CelProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { palette } = useStyle();
  for (const [name, value] of Object.entries({ shade, ink, rimWidth })) {
    if (finite(value, `Cel \`${name}\``) < 0) throw new MotionStudioError(`Cel \`${name}\` cannot be negative, got ${value}.`);
  }
  const towards = (degrees: number, far: number) => {
    const angle = (finite(degrees, "Cel light") * Math.PI) / 180;
    return { dx: Math.cos(angle) * far, dy: Math.sin(angle) * far };
  };
  const [r = 1, g = 1, b = 1] = numbers(shadeColor);
  const back = towards(rimFrom ?? light + 180, -rimWidth);
  return (
    <>
      <filter id={id} filterUnits="userSpaceOnUse" x="-100%" y="-100%" width="300%" height="300%" colorInterpolationFilters="sRGB">
        {ink > 0 ? (
          <>
            {/* Softened and made hard again, not dilated: that would cut every tip off square. Here the line thins out towards it. */}
            <feGaussianBlur in="SourceAlpha" stdDeviation={ink * 0.88} />
            <feComponentTransfer result="fat"><feFuncA type="linear" slope="14" intercept="-1.35" /></feComponentTransfer>
            <feFlood floodColor={inkColor ?? palette.line ?? palette.ink} />
            <feComposite in2="fat" operator="in" result="line" />
          </>
        ) : null}
        {shade > 0 ? (
          <>
            {/* The outline is softened, moved to the light and made hard again. What it leaves uncovered is in shadow. */}
            <feGaussianBlur in="SourceAlpha" stdDeviation={shade * 0.45} />
            <feOffset {...towards(light, shade)} />
            <feComponentTransfer result="lit"><feFuncA type="linear" slope="14" intercept="-6.5" /></feComponentTransfer>
            <feColorMatrix in="SourceGraphic" values={`${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`} />
            <feComposite in2="lit" operator="out" result="shadow" />
          </>
        ) : null}
        {flat ? (
          <>
            <feFlood floodColor={flat} />
            <feComposite in2="SourceAlpha" operator="in" result="shape" />
          </>
        ) : null}
        {rim ? (
          <>
            <feOffset in="SourceAlpha" {...back} result="covered" />
            <feFlood floodColor={rim} />
            <feComposite in2="SourceAlpha" operator="in" />
            <feComposite in2="covered" operator="out" result="edge" />
          </>
        ) : null}
        <feMerge>
          {ink > 0 ? <feMergeNode in="line" /> : null}
          <feMergeNode in="SourceGraphic" />
          {shade > 0 ? <feMergeNode in="shadow" /> : null}
          {flat ? <feMergeNode in="shape" /> : null}
          {rim ? <feMergeNode in="edge" /> : null}
        </feMerge>
      </filter>
      <g filter={`url(#${id})`}>{children}</g>
    </>
  );
};
