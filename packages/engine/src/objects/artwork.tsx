import { MotionStudioError } from "../core/errors";
import { useFormat } from "../timeline/context";
import { Animate, type AnimateProps } from "./animate";
import type { SketchStroke } from "./sketch";

/** A logo or flat drawing as shapes, back to front. `ms art` writes it to `art/<name>.json`. */
export interface ShapeArt {
  width: number;
  height: number;
  shapes: readonly { d: string; fill: string }[];
}

export interface ArtPlace {
  /** Centre from the left, in pixels of the stage. */
  x: number;
  /** Centre from the top, in pixels of the stage. */
  y: number;
  /** Height in pixels. The width follows. */
  height: number;
}

/**
 * The shapes of a drawing at their place on the stage, for `Sketch`, or to move each one on its own. Each has `d` and `fill`.
 * @capability objects
 * @example <Sketch strokes={shapesAt(logo, { x: 960, y: 540, height: 500 })} duration={4} />
 */
export const shapesAt = (art: ShapeArt, { x, y, height }: ArtPlace): (SketchStroke & { fill: string })[] => {
  const scale = height / art.height;
  if (!(scale > 0 && Number.isFinite(scale))) throw new MotionStudioError(`Art needs a \`height\` above 0, got ${height}.`);
  const [left, top] = [x - (art.width * scale) / 2, y - height / 2];
  return art.shapes.map(({ d, fill }) => {
    // The file has only M, L, C and Z in whole coordinates, so its numbers are x and y in turn.
    let across = false;
    const placed = d.replace(/-?\d+(?:\.\d+)?/g, (number) => {
      across = !across;
      return String(Math.round((Number(number) * scale + (across ? left : top)) * 100) / 100);
    });
    return { d: placed, fill };
  });
};

export interface ArtworkProps extends Partial<ArtPlace>, Pick<AnimateProps, "enter" | "idle" | "duration"> {
  /** The shapes that `ms art` made: `import logo from "../art/logo.json"`. */
  art: ShapeArt;
  /** Seconds into the scene at which the first shape arrives. Default 0. */
  at?: number;
  /** Seconds from one shape to the next. With 0 it arrives as a whole. Default 0.08. */
  each?: number;
  /** One colour for everything. Default: the colours of the picture. */
  color?: string;
}

/**
 * A logo or flat drawing from `ms art`, sharp at every size. Its shapes, one for each colour, can arrive one after another.
 * Use inside a `Stage`. Default: in the middle, half as high as the frame.
 * @capability objects
 * @preview artwork
 * @example <Artwork art={logo} x={960} y={540} height={420} enter="pop" each={0.1} />
 */
export const Artwork = ({ art, x, y, height, enter, idle, duration, at = 0, each = 0.08, color }: ArtworkProps) => {
  const frame = useFormat();
  const shapes = shapesAt(art, { x: x ?? frame.width / 2, y: y ?? frame.height / 2, height: height ?? frame.height / 2 });
  const moves = { ...(enter === undefined ? {} : { enter }), ...(idle === undefined ? {} : { idle }), ...(duration === undefined ? {} : { duration }) };
  // The thin line closes the hair-wide gaps between neighbours.
  const drawn = shapes.map(({ d, fill }, i) => <path key={i} d={d} fill={color ?? fill} stroke={color ?? fill} strokeWidth={0.8} strokeLinejoin="round" />);
  // Without an order of arrival it is one object: it rests as a whole, and in paper it is one piece.
  if (enter === undefined || each === 0) return <Animate at={at} {...moves}>{drawn}</Animate>;
  return drawn.map((shape, i) => <Animate key={i} at={at + i * each} {...moves}>{shape}</Animate>);
};
