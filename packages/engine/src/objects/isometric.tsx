import { tint } from "../core/color";
import { finite, MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import { motionAt } from "../core/motion";
import { useStyle } from "../styles/context";
import { Draw, Travel } from "./path";

/** Place in tiles: right and down the screen, left and down the screen, and up. */
export type IsoPlace = readonly [x: number, y: number, z?: number];

export interface IsoView {
  /** Where tile 0, 0 is, in pixels of the stage. */
  x: number;
  /** Where tile 0, 0 is, in pixels from the top of the stage. */
  y: number;
  /** Length of a tile's edge in pixels. Default 110. */
  tile?: number;
}

/**
 * Where an isometric place is on the stage. Use it to put a `Character`, label or icon on the grid.
 * @capability objects
 * @example const { x, y } = isoPointAt([2, 1, 1], { x: 960, y: 400, tile: 110 })
 */
export const isoPointAt = ([x, y, z = 0]: IsoPlace, { x: left, y: top, tile = 110 }: IsoView) => ({
  x: left + (x - y) * tile * 0.866, y: top + (x + y) * tile * 0.5 - z * tile,
});

export interface IsoBlock {
  /** The block's back corner on the ground, in tiles. */
  place: IsoPlace;
  /** Width, depth and height in tiles. Default [1, 1, 1]. */
  size?: readonly [number, number, number];
  /** Default: the style's accent. */
  color?: string;
  /** Seconds into the scene at which it rises. Default 0. */
  at?: number;
  /** Rows of lit windows on both walls. Default 0. */
  windows?: number;
}

export interface IsoLink {
  /** Corners of the route over the ground, in tiles. */
  route: readonly IsoPlace[];
  /** Seconds into the scene at which it is drawn. Default 0. */
  at?: number;
  /** Default: the style's ink. */
  color?: string;
  /** Send a dot along it every this many seconds. Default: none. */
  every?: number;
}

export interface IsoSceneProps extends IsoView {
  /** Blocks in any order: those behind are drawn first. */
  blocks: readonly IsoBlock[];
  /** Routes on the ground, below all blocks. */
  links?: readonly IsoLink[];
}

/** Lets the pulse of a link start again and again: `Travel` itself runs once. */
const Pulse = ({ d, every, at, color }: { d: string; every: number; at: number; color: string }) => {
  const { time } = useClock();
  const round = Math.floor((time - at) / every);
  return round < 0 ? null : (
    <Travel d={d} at={at + round * every} duration={every * 0.8} ease="linear">
      <ellipse rx={15} ry={9} fill={color} />
    </Travel>
  );
};

/**
 * Solid blocks on an isometric grid: buildings, servers, stacked layers. Blocks rise from the ground
 * and routes connect them. Walls are shaded from one colour. Use inside a `Stage`.
 * @capability objects
 * @preview isometric
 * @example <IsoScene x={960} y={420} blocks={[{ place: [0, 0], size: [2, 2, 1] }, { place: [3, 0], color: palette.series[0], at: 0.3 }]} links={[{ route: [[2, 1], [3, 1]], at: 1, every: 1 }]} />
 */
export const IsoScene = ({ x, y, tile = 110, blocks, links = [] }: IsoSceneProps) => {
  const { palette, motion, shape } = useStyle();
  const { time } = useClock();
  const view = { x, y, tile };
  const point = (place: IsoPlace) => {
    const { x: px, y: py } = isoPointAt(place, view);
    return `${px.toFixed(2)} ${py.toFixed(2)}`;
  };
  const face = (corners: readonly IsoPlace[]) => `M ${corners.map(point).join(" L ")} Z`;
  const middle = ({ place: [px, py, pz = 0], size: [w, d] = [1, 1, 1] }: IsoBlock) => px + w / 2 + py + d / 2 + pz * 0.01;
  return (
    <g>
      {links.map(({ route, at = 0, color, every }, i) => {
        if (route.length < 2) throw new MotionStudioError("An IsoScene link needs at least two places in its `route`.");
        const d = `M ${route.map(point).join(" L ")}`;
        return (
          <g key={i}>
            <g opacity={0.55}><Draw d={d} at={at} stroke={color ?? palette.ink} strokeWidth={tile * 0.06} /></g>
            {every === undefined ? null : <Pulse d={d} every={finite(every, "IsoScene `every`")} at={at + 0.8} color={palette.accent} />}
          </g>
        );
      })}
      {[...blocks].sort((a, b) => middle(a) - middle(b)).map((block, i) => {
        const { place: [px, py, pz = 0], size: [w, d, h] = [1, 1, 1], color = palette.accent, at = 0, windows = 0 } = block;
        if (!(finite(w, "block width") > 0 && finite(d, "block depth") > 0 && finite(h, "block height") > 0)) {
          throw new MotionStudioError(`IsoScene block sizes must be above 0, got ${[w, d, h].join(", ")}.`);
        }
        const up = motionAt(time, { from: 0, to: 1, at, duration: "medium" }, motion);
        if (up <= 0) return null;
        const top = pz + h * up;
        const [x1, y1] = [px + w, py + d];
        const line = { stroke: shape.outline > 0 ? palette.ink : "none", strokeWidth: shape.outline * 0.7, strokeLinejoin: "round" } as const;
        const lights = (wall: (along: number, height: number) => IsoPlace, across: number) =>
          Array.from({ length: windows * Math.max(1, Math.round(across * 2)) }, (_, n) => {
            const columns = Math.max(1, Math.round(across * 2));
            const [column, row] = [n % columns, Math.floor(n / columns)];
            const [from, to] = [(column + 0.25) / columns, (column + 0.75) / columns];
            const [low, high] = [(row + 0.3) / windows, (row + 0.72) / windows];
            return <path key={n} d={face([wall(from, low), wall(to, low), wall(to, high), wall(from, high)])} fill={tint(palette.series[1], "#FFFFFF", 0.45)} opacity={(n * 7) % 5 === 1 ? 0.25 : 0.9} />;
          });
        const art = (
          <>
            <path d={face([[px, y1, pz], [x1, y1, pz], [x1, y1, top], [px, y1, top]])} fill={tint(color, "#0A0D2A", 0.2)} {...line} />
            <path d={face([[x1, py, pz], [x1, y1, pz], [x1, y1, top], [x1, py, top]])} fill={tint(color, "#0A0D2A", 0.42)} {...line} />
            {windows > 0 ? lights((a, b) => [px + w * a, y1, pz + (top - pz) * b], w) : null}
            {windows > 0 ? lights((a, b) => [x1, py + d * a, pz + (top - pz) * b], d) : null}
            <path d={face([[px, py, top], [x1, py, top], [x1, y1, top], [px, y1, top]])} fill={tint(color, "#FFFFFF", 0.16)} {...line} />
          </>
        );
        return <g key={i}>{art}</g>;
      })}
    </g>
  );
};

