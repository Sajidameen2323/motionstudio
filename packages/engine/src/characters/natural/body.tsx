import type { ReactNode } from "react";
import { brightness } from "../../core/color";
import type { CharacterDesign } from "../design";
import type { Paint } from "../paint";
import type { Point, Seen } from "../pose";
import { TopDetails } from "../rig";
import { radians } from "../turn";
import { GOLD, light, shadow } from "./colors";
import { brush, curve, mix, mixP, shape, within, type P } from "./ink";

/** Height above the hips, half the width, half the depth, and how far the middle lies in front of the spine. */
const TRUNK = [
  [270, 27, 28, 9], [236, 28, 28, 2], [222, 43, 32, -3], [212, 66, 38, -5], [202, 86, 46, -4], [184, 93, 53, 0], [150, 91, 57, 4], [118, 84, 59, 7],
  [80, 80, 57, 6], [40, 82, 60, 5], [0, 88, 64, 2], [-30, 91, 66, 0],
] as const;

/** The trunk as a solid form. A place on it is an angle round the body, 0 in front and 90 at the left of the character, and a height. */
export const trunkOf = ({ proportions: p, outfit }: CharacterDesign, yaw: number, away = false) => {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  /** From behind, 0 degrees is the middle of the back, and the back turns the other way. */
  const turn = away ? -yaw : yaw;
  const row = (up: number) => {
    const below = TRUNK.findIndex(([at]) => at <= up / p.bodyHeight);
    const index = below < 0 ? TRUNK.length - 1 : Math.max(1, below);
    const [a, b] = [TRUNK[index - 1] ?? TRUNK[0], TRUNK[index] ?? TRUNK[11]];
    const t = within((a[0] - up / p.bodyHeight) / (a[0] - b[0]));
    const soft = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
    const neck = within((up / p.bodyHeight - 200) / 20);
    const wide = mix(p.bodyWidth, 0.62 + 0.38 * p.limbs, neck);
    const round = p.belly * 34 * Math.exp(-(((up / p.bodyHeight - 46) / 62) ** 2));
    const slim = 1 - (1 - (p.waist ?? 1)) * Math.exp(-(((up / p.bodyHeight - 62) / 42) ** 2));
    return { a: (mix(a[1], b[1], soft) * wide + round * 0.7) * slim, b: mix(a[2], b[2], soft) * mix(0.3 + 0.7 * p.bodyWidth, 1, neck) + round * 0.75, c: mix(a[3], b[3], soft) + round * 0.45 };
  };
  const half = (up: number) => { const { a, b } = row(up); return Math.hypot(a * cos, b * sin); };
  const mid = (up: number) => row(up).c * sin;
  const on = (degrees: number, up: number, off = 0): P => {
    const seen = radians(within(degrees + turn * (180 / Math.PI), -90, 90));
    return [mid(up) + (half(up) + off) * Math.sin(seen), -up];
  };
  const edge = (side: number, from: number, to: number, off = 0, steps = 9): P[] =>
    Array.from({ length: steps }, (_, i) => { const up = mix(from, to, i / (steps - 1)); return [mid(up) + side * (half(up) + off), -up]; });
  /** From a drawing of the front, in units of the design. */
  const wrap = (x: number, y: number) => on((Math.asin(within(x / Math.max(1, row(-y).a), -1, 1)) * 180) / Math.PI, -y)[0];
  return { on, edge, half, mid, wrap, away, flip: 1, yaw: turn, high: p.bodyHeight, thick: outfit.pattern === "shawl" ? 0 : 3 };
};
export type Trunk = ReturnType<typeof trunkOf>;
/** The same trunk with left and right exchanged, for what hangs from the left shoulder and is seen from behind. */
export const mirrored = (trunk: Trunk): Trunk => ({ ...trunk, flip: -1, yaw: -trunk.yaw, on: (degrees, up, off) => trunk.on(-degrees, up, off), edge: (side, ...rest) => trunk.edge(-side, ...rest) });

/** Soft light from the upper left and shade on the right, on top of any flat colour. */
export const Shades = ({ id, ink }: { id: string; ink: string }) => (
  <defs>
    <linearGradient id={`${id}-round`} x1={0} y1={0} x2={1} y2={0.18}>
      <stop offset="0" stopColor={ink} stopOpacity={0.13} /><stop offset="0.16" stopColor="#FFF3D6" stopOpacity={0.04} /><stop offset="0.34" stopColor="#FFF3D6" stopOpacity={0.2} />
      <stop offset="0.62" stopColor={ink} stopOpacity={0} /><stop offset="1" stopColor={ink} stopOpacity={0.36} />
    </linearGradient>
    <linearGradient id={`${id}-fall`} x1={0} y1={0} x2={0} y2={1}><stop offset="0" stopColor={ink} stopOpacity={0.2} /><stop offset="0.3" stopColor={ink} stopOpacity={0} /><stop offset="1" stopColor={ink} stopOpacity={0.12} /></linearGradient>
    <pattern id={`${id}-weave`} width={46} height={46} patternUnits="userSpaceOnUse">
      <g fill="none" stroke="#FFE7A0" strokeWidth={2} strokeLinecap="round" opacity={0.42}>
        <path d="M 10 18 C 4 8 16 2 20 10 C 23 17 14 21 13 14 M 20 10 C 28 12 26 24 18 24 M 34 40 C 28 30 40 24 44 32 C 47 39 38 43 37 36" /><path d="M 34 8 l 0 6 M 31 11 l 6 0 M 10 38 l 0 6 M 7 41 l 6 0" />
      </g>
    </pattern>
  </defs>
);
export const Painted = ({ d, color, id, paint, weave = false, line = d, children }: { d: string; color: string; id: string; paint: Paint; weave?: boolean; /** Where the outline runs, when it is not all round. */ line?: string; children?: ReactNode }) => (
  <g>
    <path d={d} fill={color} />
    {weave ? <path d={d} fill={`url(#${id}-weave)`} /> : null}
    {children}
    <path d={d} fill={`url(#${id}-round)`} />
    <path d={line} fill="none" {...paint.outline} />
  </g>
);
/** Folds of a cloth: a soft wide shade under a fine dark line. */
export const Folds = ({ lines, color, width = 11 }: { lines: readonly (readonly P[])[]; color: string; width?: number }) => (
  <g fill={shadow(color, 0.75)}>
    {lines.map((line, i) => <path key={`s${i}`} d={brush(line.map(([x, y]): P => [x + 3, y + 4]), width)} opacity={0.24} />)}
    {lines.map((line, i) => <path key={i} d={brush(line, 2.9)} opacity={0.85} />)}
  </g>
);
/** A woven border along a line. */
export const Border = ({ line, color, width = 11 }: { line: readonly P[]; color: string; width?: number }) => (
  <g fill="none">
    <path d={curve(line)} stroke={color} strokeWidth={width} />
    <path d={curve(line)} stroke={shadow(color, 0.6)} strokeWidth={width * 0.16} strokeDasharray={`${width * 0.4} ${width * 0.45}`} opacity={0.75} />
  </g>
);

const steps = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => mix(from, to, i / (count - 1)));

/** Neck, chest and back, as skin. Clothes are drawn on top. */
export const Skin = ({ trunk, design, paint, id, turn }: { trunk: Trunk; design: CharacterDesign; paint: Paint; id: string; turn: number }) => {
  const { skin } = design.colors;
  const { on, edge, high: h } = trunk;
  const d = shape([...edge(1, 262 * h, 4, 0, 15)], edge(-1, 4, 262 * h, 0, 15));
  const crease = shadow(skin, 0.55);
  const chin = turn * 6;
  return (
    <g>
      <Painted d={d} color={skin} id={id} paint={paint} />
      <clipPath id={`${id}-skin`}><path d={d} /></clipPath>
      <g clipPath={`url(#${id}-skin)`}>
        <path d={curve([[-60 + chin, -270 * h], [60 + chin, -270 * h], [44 + chin, -226 * h], [8 + chin, -209 * h], [-34 + chin, -222 * h]], true)} fill={crease} opacity={0.42} />
        {trunk.away ? <g fill={crease}>
          <path d={brush([on(0, 214 * h), on(-1, 140 * h), on(0, 40 * h)], 4)} opacity={0.6} />
          {[-1, 1].map((way) => <g key={way}><path d={brush([on(way * 24, 186 * h), on(way * 30, 156 * h), on(way * 52, 132 * h)], 3.6)} opacity={0.7} /><path d={brush([on(way * 28, 186 * h), on(way * 34, 156 * h), on(way * 54, 134 * h)], 13)} opacity={0.16} /></g>)}
        </g> : <g fill={crease}>
          <path d={brush([on(-12, 226 * h), on(-7, 208 * h), on(-5, 200 * h)], 2.8)} opacity={0.55} />
          <path d={brush([on(-52, 198 * h), on(-26, 196 * h), on(-8, 198 * h)], 3.6)} opacity={0.7} />
          <path d={brush([on(52, 198 * h), on(26, 196 * h), on(8, 198 * h)], 3.6)} opacity={0.7} />
          <path d={brush([on(-74, 134 * h), on(-46, 120 * h), on(-16, 128 * h)], 3.4)} opacity={0.75} />
          <path d={brush([on(-74, 128 * h), on(-46, 114 * h), on(-16, 122 * h)], 12)} opacity={0.18} />
          <path d={brush([on(74, 134 * h), on(46, 120 * h), on(16, 128 * h)], 3.4)} opacity={0.75} />
          <path d={brush([on(0, 170 * h), on(0, 120 * h), on(0, 60 * h)], 4)} opacity={0.22} />
          <path d={brush([on(-5, 40 * h), on(0, 34 * h), on(5, 40 * h)], 4)} opacity={0.8} />
        </g>}
        {trunk.away ? null : [-40, 40].map((x) => { const [cx, cy] = on(x, 142 * h); return Math.abs(x + trunk.yaw * 57) < 80 ? <circle key={x} cx={cx} cy={cy} r={4} fill={shadow(skin, 0.7)} opacity={0.6} /> : null; })}
      </g>
    </g>
  );
};

/** What is worn on the trunk, from the neck to a little below the hips. */
export const Top = ({ trunk, design, paint, id, camo, turn }: { trunk: Trunk; design: CharacterDesign; paint: Paint; id: string; camo: string; turn: number }) => {
  const { colors, outfit, proportions } = design;
  const { on, edge, high: h, thick } = trunk;
  if (outfit.pattern === "shawl") return null;
  const saree = outfit.pattern === "sari";
  const long = outfit.pattern === "kurta" || outfit.pattern === "coat";
  const low = long ? -8 : saree ? 62 : -26;
  const { away } = trunk;
  const dip = away ? 4 : saree ? 40 : outfit.collar === "shirt" || long ? 26 : 13;
  const neck = (degrees: number, off = 0): P => on(degrees, (229 - dip * Math.max(0, Math.cos(radians(degrees))) ** 3 + off) * h, 2);
  const neckline = steps(-90 - trunk.yaw * 57.3, 90 - trunk.yaw * 57.3, 11).map((degrees) => neck(degrees));
  /** A band along the neckline, that ends at the sides of the neck. */
  const collar = (width: number) => { const seen = steps(-90 - trunk.yaw * 57.3, 90 - trunk.yaw * 57.3, 11); return shape(seen.map((degrees) => neck(degrees, width / 2)), seen.toReversed().map((degrees) => neck(degrees, -width / 2))); };
  const sheets = id.replace(/-b$/, "");
  const hem = steps(90, -90, 9).map((degrees): P => { const [x, y] = on(degrees - trunk.yaw * 57.3, low * h, thick); return [x, y + 9 * Math.cos(radians(degrees))]; });
  const d = shape([...neckline, ...edge(1, 206 * h, low * h, thick, 12)], [...hem, ...edge(-1, low * h, 206 * h, thick, 12)]);
  const dark = shadow(colors.top, 0.5);
  const printed = outfit.pattern === "camo" || outfit.pattern === "print";
  const fit = (path: string) => path.replace(/(-?\d+(?:\.\d+)?)[\s,]+(-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => { const down = Number(y) * h; return `${trunk.wrap(Number(x) * proportions.bodyWidth * 0.78, down).toFixed(1)} ${down.toFixed(1)}`; });
  const waistFolds: P[][] = [
    [on(-84, 128 * h), on(-62, 118 * h), on(-44, 122 * h)], [on(84, 128 * h), on(62, 118 * h), on(44, 122 * h)],
    [on(-80, 34 * h), on(-56, 24 * h), on(-34, 28 * h)], [on(80, 40 * h), on(54, 28 * h), on(30, 34 * h)], [on(-78, 8 * h), on(-58, 2 * h), on(-40, 6 * h)], [on(76, 12 * h), on(60, 4 * h), on(46, 8 * h)],
  ];
  const panel = (degrees: number) => steps(212, low, 8).map((up) => on(degrees * (up > 60 ? 0.8 + ((up - 60) / 150) * 0.35 : 0.8), up * h, 1));
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      <Painted d={d} color={colors.top} id={sheets} paint={paint} weave={outfit.brocade === true}>
        {printed ? <path d={d} fill={`url(#${camo})`} /> : null}
        <g clipPath={`url(#${id})`}>
          {away && outfit.pattern !== "stripe" ? null : <TopDetails design={design} paint={paint} fit={fit} onBody={(x) => trunk.wrap(x * 0.78, -100 * h)} x={turn * 14 * Math.cos(trunk.yaw)} dark={dark} />}
          {outfit.pattern === "coat" && !away ? (
            <g>
              <path d={shape(panel(-26), panel(26).toReversed())} fill={colors.trim} />
              <Folds color={colors.trim} lines={[[on(-6, 150 * h), on(-4, 100 * h), on(-7, 50 * h)], [on(9, 120 * h), on(8, 70 * h), on(12, 30 * h)]]} />
              <Border line={panel(-26)} color={GOLD} width={13} /><Border line={panel(26)} color={GOLD} width={13} />
              {[-26, 26].map((x) => <path key={x} d={curve(panel(x * 0.78))} fill="none" stroke={paint.ink} strokeWidth={paint.line * 0.7} />)}
            </g>
          ) : null}
          {outfit.pattern === "kurta" && !away ? (
            <g>
              <path d={brush([on(-20, 214 * h), on(6, 176 * h), on(22, 120 * h), on(26, 20 * h)], 4, { blunt: 0.5 })} fill={paint.ink} />
              <Border line={[on(-24, 214 * h), on(2, 170 * h), on(18, 116 * h), on(22, 20 * h)]} color={GOLD} width={10} />
            </g>
          ) : null}
        </g>
        <Folds color={colors.top} lines={waistFolds} />
      </Painted>
      {saree ? <Painted d={shape(edge(1, 76 * h, -26, 4, 6), edge(-1, -26, 76 * h, 4, 6))} color={colors.drape ?? colors.bottom} id={sheets} paint={paint} line={`${curve([...edge(-1, -26, 76 * h, 4, 6)])} L ${curve(edge(1, 76 * h, -26, 4, 6)).slice(2)}`}><Folds color={colors.drape ?? colors.bottom} lines={[[on(84, 58 * h), on(62, 46 * h), on(44, 48 * h)], [on(84, 34 * h), on(60, 18 * h), on(38, 24 * h)], [on(82, 6 * h), on(56, -6 * h), on(32, 6 * h)]]} /></Painted> : null}
      {away && outfit.pattern === "hoodie" ? <Painted d={curve([on(-62, 214 * h, 4), on(0, 222 * h, 4), on(62, 214 * h, 4), on(48, 168 * h, 4), on(0, 146 * h, 4), on(-48, 168 * h, 4)], true)} color={dark} id={sheets} paint={paint} /> : outfit.pattern === "hoodie" ? (
        <g>
          <path d={`${curve([on(-16, 200 * h), on(-17, 176 * h), on(-15, 150 * h)])} ${curve([on(16, 200 * h), on(17, 172 * h), on(15, 158 * h)])}`} fill="none" stroke={paint.ink} strokeWidth={8} strokeLinecap="round" />
          <path d={`${curve([on(-16, 200 * h), on(-17, 176 * h), on(-15, 150 * h)])} ${curve([on(16, 200 * h), on(17, 172 * h), on(15, 158 * h)])}`} fill="none" stroke="#FFFBF2" strokeWidth={4.4} strokeLinecap="round" />
          <Painted d={collar(34)} color={dark} id={sheets} paint={paint} />
        </g>
      ) : saree ? <Painted d={collar(7)} color={GOLD} id={sheets} paint={paint} />
        : long ? <Painted d={collar(17)} color={GOLD} id={sheets} paint={paint}><path d={curve(neckline)} fill="none" stroke={shadow(GOLD, 0.6)} strokeWidth={2.6} strokeDasharray="7 7" /></Painted>
        : outfit.collar === "turtleneck" ? <Painted d={shape(steps(-90, 90, 7).map((x) => on(x - trunk.yaw * 57.3, (243 - 5 * Math.cos(radians(x))) * h, 3)), steps(90, -90, 7).map((x) => on(x - trunk.yaw * 57.3, (214 - 12 * Math.cos(radians(x))) * h, 2)))} color={dark} id={sheets} paint={paint} />
        : outfit.collar === "shirt" && !away ? [-1, 1].map((way) => <path key={way} d={curve([on(way * 4, 196 * h), on(way * 26, 222 * h), on(way * 66, 232 * h), on(way * 62, 212 * h), on(way * 34, 190 * h)], true).replaceAll("C", "C")} fill={outfit.pattern === "buttons" || outfit.pattern === "suit" || outfit.pattern === "tie" ? "#FFFBF2" : light(colors.top, 0.15)} {...paint.outline} strokeWidth={paint.line * 0.8} />)
        : <Painted d={collar(12)} color={dark} id={sheets} paint={paint} />}
      {outfit.badge && !away ? <text x={on(outfit.pattern === "hoodie" ? 0 : 32, 142 * h)[0]} y={-138 * h} textAnchor="middle" fontSize={26} fontWeight={800} fontFamily="monospace" fill={brightness(outfit.pattern === "hoodie" ? colors.trim : colors.top) > 170 ? paint.ink : "#FFFBF2"}>{outfit.badge}</text> : null}
    </g>
  );
};

/** Beads and a pendant. */
export const Chain = ({ trunk, design, paint }: { trunk: Trunk; design: CharacterDesign; paint: Paint }) => {
  const { high: h } = trunk;
  // From both sides of the neck, hanging in an open bow.
  const rope = (low: number, wide: number) => {
    const round = trunk.half(232 * h) + wide;
    return steps(-90, 90, 25).map((x): P => [
      trunk.mid(170 * h) + round * Math.sin(radians(within(x + trunk.yaw * 57.3, -90, 90))) + Math.max(0, trunk.half(170 * h) - round) * Math.sin(trunk.yaw) * Math.cos(radians(x)),
      -mix(224, low, Math.cos(radians(x))) * h,
    ]);
  };
  if (trunk.away) {
    const line = steps(-90, 90, 9).map((x) => trunk.on(x - trunk.yaw * 57.3, (222 - 6 * Math.cos(radians(x))) * h, 3));
    return <g fill="none"><path d={curve(line)} stroke={paint.ink} strokeWidth={8} /><path d={curve(line)} stroke={design.outfit.chain === "beads" ? "#7A2E1C" : GOLD} strokeWidth={4.8} /></g>;
  }
  const bead = design.outfit.chain === "beads" ? "#7A2E1C" : "#F6E7C4";
  const [px, py] = rope(140, 13)[12] ?? [0, 0];
  return (
    <g>
      <path d={curve(rope(190, 4))} fill="none" stroke={paint.ink} strokeWidth={7.5} /><path d={curve(rope(190, 4))} fill="none" stroke={design.outfit.chain === "beads" ? bead : GOLD} strokeWidth={4.4} />
      {rope(140, 11).slice(2, -2).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={design.outfit.chain === "beads" ? 4.8 : 3.8} fill={bead} stroke={paint.ink} strokeWidth={1.7} />)}
      {Math.abs(trunk.yaw) < 1.1 ? <g><circle cx={px} cy={py + 9} r={9.5} fill={GOLD} stroke={paint.ink} strokeWidth={2.4} /><circle cx={px} cy={py + 9} r={4.4} fill="#B3261E" stroke="#7C4A10" strokeWidth={1.4} /></g> : null}
    </g>
  );
};

/** A long cloth from the hip across the chest, over the left shoulder, with its end hanging down in front. */
export const Drape = ({ trunk, design, paint, id }: { trunk: Trunk; design: CharacterDesign; paint: Paint; id: string }) => {
  const { colors, outfit } = design;
  const { on, edge, high: h, yaw } = trunk;
  const saree = outfit.pattern === "sari";
  const color = colors.drape ?? (outfit.pattern === "shawl" ? colors.top : saree ? colors.bottom : colors.trim);
  const trim = outfit.pattern === "shawl" ? colors.trim : colors.border ?? GOLD;
  const off = 5;
  // It comes round from the back, so it always starts at the edge that is seen.
  const back = Math.min(-92, -90 - yaw * 57.3);
  const upper: P[] = saree
    ? [on(back, 96 * h, off), on(-66, 128 * h, off), on(-38, 158 * h, off), on(-8, 190 * h, off), on(18, 214 * h, off), on(34, 224 * h, off)]
    : [on(back, 62 * h, off), on(-62, 84 * h, off), on(-34, 116 * h, off), on(-8, 156 * h, off), on(14, 196 * h, off), on(26, 224 * h, off)];
  const lower: P[] = saree
    ? [on(8, -40 * h, off), on(22, 6 * h, off), on(33, 52 * h, off), on(43, 100 * h, off), on(54, 156 * h, off), on(66, 208 * h, off)]
    : [on(back, -14 * h, off), on(-60, -8 * h, off), on(-26, 14 * h, off), on(6, 58 * h, off), on(30, 118 * h, off), on(58, 208 * h, off)];
  const over: P[] = [on(34, 226 * h, off + 2), on(48, 220 * h, off + 3), on(66, 206 * h, off + 2)];
  const d = saree ? shape(upper, over, lower.toReversed(), [on(8, -40 * h, off), on(-40, -38 * h, off), on(back, -26 * h, off)], edge(-1, -26 * h, 96 * h, off, 6)) : shape(upper, over, lower.toReversed());
  const stole = outfit.drape === "stole";
  const from: P[] = saree ? [on(back, -36 * h, off), on(-70, 10 * h, off), on(-46, 60 * h, off), on(-16, 112 * h, off), on(16, 170 * h, off), on(40, 220 * h, off)] : [];
  const folds = saree ? [0.18, 0.42, 0.66, 0.86].map((t) => upper.map((p, k): P => mixP(p, lower[k] ?? p, t)).map((p, k): P => mixP(p, from[k] ?? p, 0.25))) : [0.2, 0.4, 0.58, 0.78].map((t, i) => upper.map((p, k): P => mixP(p, lower[k] ?? p, within(t + (k - 2) * 0.012 * (i % 2 ? 1 : -1)))));
  // The hanging end falls straight down from the chest, whatever the body does below it.
  const tail = (degrees: number, end: number): P[] => { const chest = on(degrees, 118 * h, off + 2); const spread = (degrees - 40) * trunk.flip; return [on(degrees * 0.92, 224 * h - Math.abs(degrees - 38) * 0.3, off + 3), on(degrees, 190 * h, off + 3), chest, [chest[0] + spread * 0.12, -40 * h], [chest[0] + spread * 0.2, end * h]]; };
  const [inner, middle, outer] = stole ? [tail(24, 172), tail(47, 168), tail(70, 156)] : [tail(23, 76), tail(44, 68), tail(64, 54)];
  const end = (line: P[]) => line.at(-1) ?? [0, 0];
  const step: P = [end(middle)[0], end(inner)[1] - 5];
  const strip = `${curve(inner)} L ${step[0]} ${step[1]} L ${end(middle)[0]} ${end(middle)[1]} L ${end(outer)[0]} ${end(outer)[1]} L ${curve(outer.toReversed()).slice(2)} Z`;
  const band = (up: number): P[][] => [[[end(inner)[0] - 1, end(inner)[1] - up], [step[0], step[1] - up]], [[step[0], end(middle)[1] - up], [end(outer)[0] + 1, end(outer)[1] - up]]];
  return (
    <g>
      <clipPath id={`${id}-drape`}><path d={d} /></clipPath>
      {stole ? null : <Painted d={d} line={saree ? `${curve(edge(-1, -40 * h, 96 * h, off, 6))} L ${curve(upper).slice(2)} L ${curve(over).slice(2)} L ${curve(lower.toReversed()).slice(2)}` : d} color={color} id={id} paint={paint} weave={outfit.brocade === true && !saree}>
        <g clipPath={`url(#${id}-drape)`}>
          <Folds color={color} lines={folds} width={15} />
          {saree ? <><Border line={upper.map(([x, y]): P => [x + 3, y + 6])} color={trim} width={15} /><Border line={lower.map(([x, y]): P => [x - 5, y - 6])} color={trim} width={17} /></> : null}
          {saree ? null : <Border line={lower.map(([x, y]): P => [x - 2, y - 4])} color={trim} width={6} />}
        </g>
      </Painted>}
      {saree || yaw > 1.25 ? null : (
        <g>
          <clipPath id={`${id}-tail`}><path d={strip} /></clipPath>
          <Painted d={strip} color={color} id={id} paint={paint} weave={outfit.brocade === true}>
            <g clipPath={`url(#${id}-tail)`}>{stole ? [inner, outer].map((line, i) => <Border key={`e${i}`} line={line} color={trim} width={20} />) : null}<Folds color={color} lines={[tail(33, 40), middle, tail(54, 24)]} />{band(stole ? 15 : 24).map((line, i) => <Border key={i} line={line} color={trim} width={stole ? 30 : 15} />)}</g>
          </Painted>
        </g>
      )}
    </g>
  );
};

/** The end of a sari that falls down the back. It is seen beside the body and, once she turns, behind it. */
export const Pallu = ({ trunk, design, paint, id }: { trunk: Trunk; design: CharacterDesign; paint: Paint; id: string }) => {
  const { colors } = design;
  const { half, mid, yaw, high: h } = trunk;
  const color = shadow(colors.drape ?? colors.bottom, 0.16);
  const trim = colors.border ?? GOLD;
  // On the left shoulder of the character, which goes to the far side or comes near.
  const side = Math.sin(yaw) > 0.35 ? -1 : 1;
  const x = (up: number, out: number) => mid(up) + side * (half(up) + out);
  const d = shape([[x(200 * h, -30), -200 * h], [x(150 * h, 4), -150 * h], [x(60 * h, 22), -60 * h], [x(-40, 26), 60], [x(-40, 28), 112]], [[x(-40, 28), 112], [x(-40, 10), 124], [x(-40, -8), 118], [x(-40, -30), 126]], [[x(-40, -30), 126], [x(40 * h, -40), 0], [x(180 * h, -50), -180 * h]]);
  return (
    <Painted d={d} color={color} id={id} paint={paint}>
      <Folds color={color} lines={[[[x(150 * h, -8), -150 * h], [x(20 * h, 8), 0], [x(-40, 8), 104]]]} />
      <Border line={[[x(-40, 27), 84], [x(-40, 8), 94], [x(-40, -30), 96]]} color={trim} width={26} />
    </Painted>
  );
};

export interface LegLine { hip: Point; knee: Point; ankle: Point; side: number }

/** Cloth round both legs: the skirt of a coat, a gown, or a sari with its pleats. It hangs from the hips and follows the knees and feet. */
export const Skirt = ({ legs, design, paint, id, length, color, trim, kind, yaw, away = false }: { /** From behind there are no pleats and no opening. */ away?: boolean; legs: readonly LegLine[]; design: CharacterDesign; paint: Paint; id: string; length: number; color: string; trim: string; kind: "coat" | "gown" | "sari" | "short"; yaw: number }) => {
  const [a, b] = legs.toSorted((one, two) => one.ankle.x - two.ankle.x);
  if (!a || !b) return null;
  const { proportions: p, outfit, colors } = design;
  const trunk = trunkOf(design, yaw);
  const hip = { x: (a.hip.x + b.hip.x) / 2, y: (a.hip.y + b.hip.y) / 2 + 8 };
  const waist = trunk.half(0) + 5;
  const top = hip.y + (kind === "coat" ? -4 : 12);
  const floor = Math.max(a.ankle.y, b.ankle.y) + 26;
  const low = mix(hip.y, floor, length);
  const along = (leg: LegLine) => { const t = within((low - leg.knee.y) / Math.max(1, leg.ankle.y - leg.knee.y)); return low < leg.knee.y ? mix(leg.hip.x, leg.knee.x, within((low - leg.hip.y) / Math.max(1, leg.knee.y - leg.hip.y))) : mix(leg.knee.x, leg.ankle.x, t); };
  const flare = (kind === "coat" ? 46 : kind === "short" ? 50 : 38) * (0.35 + 0.65 * p.bodyWidth);
  const [left, right] = [Math.min(along(a) - flare, hip.x - waist * (kind === "coat" ? 1.1 : 0.94)), Math.max(along(b) + flare, hip.x + waist * (kind === "coat" ? 1.1 : 0.94))];
  const [kneeL, kneeR] = [Math.min(mix(hip.x - waist, left, 0.5) - 4, Math.min(a.knee.x, b.knee.x) - 36 * p.limbs), Math.max(mix(hip.x + waist, right, 0.5) + 4, Math.max(a.knee.x, b.knee.x) + 36 * p.limbs)];
  /** One side of the cloth. Over a raised thigh it lies on it as far as the knee and hangs down from there, as long as it is. */
  const edge = (way: -1 | 1, t: number): P => {
    const leg = way * (a.knee.x - b.knee.x) > 0 ? a : b;
    const thigh = Math.hypot(leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y);
    const raised = way * (leg.knee.x - leg.hip.x) > 0 ? within((0.8 - (leg.knee.y - leg.hip.y) / Math.max(1, thigh)) / 0.45) : 0;
    const [knee, hem] = [way < 0 ? kneeL : kneeR, way < 0 ? left : right];
    const bend: P = [mix(knee, leg.knee.x + way * 34 * p.limbs, raised), mix(mix(top, low, 0.55), leg.knee.y - 6, raised)];
    const end: P = [mix(hem, leg.knee.x + way * 26, raised), mix(low, Math.min(low, leg.knee.y + Math.max(34, low - hip.y - thigh)), raised)];
    if (t >= 0.55) return mixP(bend, end, (t - 0.55) / 0.45);
    const on = mixP([hip.x + way * waist, top], bend, t / 0.55);
    // The thigh is as thick as it is, whichever way it points.
    const [ox, oy] = [(way * (leg.knee.y - leg.hip.y)) / Math.max(1, thigh), (-way * (leg.knee.x - leg.hip.x)) / Math.max(1, thigh)];
    const thick = 42 * p.limbs * Math.sin((Math.PI * t) / 0.55) * (way * (leg.knee.x - leg.hip.x) > 0 ? within((0.97 - (leg.knee.y - leg.hip.y) / Math.max(1, thigh)) / 0.2) : 0);
    return [on[0] + ox * thick, on[1] + oy * thick];
  };
  const at = (s: number, t: number): P => { // s from -1 to 1 across, t from the waist to the hem
    const [l, r] = [edge(-1, t), edge(1, t)];
    return [mix(l[0], r[0], (s + 1) / 2), mix(l[1], r[1], (s + 1) / 2) + 11 * (1 - s * s) * t];
  };
  const line = (s: number, from = 0, to = 1) => steps(from, to, 5).map((t) => at(s, t));
  const across = (t: number) => steps(-1, 1, 9).map((s) => at(s, t));
  // Where the middle of the front is, seen from here.
  const front = Math.sin(yaw) * 0.92;
  const d = shape(line(1), across(1).toReversed(), line(-1).toReversed());
  const pleats = kind === "sari" && !away ? [-0.12, 0, 0.12, 0.24, 0.36].map((s) => line(within(front + s * (1.1 - Math.abs(front) * 0.6), -0.96, 0.96), 0.2, 0.97)) : [-0.72, -0.4, 0.42, 0.74].map((s) => line(within(s + front * 0.3, -0.92, 0.92), 0.25, 0.94));
  const sweep = kind === "sari" && !away ? [0.1, 0.24, 0.4].map((t) => [at(0.98, t * 0.55), at(within(front + 0.6, -0.9, 0.9), t + 0.06), at(within(front + 0.2, -0.9, 0.9), t + 0.02)]) : [];
  /** How far across the front a place is, from its angle round the body. */
  const seen = (degrees: number) => within(Math.sin(radians(within(degrees + yaw * 57.3, -90, 90))), -0.98, 0.98);
  const wrapEdge: P[] = [at(seen(16), 0), at(seen(3), 0.12), at(seen(-26), 0.33), at(-0.99, 0.52)];
  return (
    <g>
      <clipPath id={`${id}-skirt`}><path d={d} /></clipPath>
      <Painted d={d} line={kind === "sari" ? `${curve(line(-1))} L ${curve(across(1)).slice(2)} L ${curve(line(1).toReversed()).slice(2)}` : d} color={color} id={id} paint={paint} weave={outfit.brocade === true && kind === "coat"}>
        <path d={d} fill={`url(#${id}-fall)`} />
        <Folds color={color} lines={[...pleats, ...sweep]} width={kind === "sari" ? 12 : 16} />
        <g clipPath={`url(#${id}-skirt)`}>
          {outfit.pattern === "coat" && kind === "coat" && !away ? (
            <g>
              <path d={shape(line(within(front - 0.24, -1, 1)), line(within(front + 0.24, -1, 1)).toReversed())} fill={colors.trim} />
              <Folds color={colors.trim} lines={[line(within(front - 0.08, -0.98, 0.98), 0.1, 0.95), line(within(front + 0.1, -0.98, 0.98), 0.2, 0.95)]} />
              {[-0.27, 0.27].map((s) => <Border key={s} line={line(within(front + s, -1, 1))} color={trim} width={12} />)}
              {[-0.23, 0.23].map((s) => <path key={s} d={curve(line(within(front + s, -1, 1)))} fill="none" stroke={paint.ink} strokeWidth={paint.line * 0.7} />)}
            </g>
          ) : null}
          {kind === "sari" && yaw > -1.1 && !away ? (
            <g>
              <path d={shape(wrapEdge, [at(-1, 0.52), at(-1, 0)])} fill={color} /><path d={shape(wrapEdge, [at(-1, 0.52), at(-1, 0)])} fill={`url(#${id}-fall)`} />
              <Folds color={color} lines={[[at(-0.96, 0.4), at(-0.5, 0.24), at(front + 0.1, 0.06)].map(([x, y]): P => [x, y]), [at(-0.96, 0.24), at(-0.55, 0.12), at(front - 0.1, 0.02)]]} />
              <path d={curve(wrapEdge)} fill="none" stroke={paint.ink} strokeWidth={17 + paint.outline.strokeWidth * 2} /><Border line={wrapEdge} color={trim} width={17} />
            </g>
          ) : null}
          <Border line={across(1).map(([x, y]): P => [x, y - 9])} color={trim} width={kind === "short" ? 5 : 18} />
          <path d={curve(across(1).map(([x, y]): P => [x, y - 20]))} fill="none" stroke={shadow(trim, 0.7)} strokeWidth={1.8} opacity={0.8} />
          {kind === "coat" && outfit.pattern === "kurta" && !away ? <path d={brush(line(within(front + 0.34, -0.97, 0.97), 0, 1), 4, { blunt: 0.6 })} fill={paint.ink} /> : null}
        </g>
      </Painted>
    </g>
  );
};

/** Cloth wound round the waist, with a knot and a hanging end, or a belt with a buckle. */
export const Sash = ({ trunk, design, paint, id }: { trunk: Trunk; design: CharacterDesign; paint: Paint; id: string }) => {
  const { colors, outfit } = design;
  const color = colors.sash ?? colors.trim;
  const { on, high: h, yaw } = trunk;
  const ring = (up: number) => steps(-90, 90, 9).map((x): P => { const [px, py] = on(x - yaw * 57.3, up * h, 6); return [px, py + 7 * Math.cos(radians(x))]; });
  const d = shape(ring(34), ring(-6).toReversed());
  const [kx, ky] = on(outfit.sash === "belt" ? 0 : 34, 13 * h, 8);
  return (
    <g>
      <Painted d={d} color={color} id={id} paint={paint}><Folds color={color} width={7} lines={outfit.sash === "belt" ? [] : [ring(22), ring(12).map(([x, y], i): P => [x, y + (i % 3) - 1]), ring(2)]} /></Painted>
      {outfit.sash === "belt" ? (
        <g><Border line={ring(28)} color={GOLD} width={6} /><Border line={ring(0)} color={GOLD} width={6} />{Math.abs(yaw) < 1.3 && !trunk.away ? <g transform={`translate(${kx} ${ky + 7}) scale(${Math.max(0.3, Math.cos(yaw))} 1)`}><circle r={23} fill={GOLD} {...paint.outline} /><circle r={16} fill="none" stroke="#8A5310" strokeWidth={2.4} strokeDasharray="4 4" /><circle r={8} fill="#1E7F63" stroke="#8A5310" strokeWidth={2} /></g> : null}</g>
      ) : trunk.away ? null : (
        <g>
          <Painted d={curve([[kx - 12, ky], [kx - 17, ky + 50], [kx - 20, ky + 116], [kx - 4, ky + 122], [kx + 14, ky + 114], [kx + 16, ky + 50], [kx + 11, ky]], true)} color={color} id={id} paint={paint}>
            <Border line={[[kx - 19, ky + 102], [kx - 3, ky + 106], [kx + 15, ky + 101]]} color={GOLD} width={8} /><Folds color={color} width={8} lines={[[[kx - 4, ky + 10], [kx - 6, ky + 60], [kx - 8, ky + 98]], [[kx + 5, ky + 10], [kx + 6, ky + 60], [kx + 5, ky + 96]]]} />
          </Painted>
          <Painted d={curve([[kx - 15, ky - 14], [kx + 2, ky - 18], [kx + 16, ky - 10], [kx + 15, ky + 16], [kx, ky + 20], [kx - 15, ky + 14]], true)} color={color} id={id} paint={paint} />
        </g>
      )}
    </g>
  );
};

const LEATHER = "#7A4326";
/** A leather strap along a line on the body. */
const Strap = ({ line, color, paint }: { line: readonly P[]; color: string; paint: Paint }) => (
  <g fill="none">
    <path d={curve(line)} stroke={paint.outline.stroke} strokeWidth={15 + paint.outline.strokeWidth * 2} />
    <path d={curve(line)} stroke={color} strokeWidth={15} />
    <path d={curve(line.map(([x, y]): P => [x - 3, y - 2]))} stroke={light(color, 0.5)} strokeWidth={2.4} opacity={0.55} />
  </g>
);

/** Two straps that cross on the chest and on the back. */
export const Straps = ({ trunk, design, paint }: { trunk: Trunk; design: CharacterDesign; paint: Paint }) => {
  const { on, high: h } = trunk;
  const color = design.colors.leather ?? LEATHER;
  const line = (way: number) => steps(0, 1, 9).map((t) => on(way * mix(46, -66, t), mix(218, 26, t) * h, 4));
  const [x, y] = on(0, 139 * h, 4);
  return (
    <g>
      <Strap line={line(1)} color={color} paint={paint} /><Strap line={line(-1)} color={color} paint={paint} />
      {Math.abs(trunk.yaw) > 1.2 ? null : <g transform={`translate(${x} ${y}) scale(${Math.max(0.35, Math.cos(trunk.yaw))} 1)`}><path d="M 0 -17 L 15 0 L 0 17 L -15 0 Z" fill={trunk.away ? shadow(color, 0.3) : GOLD} {...paint.outline} strokeLinejoin="round" />{trunk.away ? null : <circle r={4} fill={shadow(GOLD, 0.6)} />}</g>}
    </g>
  );
};

/** Whether what hangs at the left hip is on the far side of the body. */
export const bagHidden = (trunk: Trunk) => Math.abs((trunk.away ? -74 : 74) + trunk.yaw * 57.3) > 100;
/** A bag at the left hip, on a strap over the shoulder. */
export const Bag = ({ trunk, design, paint, id }: { trunk: Trunk; design: CharacterDesign; paint: Paint; id: string }) => {
  const { on, high: h } = trunk;
  const color = design.colors.leather ?? LEATHER;
  const way = trunk.away ? -1 : 1;
  const [x, y] = on(way * 74, -34 * h, 14);
  const slim = 0.62 + 0.38 * Math.abs(Math.cos(((way * 74) / 57.3 + trunk.yaw)));
  const line: P[] = [on(way * 48, 220 * h, 5), on(way * 58, 160 * h, 5), on(way * 68, 90 * h, 6), on(way * 73, 20 * h, 9), [x, y]];
  return (
    <g>
      <Strap line={line} color={color} paint={paint} />
      <g transform={`translate(${x} ${y}) scale(${slim} 1)`}>
        <Painted d="M -36 0 C -44 30 -44 62 -34 74 C -14 82 16 82 34 74 C 44 62 44 30 36 0 Z" color={color} id={id} paint={paint} />
        <Painted d="M -38 -8 C -18 -14 18 -14 38 -8 C 44 14 36 38 0 44 C -36 38 -44 14 -38 -8 Z" color={light(color, 0.12)} id={id} paint={paint}>
          <path d="M -30 2 C -34 18 -26 31 0 36 C 26 31 34 18 30 2" fill="none" stroke={shadow(color, 0.6)} strokeWidth={2.2} strokeDasharray="6 5" />
        </Painted>
        <circle cy={36} r={6} fill={GOLD} stroke={paint.ink} strokeWidth={2.4} />
      </g>
    </g>
  );
};

/** From behind: the end of a sari, from the left shoulder down over the back. */
export const Fall = ({ trunk, design, paint, id }: { trunk: Trunk; design: CharacterDesign; paint: Paint; id: string }) => {
  const { on, high: h } = trunk;
  const color = design.colors.drape ?? design.colors.bottom;
  const trim = design.colors.border ?? GOLD;
  const line = (degrees: number, end: number): P[] => { const hip = on(degrees, 0, 8); return [on(degrees * 0.9, 222 * h - Math.abs(degrees + 40) * 0.4, 5), on(degrees, 180 * h, 6), on(degrees, 90 * h, 6), hip, [hip[0] + (degrees + 40) * 0.14, end]]; };
  const [inner, middle, outer] = [line(-12, 116), line(-42, 122), line(-76, 108)];
  const d = shape(inner, outer.toReversed());
  const low = [inner, middle, outer].map((one, i): P => { const [x, y] = one.at(-1) ?? [0, 0]; return [x + (i - 1) * -2, y - 16]; });
  return (
    <g>
      <clipPath id={`${id}-fall-end`}><path d={d} /></clipPath>
      <Painted d={d} color={color} id={id} paint={paint}>
        <g clipPath={`url(#${id}-fall-end)`}>
          <Folds color={color} lines={[line(-28, 112), line(-46, 116), line(-62, 108)]} />
          <Border line={inner} color={trim} width={24} /><Border line={outer} color={trim} width={18} /><Border line={low} color={trim} width={34} />
        </g>
      </Painted>
    </g>
  );
};

/** The round back that comes up behind the neck when somebody bends towards the camera. */
export const BentBack = ({ seen, from, to, design, paint, id }: { seen: Seen; from: Point; to: Point; design: CharacterDesign; paint: Paint; id: string }) => {
  const bent = Math.sqrt(Math.max(0, 1 - Math.min(1, seen.trunk / 0.82) ** 2));
  const { colors, outfit } = design;
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const wide = Math.hypot(dx, dy);
  if (bent < 0.05 || wide < 20) return null;
  const high = 96 * bent * (0.4 + 0.6 * design.proportions.bodyWidth);
  /** Along the shoulders, and up from them. */
  const at = (along: number, up: number): P => [from.x + dx * along + (dy / wide) * up, from.y + dy * along - (dx / wide) * up];
  const over = [at(-0.06, -26 * bent), at(-0.02, high * 0.36), at(0.2, high * 0.86), at(0.5, high), at(0.8, high * 0.86), at(1.02, high * 0.36), at(1.06, -26 * bent)];
  const d = shape(over, [at(1.06, -26 * bent), at(0.5, -34 * bent), at(-0.06, -26 * bent)]);
  const bare = outfit.pattern === "shawl";
  return (
    <g>
      <clipPath id={`${id}-back`}><path d={d} /></clipPath>
      <path d={d} fill={bare ? colors.skin : colors.top} />
      <g clipPath={`url(#${id}-back)`}>
        {bare ? <path d={shape([at(0.66, -40), at(0.62, high * 0.5), at(0.42, high + 12)], [at(0.42, high + 12), at(0.78, high + 12)], [at(0.78, high + 12), at(0.94, high * 0.5), at(0.98, -40)])} fill={colors.top} {...paint.outline} strokeWidth={paint.line * 0.9} /> : null}
        <path d={shape(over.map(([x, y]): P => [x, y]), [at(1.06, -26 * bent), at(0.5, high * 0.45), at(-0.06, -26 * bent)])} fill={shadow(bare ? colors.skin : colors.top, 0.4)} opacity={0.16} />
      </g>
      <path d={curve(over)} fill="none" {...paint.outline} />
    </g>
  );
};
