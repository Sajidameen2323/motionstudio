import { brightness, tint } from "../core/color";
import type { CharacterDesign } from "./design";
import type { Paint } from "./paint";
import type { Point } from "./pose";

const WHITE = "#FFFDF7";

/** A foot in its shoe. `forward` is where the toes point: 0 to the viewer, 1 to the right. */
export const Foot = ({ foot, side, forward, design, paint }: { foot: Point; side: number; forward: number; design: CharacterDesign; paint: Paint }) => {
  const { colors, outfit } = design;
  const facing = side * (1 - Math.abs(forward)) + forward;
  // Laces and soles must show on white shoes too.
  const laces = brightness(colors.shoes) > 215 ? tint(colors.shoes, paint.ink, 0.28) : tint(colors.shoes, WHITE, 0.85);
  return (
    <>
      {/* A turning foot passes through a narrower front view instead of vanishing. */}
      <g transform={`translate(${foot.x} ${foot.y}) scale(${(facing < 0 ? -1 : 1) * Math.max(0.6, Math.abs(facing))} 1)`}>
        {outfit.shoes === "sandals" ? (
          <>
            <path d="M -24 -10 C -28 -44 -14 -58 12 -48 C 34 -38 62 -34 64 -10 Z" fill={colors.skin} {...paint.outline} />
            <path d="M 52 -14 L 52 -20 M 40 -14 L 40 -22" {...paint.stroke} strokeWidth={5} />
            <path d="M 2 -12 Q 14 -30 34 -27 Q 24 -40 10 -46" fill="none" stroke={colors.shoes} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M -32 -4 L 70 -4" stroke={colors.shoes} strokeWidth={15} strokeLinecap="round" />
          </>
        ) : (
          <>
            {outfit.shoes === "high-tops" ? (
              <>
                <path d="M -30 -10 C -34 -40 -32 -70 -30 -92 L 26 -92 C 26 -74 28 -60 34 -44 Z" fill={colors.shoes} {...paint.outline} />
                <path d="M -24 -78 L 20 -78" stroke={colors.trim} strokeWidth={9} />
                <path d="M 4 -64 L 20 -62 M 8 -54 L 24 -50" stroke={laces} strokeWidth={5} strokeLinecap="round" />
              </>
            ) : null}
            <path d="M -30 -4 C -36 -50 -8 -62 16 -50 C 34 -44 66 -44 68 -14 L 68 -4 Z" fill={colors.shoes} {...paint.outline} />
            <path d="M -32 -5 L 70 -5" stroke={laces} strokeWidth={11} />
            {paint.outline.strokeWidth > 0 ? <path d="M -34 1 L 72 1" {...paint.stroke} strokeWidth={7} /> : null}
            <path d="M 12 -44 L 22 -32 M 25 -43 L 34 -31" stroke={laces} strokeWidth={5} strokeLinecap="round" />
          </>
        )}
      </g>
    </>
  );
};
