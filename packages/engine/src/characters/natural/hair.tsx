import type { ReactNode } from "react";
import { tint } from "../../core/color";
import type { CharacterDesign, HairName } from "../design";
import type { Paint } from "../paint";
import { GOLD, light, shadow } from "./colors";
import { brush, curve, mixP, shape, type P } from "./ink";
import type { View } from "./views";

type Line = readonly P[];
/** Where the hair begins, from the temple on the far side over the forehead to behind the near ear. */
interface Cut { front: Line; turned: Line; side: Line; volume: number; bumps?: number; sheen?: boolean }
const SHORT: Omit<Cut, "volume"> = {
  front: [[95, -8], [88, -44], [70, -72], [30, -84], [-8, -78], [-50, -86], [-80, -66], [-89, -40], [-95, -4]],
  turned: [[103, -44], [97, -62], [84, -78], [56, -88], [20, -80], [-18, -86], [-46, -66], [-58, -34], [-70, 14]],
  side: [[86, -70], [78, -82], [62, -88], [40, -84], [18, -80], [0, -64], [-8, -40], [-14, -10], [-22, 32]],
};
const PARTED: Omit<Cut, "volume"> = {
  front: [[96, 12], [92, -30], [74, -66], [40, -90], [0, -108], [-40, -90], [-74, -66], [-92, -30], [-96, 12]],
  turned: [[103, -34], [100, -56], [92, -80], [76, -98], [58, -108], [18, -86], [-22, -58], [-52, -22], [-70, 18]],
  side: [[84, -78], [80, -90], [74, -98], [66, -102], [54, -100], [34, -76], [10, -44], [-10, -12], [-22, 28]],
};
const SHAVED: Omit<Cut, "volume"> = {
  front: [[95, -22], [90, -62], [74, -92], [40, -106], [0, -110], [-40, -106], [-74, -92], [-90, -62], [-95, -22]],
  turned: [[101, -66], [94, -84], [78, -100], [52, -110], [18, -108], [-20, -98], [-52, -76], [-66, -42], [-72, 2]],
  side: [[74, -96], [62, -110], [44, -116], [20, -110], [-4, -94], [-16, -72], [-14, -46], [-24, -20], [-30, 0]],
};
const FRINGE: Omit<Cut, "volume"> = {
  front: [[96, 20], [88, -24], [76, -50], [38, -56], [0, -58], [-38, -56], [-76, -50], [-88, -24], [-96, 20]],
  turned: [[103, -30], [100, -46], [92, -56], [66, -60], [30, -58], [-6, -54], [-36, -44], [-50, -10], [-66, 34]],
  side: [[92, -56], [84, -60], [70, -62], [50, -62], [30, -58], [14, -48], [2, -24], [-6, 10], [-22, 40]],
};
const CUTS: Record<Exclude<HairName, "none" | "tufts">, Cut> = {
  short: { ...SHORT, volume: 9 }, quiff: { ...SHORT, volume: 20 }, fade: { ...SHORT, volume: 5 }, waves: { ...SHORT, volume: 13, bumps: 5 }, long: { ...SHORT, volume: 12 },
  curls: { ...SHORT, volume: 24, bumps: 9 }, puff: { ...SHORT, volume: 44, bumps: 7 }, locs: { ...FRINGE, volume: 14, bumps: 6 },
  parted: { ...PARTED, volume: 9, sheen: true }, bun: { ...PARTED, volume: 8, sheen: true }, braid: { ...PARTED, volume: 8, sheen: true }, bob: { ...FRINGE, volume: 13, sheen: true },
  topknot: { ...SHAVED, volume: 0 },
};
const cutOf = ({ hair }: CharacterDesign): Cut | null => (typeof hair === "function" || hair === "none" || hair === "tufts" ? null : CUTS[hair]);

export const coversEars = ({ hair }: CharacterDesign) => hair === "bob" || hair === "locs";

interface HairProps { part: "back" | "front" | "over"; design: CharacterDesign; view: View; skull: readonly P[]; paint: Paint; id: string; sway: number }

/** A rope of three strands. */
export const Braid = ({ from, sway, hair, paint, flowers }: { from: P; sway: number; hair: string; paint: Paint; flowers: boolean }) => {
  const links = Array.from({ length: 9 }, (_, i) => ({ x: from[0] - i * 1.5 - sway * i * i * 0.09, y: from[1] + i * 27, r: 21 - i * 1.1 }));
  const end = links.at(-1) ?? { x: 0, y: 0, r: 0 };
  return (
    <g>
      <path d={curve([[end.x - 9, end.y + 8], [end.x - 17, end.y + 40], [end.x - 5, end.y + 72], [end.x + 15, end.y + 40], [end.x + 9, end.y + 8]], true)} fill={hair} {...paint.outline} />
      {links.toReversed().map(({ x, y, r }, i) => (
        <g key={i}>
          <path d={curve([[x, y - r * 0.9], [x + r, y - r * 0.35], [x + r * 0.7, y + r * 0.6], [x, y + r], [x - r * 0.7, y + r * 0.6], [x - r, y - r * 0.35]], true)} fill={hair} {...paint.outline} strokeWidth={paint.line * 0.8} />
          <path d={`${brush([[x - r * 0.7, y - r * 0.3], [x - r * 0.1, y + r * 0.7]], 4)} ${brush([[x + r * 0.7, y - r * 0.3], [x + r * 0.1, y + r * 0.7]], 4)}`} fill={light(hair, 0.35)} opacity={0.4} />
        </g>
      ))}
      <rect x={end.x - 11} y={end.y + 8} width={22} height={9} rx={4} fill={GOLD} stroke={paint.ink} strokeWidth={2.4} />
      {flowers ? <Flowers points={[[from[0] - 8, from[1] - 46], [from[0] - 18, from[1] - 30], [from[0] - 20, from[1] - 12], [from[0] - 10, from[1] + 4], [from[0] + 6, from[1] + 12], [from[0] + 22, from[1] + 12]]} paint={paint} /> : null}
    </g>
  );
};
export const Flowers = ({ points, paint }: { points: readonly P[]; paint: Paint }) => (
  <g>{points.flatMap(([x, y], i) => [0, 1].map((row) => (
    <g key={`${i}${row}`} transform={`translate(${x + row * 9} ${y + (i % 2) * 5 - row * 4}) rotate(${i * 40})`}>
      <path d="M 0 -9 C 6 -12 10 -5 7 0 C 12 5 5 11 0 8 C -5 12 -12 6 -8 0 C -11 -6 -5 -12 0 -9 Z" fill="#FFFAEC" stroke={tint("#FFFAEC", paint.ink, 0.45)} strokeWidth={1.8} />
      <circle r={2} fill="#E8C65A" />
    </g>
  )))}</g>
);

export const Lock = ({ points, hair, paint }: { points: readonly P[]; hair: string; paint: Paint }) => <path d={curve(points, true)} fill={hair} {...paint.outline} />;

/** A cloth wound round the head. */
export const Turban = ({ view, paint, color, trim, plume, id, away = false }: { away?: boolean; id: string; view: View; paint: Paint; color: string; trim: string; plume: boolean }) => {
  const top = view.points([[-100, -36], [-117, -74], [-108, -122], [-66, -164], [0, -178], [66, -164], [108, -122], [117, -74], [100, -36]], [[-108, -22], [-124, -66], [-114, -120], [-66, -164], [6, -178], [74, -164], [116, -122], [123, -78], [106, -44]], [[-92, 4], [-122, -40], [-122, -106], [-78, -160], [0, -176], [64, -162], [102, -122], [112, -82], [94, -56]]);
  const brim = away ? view.points([[100, -36], [62, -12], [0, -2], [-62, -12], [-100, -36]], [[106, -44], [70, -26], [0, -4], [-60, 2], [-108, -22]], [[94, -56], [60, -62], [10, -46], [-50, -12], [-92, 4]]) : view.points([[100, -36], [62, -62], [0, -78], [-62, -62], [-100, -36]], [[106, -44], [88, -66], [44, -76], [-34, -54], [-108, -22]], [[94, -56], [78, -72], [44, -70], [-28, -36], [-92, 4]]);
  const d = shape(top, brim);
  const at = (t: number, up: number): P => mixP(brim[Math.round((1 - t) * 4)] ?? [0, 0], top[Math.round(t * 8)] ?? [0, 0], up);
  const [jx, jy] = view.points([[0, -96]], [[50, -94]], [[86, -92]])[0] ?? [0, 0];
  const dark = shadow(color, 0.62);
  const bands: P[][] = [[at(0, 0.3), at(0.25, 0.6), at(0.5, 0.42), at(0.62, 0.12)], [at(0, 0.62), at(0.25, 0.9), at(0.5, 0.7), at(0.75, 0.22)], [at(1, 0.35), at(0.75, 0.62), at(0.5, 0.5), at(0.38, 0.14)], [at(1, 0.7), at(0.75, 0.92), at(0.55, 0.82)]];
  const feather = (
    <g>
      <path d="M 0 -16 C -20 -46 -14 -92 14 -118 C 12 -104 24 -96 20 -78 C 26 -62 14 -40 6 -16 Z" fill="#FBF1DC" {...paint.outline} strokeWidth={paint.line * 0.75} />
      <path d="M 2 -18 C -2 -50 2 -84 14 -112 M 0 -40 L -8 -52 M 1 -58 L -8 -72 M 4 -50 L 16 -62 M 4 -72 L 16 -84" fill="none" stroke="#B9A27C" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      {plume && away ? <g transform={`translate(${view.number(0, 40, 78)} -98)`}>{feather}</g> : null}
      <clipPath id={`${id}-turban`}><path d={d} /></clipPath>
      <path d={d} fill={color} />
      <g clipPath={`url(#${id}-turban)`}>
        <path d={brush([at(0, 0.44), at(0.25, 0.74), at(0.5, 0.56), at(0.7, 0.16)], 24, { blunt: 0.7 })} fill={trim} opacity={0.9} />
        <path d={curve([at(1, 0), at(1, 0.6), at(0.9, 1), [140, -190], [150, -30]], true)} fill={dark} opacity={0.28} />
        <path d={curve(brim)} fill="none" stroke={dark} strokeOpacity={0.35} strokeWidth={20} />
        <path d={brush([at(0.18, 0.82), at(0.3, 0.92), at(0.45, 0.88)], 12)} fill={light(color, 0.7)} opacity={0.4} />
      </g>
      {bands.map((band, i) => <path key={i} d={brush(band, 4.6, { blunt: 0.5 })} fill={dark} />)}
      <path d={d} fill="none" {...paint.outline} />
      {plume && !away ? (
        <g transform={`translate(${jx} ${jy}) scale(${view.number(1, 0.92, 0.6)} 1)`}>
          {feather}
          <path d="M 0 -24 C 14 -14 16 6 0 18 C -16 6 -14 -14 0 -24 Z" fill={GOLD} {...paint.outline} strokeWidth={paint.line * 0.75} />
          <ellipse cy={-2} rx={6.4} ry={8.6} fill="#B3261E" stroke="#7C4A10" strokeWidth={2} /><circle cx={-2} cy={-5} r={1.8} fill="#FFE1D0" />
        </g>
      ) : null}
    </g>
  );
};

export const Crown = ({ view, paint, away = false }: { view: View; paint: Paint; away?: boolean }) => {
  const base = away ? view.points([[-100, -40], [0, -8], [100, -40]], [[-106, -28], [0, -10], [106, -50]], [[-90, -8], [10, -44], [96, -60]]) : view.points([[-100, -40], [0, -72], [100, -40]], [[-106, -28], [42, -74], [106, -50]], [[-90, -8], [40, -68], [96, -60]]);
  const low = base.map(([x, y]): P => [x * 1.03, y - 34]);
  const top = view.points([[-103, -74], [-92, -130], [-46, -178], [0, -192], [46, -178], [92, -130], [103, -74]], [[-109, -62], [-98, -124], [-48, -176], [4, -192], [54, -180], [98, -134], [109, -84]], [[-93, -42], [-94, -114], [-56, -170], [0, -190], [46, -178], [84, -138], [99, -94]]);
  const tip = top[3] ?? [0, -190];
  const dark = "#8A5310";
  const gem = (x: number, y: number, r: number, color: string) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={r + 3} fill={GOLD} stroke={dark} strokeWidth={2} /><circle cx={x} cy={y} r={r} fill={color} /><circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.28} fill="#FFFFFF" opacity={0.8} /></g>;
  const [fx, fy] = low[1] ?? [0, 0];
  const scale = view.number(1, 0.92, 0.55);
  return (
    <g>
      {[[13 + paint.line * 1.2, paint.ink], [12, GOLD], [4, "#FFE9A6"]].map(([width, color]) => <path key={width} d={curve(top)} fill="none" stroke={String(color)} strokeWidth={Number(width)} strokeLinecap="round" strokeDasharray="0 15" />)}
      <path d={shape(top, low.toReversed())} fill={GOLD} {...paint.outline} />
      {[0.2, 0.36, 0.64, 0.8].map((t) => { const q = mixP(low[0] ?? [0, 0], low[2] ?? [0, 0], t); const over = 4 * t * (1 - t) * 30; return <path key={t} d={brush([[q[0], q[1] - over], [(q[0] + tip[0]) / 2 + (t - 0.5) * 40, (q[1] + tip[1]) / 2 - over * 0.6], [tip[0] + (t - 0.5) * 10, tip[1] + 14]], 4)} fill={dark} opacity={0.75} />; })}
      <path d={brush([[tip[0] - 60, tip[1] + 62], [tip[0] - 44, tip[1] + 32], [tip[0] - 18, tip[1] + 16]], 12)} fill="#FFE9A6" opacity={0.75} />
      <path d={shape(base, low.toReversed())} fill={light(GOLD, 0.12)} {...paint.outline} />
      <path d={curve(base.map(([x, y]): P => [x, y - 8]))} fill="none" stroke={dark} strokeWidth={3} strokeDasharray="1 8" strokeLinecap="round" />
      <path d={curve(low.map(([x, y]): P => [x, y + 8]))} fill="none" stroke={dark} strokeWidth={3} strokeDasharray="1 8" strokeLinecap="round" />
      {away ? null : [0.22, 0.78].map((t, i) => { const q = mixP(base[0] ?? [0, 0], base[2] ?? [0, 0], t); return gem(q[0], q[1] - 34, view.number(6, i ? 4 : 6, 4), "#1E7F63"); })}
      {away ? null : <g transform={`translate(${fx} ${fy + 4}) scale(${scale} 1)`}>
        <path d="M 0 -62 C 12 -44 34 -40 32 -14 C 32 8 14 20 0 26 C -14 20 -32 8 -32 -14 C -34 -40 -12 -44 0 -62 Z" fill={GOLD} {...paint.outline} strokeWidth={paint.line * 0.8} />
        <path d="M 0 -48 C 8 -34 23 -30 22 -12 C 21 3 10 11 0 15 C -10 11 -21 3 -22 -12 C -23 -30 -8 -34 0 -48 Z" fill="none" stroke={dark} strokeWidth={2.4} />
        <path d="M 0 -24 C 11 -14 11 0 0 8 C -11 0 -11 -14 0 -24 Z" fill="#B3261E" stroke={dark} strokeWidth={2} /><circle cx={-3} cy={-10} r={2.2} fill="#FFE1D0" />
      </g>}
      <path d={`M ${tip[0]} ${tip[1] - 38} C ${tip[0] + 10} ${tip[1] - 22} ${tip[0] + 16} ${tip[1] - 14} ${tip[0] + 12} ${tip[1] + 2} L ${tip[0] - 12} ${tip[1] + 2} C ${tip[0] - 16} ${tip[1] - 14} ${tip[0] - 10} ${tip[1] - 22} ${tip[0]} ${tip[1] - 38} Z`} fill={GOLD} {...paint.outline} strokeWidth={paint.line * 0.8} />
    </g>
  );
};

export const Hair = ({ part, design, view, skull, paint, id, sway }: HairProps): ReactNode => {
  const { hair: style, colors: { hair, hat, trim }, outfit } = design;
  const edge = tint(hair, paint.ink, 0.5);
  const covered = outfit.hat === "turban" || outfit.hat === "crown" || outfit.hat === "cap";
  if (typeof style === "function") {
    // Drawn for the wide classic head.
    const own = style({ hair, light: light(hair, 0.3), ink: paint.ink, line: paint.line });
    return part === "front" && !covered ? <g transform="scale(0.68 1)">{own.front}</g> : part === "back" ? <g transform="scale(0.68 1)">{own.back}</g> : null;
  }
  const strands = (lines: P[][], width = 3) => lines.map((line, i) => <path key={i} d={brush(line, width)} fill={i % 2 ? shadow(hair, 0.7) : light(hair, 0.4)} opacity={i % 2 ? 0.6 : 0.4} />);
  if (part === "back") {
    if (style === "braid") return <Braid from={view.points([[-8, 62]], [[-92, 62]], [[-104, 58]])[0] ?? [0, 0]} sway={sway} hair={hair} paint={paint} flowers={outfit.flowers === true} />;
    if (style === "bun") {
      const [x, y] = view.points([[-4, 44]], [[-104, 44]], [[-120, 34]])[0] ?? [0, 0];
      return <g transform={`rotate(${sway * 0.4} ${x} ${y})`}><ellipse cx={x} cy={y} rx={40} ry={42} fill={hair} {...paint.outline} />{strands([[[x - 28, y - 14], [x - 4, y - 26], [x + 22, y - 12]], [[x - 32, y + 4], [x - 6, y - 8], [x + 24, y + 6]], [[x - 26, y + 22], [x - 4, y + 10], [x + 20, y + 20]]], 5)}{outfit.flowers ? <Flowers points={[[x + 20, y - 40], [x + 2, y - 46], [x - 18, y - 40], [x - 34, y - 26], [x - 42, y - 6]]} paint={paint} /> : null}</g>;
    }
    if (style === "topknot") {
      const bend = sway * 0.5;
      return (
        <g>
          <Lock hair={hair} paint={paint} points={view.points([[-60, -20], [-62, 40], [-60, 84], [-20, 88], [20, 60], [0, -40]], [[-92, -96], [-112, -56], [-110, 4], [-92, 70], [-60, 70], [-60, -60]], [[-54, -122], [-106, -96], [-122, -34], [-96, 52], [-76, 42], [-60, -60]])} />
          <Lock hair={hair} paint={paint} points={view.points([[-66, 78], [-84, 104], [-98, 128], [-116, 130], [-104, 146], [-78, 146], [-52, 122], [-44, 84]], [[-88, 74], [-102, 100], [-108, 124], [-126, 128], [-112, 146], [-86, 144], [-66, 118], [-64, 78]], [[-94, 58], [-116, 84], [-116, 116], [-136, 130], [-118, 144], [-92, 132], [-82, 98], [-78, 58]]).map(([x, y]): P => [x - bend, y])} />
          <path d={brush(view.points([[-70, 90], [-80, 114], [-92, 134]], [[-82, 84], [-92, 110], [-102, 134]], [[-94, 70], [-104, 98], [-108, 128]]), 4)} fill={light(hair, 0.4)} opacity={0.45} />
          <path d={brush(view.points([[-70, 76], [-56, 82], [-42, 80]], [[-94, 70], [-78, 76], [-62, 72]], [[-100, 52], [-88, 60], [-74, 56]]), 11, { blunt: 0.8 })} fill="#A5402C" stroke={paint.ink} strokeWidth={2} />
        </g>
      );
    }
    if (style === "bob" || style === "locs") return <Lock hair={hair} paint={paint} points={view.points([[-60, -110], [-112, -40], [-120, 60], [-112, 118], [0, 124], [112, 118], [120, 60], [112, -40], [60, -110]], [[-60, -120], [-124, -50], [-132, 60], [-118, 122], [-30, 126], [40, 110], [60, 60], [80, -40], [60, -110]], [[-60, -120], [-116, -60], [-126, 40], [-118, 122], [-60, 128], [-10, 116], [0, 60], [10, -40], [20, -110]])} />;
    if (style === "long" || (covered && style !== "short" && style !== "fade")) return (
      <g>
        <Lock hair={hair} paint={paint} points={view.points([[-84, -40], [-112, 10], [-104, 46], [-124, 82], [-112, 122], [-130, 146], [-88, 152], [0, 130], [88, 152], [130, 146], [112, 122], [124, 82], [104, 46], [112, 10], [84, -40]], [[-90, -50], [-120, 10], [-114, 46], [-134, 82], [-122, 122], [-138, 146], [-92, 154], [-40, 130], [40, 146], [86, 142], [92, 116], [98, 82], [90, 46], [90, 10], [70, -40]], [[-80, -60], [-112, 0], [-110, 40], [-128, 78], [-118, 116], [-132, 142], [-86, 152], [-50, 140], [-30, 130], [-20, 112], [-16, 90], [-16, 60], [-20, 30], [-20, 0], [-20, -40]])} />
        {strands([view.points([[-100, 10], [-96, 60], [-108, 130]], [[-108, 10], [-104, 60], [-116, 130]], [[-98, 10], [-96, 60], [-104, 130]]), view.points([[-90, 20], [-88, 70], [-92, 140]], [[-92, 20], [-90, 70], [-92, 140]], [[-76, 20], [-72, 70], [-76, 140]])], 5)}
      </g>
    );
    return null;
  }
  const cut = cutOf(design);
  if (part === "front") {
    if (style === "tufts" && !covered) return null;
    if (!cut) return null;
    const line = view.points(cut.front, cut.turned, cut.side);
    // The edge of the head, moved outwards by the volume of the hair.
    const from = [20, 21, 22, 23, 24, 0, 1, 2, 3].map((i) => skull[i] ?? [0, 0]);
    const outer = from.map(([x, y], i): P => {
      const far = Math.max(1, Math.hypot(x, y + 20));
      const lift = cut.volume * Math.sin(Math.PI * (0.12 + (0.76 * i) / 8)) + (style === "quiff" && i > 5 ? 14 : 0);
      return [x + (x / far) * lift, y + ((y + 20) / far) * lift];
    });
    const first = outer.at(-1) ?? [0, 0];
    const last = line.at(-1) ?? [0, 0];
    const d = shape([...outer], [first, ...line, last]);
    if (style === "topknot") {
      // Shaved: a grey shade on the skin, and a dark rim where the long hair begins at the back.
      return covered ? null : <path clipPath={`url(#${id}-skull)`} d={d} fill={tint(design.colors.skin, "#6F6A62", 0.42)} opacity={0.75} />;
    }
    const middle = line[4] ?? [0, 0];
    return (
      <g>
        <path d={d} fill={hair} stroke={edge} strokeWidth={paint.line * 0.6} strokeLinejoin="round" />
        {cut.bumps ? outer.slice(0, -1).flatMap((p, i) => [0.25, 0.75].map((t) => { const q = mixP(p, outer[i + 1] ?? p, t); return <g key={`${i}${t}`}><circle cx={q[0]} cy={q[1]} r={(cut.bumps ?? 0) * 2.3} fill={hair} {...paint.outline} /></g>; })) : null}
        {cut.bumps ? <path d={curve(outer.map(([x, y]): P => [x * 0.95, y * 0.95 + 2]).concat(line.slice(1, -1)), true)} fill={hair} /> : null}
        <clipPath id={`${id}-hair`}><path d={d} /></clipPath>
        <g clipPath={cut.bumps ? undefined : `url(#${id}-hair)`}>
          {[1, 2, 3, 5, 6, 7].map((i) => { const root = cut.sheen ? middle : line[i] ?? middle; const end = outer[8 - i] ?? middle; return <path key={i} d={brush([mixP(root, end, 0.08), [(root[0] + end[0]) / 2 + (i < 4 ? 8 : -8), (root[1] + end[1]) / 2 - 8], mixP(root, end, 0.94)], i % 2 ? 4 : 6)} fill={i % 2 ? shadow(hair, 0.7) : light(hair, 0.4)} opacity={i % 2 ? 0.55 : 0.3} />; })}
        </g>
        {cut.sheen ? <path d={brush([mixP(middle, outer[5] ?? middle, 0), mixP(middle, outer[4] ?? middle, 0.8)], 3)} fill={design.colors.skin} opacity={0.6} /> : null}
        <path d={curve(outer)} fill="none" {...paint.outline} />
      </g>
    );
  }
  return (
    <g>
      {style === "bob" || style === "locs" ? (
        <g>
          <Lock hair={hair} paint={paint} points={view.points([[-86, -52], [-106, -10], [-112, 60], [-106, 114], [-84, 112], [-80, 50], [-82, 0]], [[-50, -50], [-96, -20], [-116, 60], [-108, 118], [-56, 112], [-50, 50], [-46, 0]], [[4, -50], [-60, -40], [-100, 50], [-96, 122], [-18, 114], [-6, 50], [2, 0]])} />
          {view.turned < 0.9 ? <Lock hair={hair} paint={paint} points={view.points([[86, -52], [106, -10], [112, 60], [106, 114], [84, 112], [80, 50], [82, 0]], [[98, -44], [106, -10], [104, 40], [98, 60], [94, 54], [96, 30], [97, 0]], [[96, -44], [98, -10], [98, 40], [96, 44], [94, 40], [94, 30], [94, 0]])} /> : null}
        </g>
      ) : null}
      {style === "tufts" && !covered ? <Lock hair={hair} paint={paint} points={view.points([[-92, -40], [-116, -20], [-112, 20], [-92, 34], [-86, 0]], [[-74, -40], [-110, -30], [-114, 20], [-80, 40], [-66, 0]], [[-30, -40], [-96, -40], [-100, 30], [-50, 44], [-24, 0]])} /> : null}
      {style === "tufts" && !covered && view.turned < 0.8 ? <Lock hair={hair} paint={paint} points={view.points([[92, -40], [116, -20], [112, 20], [92, 34], [86, 0]], [[100, -40], [106, -20], [104, 16], [98, 24], [96, 0]], [[96, -40], [98, -20], [98, 16], [94, 24], [94, 0]])} /> : null}
      {covered && style !== "topknot" && style !== "none" && !coversEars(design) ? <path d={shape(view.points([[-94, -40], [-88, -6], [-84, 14], [-90, 4]], [[-76, -40], [-62, -8], [-58, 18], [-72, 6]], [[-34, -44], [-10, -14], [-8, 20], [-26, 6]]))} fill={hair} /> : null}
      {outfit.hat === "turban" ? <Turban id={id} view={view} paint={paint} color={hat} trim={trim} plume={outfit.plume === true} /> : null}
      {outfit.hat === "crown" ? <Crown view={view} paint={paint} /> : null}
      {outfit.hat === "cap" ? (
        <g {...paint.outline}>
          <path d={shape(view.points([[-101, -44], [-106, -100], [-60, -148], [0, -156], [60, -148], [106, -100], [101, -44]], [[-109, -34], [-112, -96], [-62, -148], [4, -156], [66, -148], [110, -104], [108, -52]], [[-98, -30], [-106, -90], [-62, -146], [0, -156], [54, -146], [92, -104], [98, -56]]), view.points([[101, -44], [0, -66], [-101, -44]], [[108, -52], [40, -66], [-109, -34]], [[98, -56], [40, -58], [-98, -30]]))} fill={hat} />
          <path d={curve(view.points([[-84, -52], [-40, -76], [40, -76], [84, -52], [50, -40], [-50, -40]], [[-8, -52], [30, -76], [96, -76], [140, -48], [112, -36], [40, -40]], [[40, -58], [66, -72], [130, -66], [166, -44], [130, -38], [80, -44]]), true)} fill={light(hat, 0.14)} />
        </g>
      ) : null}
    </g>
  );
};
