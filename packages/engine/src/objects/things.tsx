import type { ReactNode } from "react";
import type { Thing } from "../characters/doing";
import { useStyle } from "../styles/context";
import { Mug, type MugProps } from "./mug";

const INK = "#2B1B3D";
interface LineProps { color: string; width?: number; children: (line: { stroke: string; strokeWidth: number; strokeLinejoin: "round"; strokeLinecap: "round"; fill: string }) => ReactNode }
/** Gives a drawing the outline of the style. */
const Lined = ({ color, width = 1, children }: LineProps) => {
  const { palette, shape } = useStyle();
  return <>{children({ stroke: shape.outline > 0 ? (palette.line ?? palette.ink) : "none", strokeWidth: shape.outline * width, strokeLinejoin: "round", strokeLinecap: "round", fill: color })}</>;
};

/**
 * Things to put into a character's hand with `holding`, and to use with `doing`. Each knows how it is gripped and
 * which part has to meet the mouth, the cup or the paper.
 * - `mug`: drink. `by: "handle"` is held by the handle, "cup" by the cup itself. - `kettle`: pour, carry.
 * - `snack`: eat. - `phone`: call. - `pen`: write. - `spoon`: stir. - `book`: read. - `box`: lift. - `bag`: carry.
 * For anything else write `{ hand, points, draw }` yourself: see `Thing`.
 * @capability objects
 * @preview doings
 * @example holding={{ right: things.mug({ by: "cup", drink: "#5B3A21" }) }}
 */
export const things = {
  mug: (mug: Omit<MugProps, "tilt" | "size"> = {}): Thing => mug.by === "cup"
    ? { hand: "hold", points: { rim: { x: 41, y: -46 }, spout: { x: 41, y: -46 }, middle: { x: 0, y: 0 } }, pours: mug.drink ?? "#B5651D", draw: ({ tilt }) => <Mug {...mug} tilt={tilt} /> }
    : { hand: "grip", points: { rim: { x: 107, y: -42 }, spout: { x: 107, y: -42 }, middle: { x: 66, y: 4 } }, pours: mug.drink ?? "#B5651D", draw: ({ tilt }) => <Mug {...mug} tilt={tilt} /> },
  kettle: ({ color = "#A9B4C2", pours = "#B5651D" }: { color?: string; pours?: string } = {}): Thing => ({
    hand: "carry", points: { spout: { x: 98, y: 18 }, middle: { x: 10, y: 60 } }, pours,
    draw: ({ tilt }) => (
      <Lined color={color} width={1.5}>
        {(line) => (
          <g transform={`rotate(${tilt}) scale(0.64)`}>
            <path d="M -62 74 C -66 -22 66 -22 62 74" {...line} fill="none" stroke={line.stroke === "none" ? INK : line.stroke} strokeWidth={17} />
            <path d="M 70 112 Q 116 104 130 22 L 168 34 Q 150 152 88 176 Z" {...line} />
            <path d="M -92 196 C -110 110 -62 70 0 70 C 62 70 110 110 92 196 Z" {...line} />
            <path d="M -66 186 C -80 124 -48 92 -18 88" fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={10} strokeLinecap="round" />
            <path d="M -34 72 Q 0 44 34 72 Z" {...line} />
            <circle cy={50} r={10} {...line} fill="#E4572E" />
          </g>
        )}
      </Lined>
    ),
  }),
  phone: ({ color = "#2B2B36" }: { color?: string } = {}): Thing => ({
    hand: "hold", points: { ear: { x: 2, y: -18 }, middle: { x: 0, y: 0 } },
    draw: ({ tilt }) => <Lined color={color}>{(line) => <g transform={`rotate(${tilt})`}><rect x={-25} y={-58} width={50} height={98} rx={11} {...line} /><circle cy={-44} r={4} fill="#7CC7F2" /></g>}</Lined>,
  }),
  pen: ({ color = "#EE4266" }: { color?: string } = {}): Thing => ({
    hand: "grip", points: { tip: { x: 30, y: 52 } },
    draw: ({ tilt }) => (
      <Lined color={color} width={0.8}>
        {(line) => <g transform={`rotate(${tilt}) rotate(-30)`}><rect x={-8} y={-58} width={16} height={96} rx={4} {...line} /><path d="M -8 38 L 0 60 L 8 38 Z" {...line} fill="#F4E9D8" /></g>}
      </Lined>
    ),
  }),
  spoon: ({ color = "#C9D1DB" }: { color?: string } = {}): Thing => ({
    hand: "grip", points: { tip: { x: 0, y: 96 } },
    draw: ({ tilt }) => <Lined color={color} width={0.8}>{(line) => <g transform={`rotate(${tilt})`}><rect x={-6} y={-44} width={12} height={124} rx={6} {...line} /><ellipse cy={88} rx={15} ry={20} {...line} /></g>}</Lined>,
  }),
  snack: ({ color = "#E8B36A", filling = "#6FB266" }: { color?: string; filling?: string } = {}): Thing => ({
    hand: "hold", points: { bite: { x: 42, y: -6 }, middle: { x: 0, y: 0 } },
    draw: ({ tilt }) => (
      <Lined color={color}>
        {(line) => (
          <g transform={`rotate(${tilt})`}>
            <path d="M -50 14 Q -54 34 -30 34 H 26 Q 46 34 44 14 Z" {...line} />
            <path d="M -56 0 Q -42 18 -28 4 Q -12 20 2 4 Q 18 20 30 4 Q 42 16 52 0 L 48 -8 H -52 Z" {...line} fill={filling} />
            <path d="M -52 -8 Q -50 -44 -4 -44 Q 44 -44 48 -8 Z" {...line} />
          </g>
        )}
      </Lined>
    ),
  }),
  book: ({ color = "#3A6EA5" }: { color?: string } = {}): Thing => ({
    hand: "hold", points: { other: { x: -150, y: 0 }, middle: { x: -75, y: 0 } },
    draw: ({ tilt }) => (
      <Lined color={color}>
        {(line) => (
          <g transform={`rotate(${tilt})`}>
            <path d="M -146 -74 Q -110 -88 -75 -72 Q -40 -88 -4 -74 V -60 H -146 Z" {...line} fill="#FFFDF6" />
            <path d="M -152 -66 Q -112 -78 -75 -62 Q -38 -78 2 -66 V 46 Q -38 36 -75 50 Q -112 36 -152 46 Z" {...line} />
            <path d="M -75 -62 V 50" {...line} fill="none" />
            <path d="M -54 -30 L -20 -34 M -54 -10 L -30 -13" fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={8} strokeLinecap="round" />
          </g>
        )}
      </Lined>
    ),
  }),
  box: ({ color = "#C98B4B", width = 170 }: { color?: string; width?: number } = {}): Thing => ({
    hand: "hold", points: { other: { x: -width, y: 0 }, middle: { x: -width / 2, y: 0 } },
    draw: () => (
      <Lined color={color}>
        {(line) => (
          <g>
            <rect x={-width - 4} y={-96} width={width + 8} height={138} rx={6} {...line} />
            <path d={`M ${-width / 2 - 18} -96 H ${-width / 2 + 18} V -52 H ${-width / 2 - 18} Z`} {...line} fill="#E9C893" />
          </g>
        )}
      </Lined>
    ),
  }),
  bag: ({ color = "#EE4266" }: { color?: string } = {}): Thing => ({
    hand: "carry", points: { middle: { x: 0, y: 70 } },
    draw: ({ tilt }) => (
      <Lined color={color}>
        {(line) => (
          <g transform={`rotate(${tilt})`}>
            <path d="M -32 40 C -34 -14 34 -14 32 40" {...line} fill="none" stroke={line.stroke === "none" ? INK : line.stroke} strokeWidth={11} />
            <path d="M -54 34 H 54 L 66 152 H -66 Z" {...line} />
          </g>
        )}
      </Lined>
    ),
  }),
} satisfies Record<string, (options?: never) => Thing>;
