import type { ReactNode } from "react";
import { tint } from "../../core/color";
import type { CharacterDesign } from "../design";
import { isThing } from "../doing";
import { carries, NaturalHand } from "./hand";
import { bendArm, type bendLeg } from "../limbs";
import type { Paint } from "../paint";
import type { HandShape, Point } from "../pose";
import type { ArmProps } from "../rig";
import { Border, Folds, type LegLine } from "./body";
import { GOLD, light, shadow } from "./colors";
import { brush, curve, limb, mix, mixP, onLimb, shape, thickness, within, xy, type Muscle, type P } from "./ink";

const UPPER: Muscle = [[0, 11, 11], [0.08, 17, 17], [0.22, 21.5, 21.5], [0.5, 19, 19.5], [0.82, 16.5, 17], [1, 16.5, 16.5]];
const FORE: Muscle = [[0, 16.5, 16.5], [0.26, 18.5, 18], [0.6, 15.5, 15], [0.9, 11.6, 11.6], [1, 11.2, 11.2]];
const SLEEVE: Muscle = [[0, 12, 12], [0.08, 19, 19], [0.22, 24, 24], [0.6, 24, 24], [1, 22, 22]];
const FORESLEEVE: Muscle = [[0, 22, 22], [0.4, 21.5, 21.5], [1, 18, 18]];
const SHORT: Muscle = [[0, 12, 12], [0.08, 19, 19], [0.22, 23.5, 23.5], [0.62, 24.5, 24.5], [1, 24, 24]];

/** Shade along the side of a limb that is away from the light. */
const Shade = ({ a, b, muscle, size, color, from = 0, to = 1, shine = 0.2 }: { shine?: number; a: P; b: P; muscle: Muscle; size: number; color: string; from?: number; to?: number }) => {
  const at = onLimb(a, b, muscle, size);
  // Light comes from the upper left, so the shade is where the edge looks right or down.
  const [p, q] = [at(0.5, 1), at(0.5, 0)];
  const way = (p[0] - q[0]) * 0.85 + (p[1] - q[1]) * 0.5 > 0 ? 1 : -1;
  const ts = [0, 0.14, 0.32, 0.5, 0.68, 0.86, 1];
  /** Along the edge, reaching inwards to `s` in the middle and thinning out at both ends. */
  const crescent = (way: number, s: number) => shape(ts.map((t) => at(mix(from, to, t), way * (1 - (1 - s) * Math.sin(t * Math.PI) ** 0.45))), ts.map((t) => at(mix(from, to, t), way)).toReversed());
  const dark = shadow(color, 0.6);
  return (
    <g>
      <path d={crescent(way, 0.1)} fill={dark} opacity={0.16} />
      <path d={crescent(way, 0.5)} fill={dark} opacity={0.24} />
      <path d={brush([at(mix(from, to, 0.14), -way * 0.5), at(mix(from, to, 0.5), -way * 0.56), at(mix(from, to, 0.88), -way * 0.5)], size * 9)} fill={light(color, 0.6)} opacity={shine} />
    </g>
  );
};

type Piece = { a: P; b: P; muscle: Muscle; from?: number; flatEnd?: boolean; to?: number; bow?: number };
/** How far down the upper arm its outline begins, where it lies on the body. */
const OPEN = 0.4;
/** Pieces of one limb: first the outline of all, then the colour of all, so that no line runs across a joint. */
const Joined = ({ pieces, size, color, paint, open = 0, bareTop = false, children, soft = true, shine }: { shine?: number; pieces: readonly Piece[]; size: number; color: string; paint: Paint; open?: number; /** Draws no line round the shoulder, only its colour. */ bareTop?: boolean; children?: ReactNode; soft?: boolean }) => (
  <g>
    {paint.outline.strokeWidth > 0 ? pieces.map(({ a, b, muscle, from = 0, to = 1, flatEnd = false, bow = 0 }, i) => {
      const start = Math.max(from, i === 0 ? (bareTop ? OPEN : open) : 0);
      return <path key={i} d={limb(a, b, muscle, size, { from: start, to, flatStart: i === 0 && start > 0, bow, flatEnd, grow: paint.outline.strokeWidth / 2 })} fill={paint.outline.stroke} stroke={paint.outline.stroke} strokeWidth={paint.outline.strokeWidth} strokeLinejoin="round" />;
    }) : null}
    {pieces.map(({ a, b, muscle, from = 0, to = 1, flatEnd = false, bow = 0 }, i) => <path key={i} d={limb(a, b, muscle, size, { from: Math.max(from, i === 0 ? open * 0.94 : 0), to, flatStart: i === 0 && open > 0, bow, flatEnd })} fill={color} stroke={color} strokeWidth={0.7} />)}
    {soft ? pieces.map(({ a, b, muscle, from = 0, to = 1 }, i) => <Shade key={i} a={a} b={b} muscle={muscle} size={size} color={color} from={Math.max(from, i === 0 ? Math.max(open, 0.12) : 0)} to={to} {...(shine === undefined ? {} : { shine })} />) : null}
    {children}
  </g>
);

export interface NaturalArmProps extends Omit<ArmProps, "front" | "camo"> {
  /** "whole" is outlined all round. "joined" lies on the body with no line round the shoulder, and "over" leaves the shoulder out, for what is worn on it. */
  layer: "whole" | "joined" | "over"; id: string;
  /** The hand lies on the own body. */
  lies?: boolean;
  shapes?: Partial<Record<HandShape, number>>;
}

export const NaturalArm = ({ layer, shoulder, hand, side, shape: asked, lies = false, reach, yaw, exact, drag, swing, design, paint, holding, tilt, aim, time, id, bend, shapes }: NaturalArmProps) => {
  // A hand closes only round something, and a fist or a spread hand does not lie on a hip or a heart.
  const gone = isThing(holding) && !holding.draw({ tilt: 0, time });
  const fitting = (one: HandShape): HandShape => ((carries(one) && gone) || (lies && (one === "fist" || one === "open")) ? "relaxed" : one);
  const grip = fitting(asked);
  const mixed: Partial<Record<HandShape, number>> = {};
  for (const [one, share] of Object.entries(shapes ?? { [asked]: 1 }) as [HandShape, number][]) mixed[fitting(one)] = (mixed[fitting(one)] ?? 0) + share;
  const { control, end } = bendArm({ shoulder, hand, side, reach, yaw, exact, design, ...(bend === undefined ? {} : { bend }) });
  const { colors, outfit, proportions } = design;
  const size = proportions.limbs;
  const [s, e, w] = [xy(shoulder), xy(control), xy(end)];
  const bare = outfit.pattern === "shawl";
  const long = outfit.sleeves === "long" && !bare;
  const fabric = outfit.pattern === "varsity" ? colors.trim : colors.top;
  const angle = (Math.atan2(end.y - control.y, end.x - control.x) * 180) / Math.PI;
  /** In a clip, an arm folded towards the camera has the hand, and what it holds, in front of its own sleeve. */
  const before = bend?.led !== undefined && bend.led.share > 0.5 && (shoulder.x - control.x) * (end.x - control.x) + (shoulder.y - control.y) * (end.y - control.y) > 0.5 * Math.hypot(shoulder.x - control.x, shoulder.y - control.y) * Math.hypot(end.x - control.x, end.y - control.y);
  const open = layer === "over" ? OPEN : 0;
  const bareTop = layer === "joined";
  const crease = shadow(colors.skin, 0.55);
  const upper = onLimb(s, e, UPPER, size);
  const inner = (angleOf(s, e) - angleOf(e, w) + 540) % 360 - 180 > 0 ? 1 : -1;
  const hem = 0.66;
  const sleeve = onLimb(s, e, SHORT, size);
  const royal = outfit.pattern === "kurta" || outfit.pattern === "coat" || outfit.pattern === "sari";
  // A woven or printed pattern goes along with the sleeve.
  const cloth = outfit.pattern === "camo" || outfit.pattern === "print" ? `${id}-camo` : outfit.brocade ? `${id}-weave` : null;
  const weave = (d: string, from: P, to: P, name: string) => (cloth === null ? null : (
    <g>
      <pattern id={`${cloth}${side}${layer}${name}`} href={`#${cloth}`} patternTransform={`translate(${from[0]} ${from[1]}) rotate(${angleOf(from, to) - 90})`} />
      <path d={d} fill={`url(#${cloth}${side}${layer}${name})`} />
    </g>
  ));
  const handPart = (part: "back" | "front") => (
    <g transform={`translate(${end.x} ${end.y})`}>
      <NaturalHand {...{ side, shape: grip, shapes: mixed, hand, angle, exact, drag, swing, tilt, aim, time, holding, design, paint, shoulder, part }} bent={(bend?.led?.palm ?? 0) * (bend?.led?.share ?? 0)} elbow={control} wrist={end} />
    </g>
  );
  /** Behind the arm is the thing in the hand. The hand itself goes on from the wrist. */
  const bangles = outfit.bangles ? [0.8, 0.87, 0.94].map((t) => {
    const at = onLimb(e, w, long ? FORESLEEVE : FORE, size);
    const line: P[] = [at(t, -1.22), [mix(at(t, 0)[0], w[0], 0.12), mix(at(t, 0)[1], w[1], 0.12)], at(t, 1.22)];
    return <g key={t} fill="none" strokeLinecap="round"><path d={curve(line)} stroke={paint.ink} strokeWidth={7} /><path d={curve(line)} stroke={GOLD} strokeWidth={4} /></g>;
  }) : null;
  return (
    <g>
      {/* Drawn first, so that the wrist runs into the hand without a line. */}
      {long ? (
        <>
          {handPart("back")}{handPart("front")}
          <Joined pieces={[{ a: s, b: e, muscle: SLEEVE }, { a: e, b: w, muscle: FORESLEEVE, flatEnd: true, bow: 0.05 }]} size={size} color={fabric} paint={paint} open={open} bareTop={bareTop} shine={0.08}>
            {weave(limb(s, e, SLEEVE, size, { from: open }), s, e, "a")}{weave(limb(e, w, FORESLEEVE, size, { flatEnd: true }), e, w, "b")}
            <Folds color={fabric} width={8} lines={[[mixP(e, s, 0.16), 0.3], [mixP(e, w, 0.14), 0.4]].map(([p], i): P[] => { const at = onLimb(i ? e : s, i ? w : e, i ? FORESLEEVE : SLEEVE, size); void p; return i ? [at(0.05, inner * 0.9), at(0.16, inner * 0.2), at(0.2, -inner * 0.3)] : [at(0.92, inner * 0.9), at(0.8, inner * 0.2), at(0.76, -inner * 0.3)]; })} />
            <Border line={[0.88, 0.9, 0.88].map((t, i) => onLimb(e, w, FORESLEEVE, size)(t, i - 1))} color={royal ? GOLD : shadow(fabric, 0.35)} width={royal ? 20 : 12} />
          </Joined>
        </>
      ) : (
        <>
          {before ? null : handPart("back")}
          <Joined pieces={[{ a: s, b: e, muscle: UPPER, from: bare ? 0 : 0.4 }, { a: e, b: w, muscle: FORE, to: 0.96, flatEnd: true }]} size={size} color={colors.skin} paint={paint} open={bare ? open : 0.4} bareTop={bareTop}>
            {/* The fold inside the elbow. */}
            <path d={brush([upper(0.93, inner * 0.92), upper(0.99, inner * 0.35), upper(1.02, -inner * 0.05)], 3)} fill={crease} opacity={0.7} />
            {design.face.mark === "ash" && bare ? [0.42, 0.52].map((t) => <path key={t} d={brush([upper(t, -0.84), upper(t + 0.02, 0), upper(t, 0.84)], 6, { blunt: 0.5 })} fill="#FFF7E6" opacity={0.85} />) : null}
          </Joined>
          {before ? null : handPart("front")}
          {bare ? null : (
            <Joined pieces={[{ a: s, b: e, muscle: SHORT, to: hem, flatEnd: true, bow: 0.06 }]} size={size} color={fabric} paint={paint} open={open} bareTop={bareTop} shine={0.08}>
              {weave(limb(s, e, SHORT, size, { from: open, to: hem, flatEnd: true }), s, e, "a")}
              <Border line={[sleeve(hem - 0.05, -1), sleeve(hem - 0.03, 0), sleeve(hem - 0.05, 1)]} color={outfit.pattern === "sari" ? colors.border ?? GOLD : shadow(fabric, 0.35)} width={outfit.pattern === "sari" ? 12 : 6} />
              <Folds color={fabric} width={8} lines={[[sleeve(0.3, inner * 0.9), sleeve(0.42, inner * 0.3), sleeve(0.45, -inner * 0.2)]]} />
            </Joined>
          )}
          {before ? (
            <>
              {handPart("back")}
              {/* The forearm once more, or the wrist would end on the thing in the hand. */}
              <Joined pieces={[{ a: e, b: w, muscle: FORE, to: 0.96, flatEnd: true }]} size={size} color={colors.skin} paint={paint} open={0} bareTop={false}>{null}</Joined>
              {handPart("front")}
            </>
          ) : null}
        </>
      )}
      {bangles}
    </g>
  );
};
const angleOf = (a: P, b: P) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

const THIGH: Muscle = [[0, 36, 36], [0.5, 32, 32], [1, 24, 24]];
const SHIN: Muscle = [[0, 24, 24], [0.3, 25, 23], [0.75, 16, 16], [1, 14, 14]];
const TROUSER: Muscle = [[0, 44, 44], [0.4, 40, 40], [1, 32, 32]];
const TROUSERLEG: Muscle = [[0, 32, 32], [0.5, 29, 29], [1, 26, 26]];
const DHOTI: Muscle = [[0, 44, 44], [0.35, 47, 47], [0.75, 45, 45], [1, 43, 43]];
const DHOTILEG: Muscle = [[0, 43, 43], [0.2, 45, 45], [0.5, 41, 41], [0.8, 32, 32], [1, 30, 30]];

export interface NaturalLegProps extends LegLine, Pick<ReturnType<typeof bendLeg>, "forward" | "pitch" | "ankle"> { foot: Point; design: CharacterDesign; paint: Paint; far: boolean }

const Foot = ({ ankle, side, forward, pitch, design, paint }: Pick<NaturalLegProps, "ankle" | "side" | "forward" | "pitch" | "design" | "paint">) => {
  const { colors, outfit } = design;
  const facing = side * (1 - Math.abs(forward)) + forward;
  const { skin, shoes } = colors;
  const crease = shadow(skin, 0.6);
  const outline = { ...paint.outline, strokeWidth: paint.outline.strokeWidth / 0.9 };
  const naked = "M -19 -52 C -18 -36 -27 -28 -28 -14 C -29 -3 -18 -1 -4 -2 C 12 -5 26 -1 42 -1 C 58 0 68 -5 64 -14 C 58 -24 36 -28 26 -37 C 20 -42 19 -46 19 -52 Z";
  const shoe = outfit.shoes === "juttis"
    ? "M -25 -30 C -32 -20 -32 -4 -24 -1 L 44 -1 C 62 -1 74 -10 77 -24 C 78 -33 70 -36 67 -29 C 64 -21 52 -24 38 -29 C 22 -34 2 -28 -25 -30 Z"
    : "M -24 -44 C -32 -32 -33 -8 -28 -3 L 62 -3 C 70 -4 68 -18 56 -23 C 40 -28 28 -34 20 -46 C 8 -40 -10 -40 -24 -44 Z";
  return (
    <g transform={`translate(${ankle.x} ${ankle.y}) rotate(${pitch}) translate(0 44) scale(${(facing < 0 ? -1 : 1) * Math.max(0.62, Math.abs(facing)) * 0.9} 0.9)`}>
      {outfit.shoes === "sandals" || outfit.shoes === "barefoot" || outfit.shoes === "juttis" ? (
        <g>
          {outfit.shoes === "sandals" ? <path d="M -32 -8 C -34 4 -26 6 -12 6 L 50 6 C 66 6 74 0 70 -10 L 40 -8 Z" fill={shadow(shoes, 0.3)} {...outline} /> : null}
          <path d={naked} fill={skin} /><path d="M 4 -52 C 6 -36 20 -30 40 -22 C 56 -16 62 -10 62 -3 L -4 -2 C 10 -12 2 -30 -4 -52 Z" fill={shadow(skin, 0.55)} opacity={0.2} />
          <path d={naked.replace(/^M (\S+) (\S+)/, "M $1 $2").replace(/ Z$/, "")} fill="none" {...outline} />
          <path d={["M 40 -3 C 40 -9 43 -12 48 -12", "M 49 -3 C 49 -8 52 -11 56 -11", "M 57 -4 C 57 -8 59 -9 62 -9"].join(" ")} fill="none" stroke={paint.ink} strokeWidth={2.2} strokeLinecap="round" opacity={0.8} />
          <path d={brush([[-16, -26], [-12, -20], [-14, -14]], 3)} fill={crease} opacity={0.6} />
          {outfit.shoes === "sandals" ? <><path d="M 4 -3 C 6 -18 14 -31 25 -38 L 44 -28 C 34 -22 28 -12 27 -2 Z" fill={shoes} {...outline} /><path d="M 11 -8 C 14 -19 20 -27 28 -33" fill="none" stroke={light(shoes, 0.4)} strokeWidth={3} strokeLinecap="round" opacity={0.7} /></> : null}
        </g>
      ) : null}
      {outfit.shoes === "sandals" || outfit.shoes === "barefoot" ? null : (
        <g>
          {outfit.shoes === "high-tops" ? <path d="M -24 -78 L 22 -78 L 24 -40 L -26 -36 Z" fill={shoes} {...outline} /> : null}
          <path d={shoe} fill={shoes} /><path d="M 10 -30 C 30 -20 52 -20 64 -8 L 60 -3 L -20 -3 C 0 -8 8 -16 10 -30 Z" fill={shadow(shoes, 0.6)} opacity={0.3} />
          <path d={shoe} fill="none" {...outline} />
          {outfit.shoes === "juttis" ? <path d="M -22 -24 C 0 -22 20 -27 36 -23" fill="none" stroke={GOLD} strokeWidth={4.4} strokeLinecap="round" /> : (
            <><path d="M -30 -4 L 65 -4" stroke={tint(shoes, "#FFFBF2", 0.82)} strokeWidth={9} strokeLinecap="round" /><path d="M -32 2 L 67 2" stroke={paint.ink} strokeWidth={3} strokeLinecap="round" /><path d="M 14 -36 L 23 -28 M 25 -32 L 33 -24" stroke={tint(shoes, "#FFFBF2", 0.82)} strokeWidth={4} strokeLinecap="round" /></>
          )}
        </g>
      )}
    </g>
  );
};

export const NaturalLeg = ({ hip, knee, ankle, side, forward, pitch, design, paint, far }: NaturalLegProps) => {
  const { colors, outfit, proportions } = design;
  const size = proportions.limbs;
  const [h, k, a] = [xy(hip), xy(knee), xy(ankle)];
  const trousers = outfit.bottom === "trousers";
  const cloth = colors.bottom;
  const wide = 0.45 * proportions.bodyWidth + 0.55 * size;
  const dhoti = outfit.bottom === "dhoti";
  const inner = -side;
  const upper = onLimb(h, k, DHOTI, wide);
  const lower = onLimb(k, a, DHOTILEG, wide);
  const across = (p: (t: number, s: number) => P, s: number) => { const [x] = p(0.5, 1); const [x0] = p(0.5, 0); return x > x0 ? s : -s; };
  const [u, l] = [(t: number, s: number) => upper(t, across(upper, s)), (t: number, s: number) => lower(t, across(lower, s))];
  const border = colors.border ?? (outfit.pattern === "shawl" ? colors.trim : GOLD);
  const end = 0.76;
  return (
    <g>
      <Joined pieces={[{ a: h, b: k, muscle: THIGH }, { a: k, b: a, muscle: SHIN }]} size={size} color={colors.skin} paint={paint} soft={!trousers} />
      <Foot {...{ ankle, side, forward, pitch, design, paint }} />
      {trousers || outfit.bottom === "cropped" ? (
        <Joined pieces={[{ a: h, b: k, muscle: TROUSER }, { a: k, b: a, muscle: TROUSERLEG, to: trousers ? 0.96 : 0.35, flatEnd: true, bow: 0.03 }]} open={0.02} size={wide * 0.94} color={cloth} paint={paint} shine={0.08}>
          <Folds color={cloth} width={9} lines={[
            [onLimb(h, k, TROUSER, wide)(0.1, inner * 0.7), onLimb(h, k, TROUSER, wide)(0.24, inner * 0.1), onLimb(h, k, TROUSER, wide)(0.3, -inner * 0.5)],
            [onLimb(k, a, TROUSERLEG, wide)(0.02, inner * 0.8), onLimb(k, a, TROUSERLEG, wide)(0.08, 0), onLimb(k, a, TROUSERLEG, wide)(0.04, -inner * 0.7)],
            [onLimb(k, a, TROUSERLEG, wide)(trousers ? 0.86 : 0.2, inner * 0.8), onLimb(k, a, TROUSERLEG, wide)(trousers ? 0.9 : 0.26, 0), onLimb(k, a, TROUSERLEG, wide)(trousers ? 0.84 : 0.2, -inner * 0.6)],
          ]} />
        </Joined>
      ) : null}
      {dhoti ? (
        <Joined pieces={[{ a: h, b: k, muscle: DHOTI }, { a: k, b: a, muscle: DHOTILEG, to: end, flatEnd: true, bow: 0.14 }]} open={0.02} size={wide} color={far ? shadow(cloth, 0.14) : cloth} paint={paint} soft={false}>
          {/* Cloth hangs in bows from the outside of the leg to the knot in front. */}
          <Folds color={cloth} width={17} lines={[...(far ? [[u(0.34, inner * 0.72), u(0.7, side * 0.05), u(0.78, side * 0.94)], [u(0.62, inner * 0.82), l(0.06, side * 0.02), l(0.06, side * 0.94)]] : []),
            [l(0.12, inner * 0.9), l(0.36, 0), l(0.3, side * 0.95)], [l(0.34, inner * 0.92), l(0.58, inner * 0.05), l(0.52, side * 0.9)],
          ]} />
          <path d={shape([0, 0.25, 0.5, 0.74].map((t) => l(t, 1)), [0, 0.25, 0.5, 0.74].map((t) => l(t, 1 - (0.38 - 0.3 * Math.abs(t - 0.4)) * Math.min(1, t / 0.25))).toReversed())} fill={shadow(cloth, 0.6)} opacity={across(lower, 1) > 0 ? 0.26 : 0} />
          <Border line={[l(end - 0.05, side), l(end - 0.012, side * 0.55), l(end + 0.012, 0), l(end - 0.012, inner * 0.55), l(end - 0.05, inner)]} color={border} width={13} />
        </Joined>
      ) : null}
    </g>
  );
};

/** What joins both legs at the top: the seat of trousers, or the waist of a dhoti with its folded front. */
export const Seat = ({ legs, design, paint, half, front, shift, lean, moving, edge, at }: { /** Where a place of the trunk is, seen from the hips. */ at: (x: number, y: number) => { x: number; y: number }; /** Where the side of the trunk is, so far above the hips. */ edge: (way: -1 | 1, up: number) => number; /** How much a `move` leads the body. */ moving: number; /** How far the body leans, in degrees: the waist goes with it. */ lean: number; /** How far the waist is from the middle of the hips. */ shift: number; legs: readonly LegLine[]; design: CharacterDesign; paint: Paint; half: number; front: number }) => {
  const [a, b] = legs.toSorted((one, two) => one.hip.x - two.hip.x);
  const { colors, outfit, proportions } = design;
  if (!a || !b || outfit.bottom === "gown" || outfit.bottom === "skirt") return null;
  const dhoti = outfit.bottom === "dhoti";
  const tilt = Math.sin((lean * Math.PI) / 180);
  const above = dhoti ? 24 : -8;
  const [cx, top] = [(a.hip.x + b.hip.x) / 2 + shift + tilt * above, (a.hip.y + b.hip.y) / 2 - above];
  const [left, right]: [P, P] = [[cx - half, top - half * tilt], [cx + half, top + half * tilt]];
  const wide = 0.45 * proportions.bodyWidth + 0.55 * proportions.limbs;
  const cloth = colors.bottom;
  const mid = (a.knee.x + b.knee.x) / 2;
  // Standing, the cloth hangs down to the knees between the legs. In a step it is pulled up.
  const knees = Math.min(a.knee.y, b.knee.y);
  const apart = within((Math.abs(b.knee.x - a.knee.x) - (b.hip.x - a.hip.x) - 8) / 50);
  // Sitting, the legs go forwards from here and not down.
  const sits = within((Math.abs(b.knee.x - b.hip.x) / Math.max(1, b.knee.y - b.hip.y) - 0.8) / 0.5);
  const crotch = dhoti ? mix(knees + 46 * (1 - sits), mix(top, knees, 0.6), apart) : top + 84;
  const outer = (leg: LegLine, way: number, y: number) => mix(leg.hip.x, leg.knee.x, (1 - sits) * within((y - leg.hip.y) / Math.max(1, leg.knee.y - leg.hip.y))) + way * (thickness(dhoti ? DHOTI : TROUSER, within((y - leg.hip.y) / Math.max(1, leg.knee.y - leg.hip.y)))[0] * (dhoti ? wide : wide * 0.94) + paint.outline.strokeWidth / 2);
  const side = top + (dhoti ? 82 : 46);
  const [innerA, innerB] = [Math.min(cx - 6, mix(a.hip.x, a.knee.x, 0.7)), Math.max(cx + 6, mix(b.hip.x, b.knee.x, 0.7))];
  const d = shape([left, [cx, top + 6], right], [right, [mix(cx + half, outer(b, 1, side), 0.6), top + 36], [outer(b, 1, side), side]], [[outer(b, 1, side), side], [innerB + 12, dhoti ? mix(top, crotch, 0.6) : top + 60], [mid + 7, crotch]], [[mid + 7, crotch], [mid - 7, crotch]], [[mid - 7, crotch], [innerA - 12, dhoti ? mix(top, crotch, 0.6) : top + 56], [outer(a, -1, side), side]], [[outer(a, -1, side), side], [mix(cx - half, outer(a, -1, side), 0.6), top + 36], left]);
  const ahead = (a.knee.x + b.knee.x - a.hip.x - b.hip.x) / 2;
  const way = Math.sign(ahead);
  // From the side, what somebody sits on.
  const onSeat: P[] | null = sits > 0.5 && Math.abs(ahead) > 26
    ? [[cx - way * half, top], [cx - way * (half + 9), top + 26], [cx - way * (half + 5), top + 52], [cx - way * (half - 18), top + 68], [cx, top + 70], [cx + way * half, top + 62], [cx + way * half, top]] : null;
  // Hips that fold far, in a kick or a squat, have no room for cloth that hangs: it goes tight from the waist to the thighs.
  const folds = Math.max(...[a, b].map((leg) => Math.abs(Math.atan2(leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y))));
  const tight = moving > 0.05 && (folds > 0.55 || Math.abs(lean) > 16);
  const [mx, my] = [(a.hip.x + b.hip.x) / 2, (a.hip.y + b.hip.y) / 2];
  /** Goes with the trunk. */
  const onTrunk = (px: number, py: number): P => { const [to, from] = [at(px + shift, py), at(0, 0)]; return [mx + to.x - from.x, my + to.y - from.y]; };
  /** Bent over, 0 to 1: the waist lies close to the back, and the cloth goes round the seat. */
  const bent = within((Math.abs(lean) - 24) / 30);
  // A trunk that comes towards the camera looks short, but its cloth still covers the top of both thighs.
  const short = Math.max(0.1, Math.hypot(at(0, 1).x - at(0, 0).x, at(0, 1).y - at(0, 0).y));
  const cover = above / short + ((1 - Math.min(1, short)) * 26) / short;
  const waist = (way: -1 | 1): P => onTrunk(mix(way * half, edge(way, above - 8) - shift + way * 3, bent), -cover);
  const round = (way: -1 | 1, from: P, to: P): P[] => {
    const straight = (t: number): P => [mix(from[0], to[0], t) + way * 28 * t * (1 - t), mix(from[1], to[1], t)];
    if (bent === 0 || way !== -Math.sign(lean)) return [straight(0.5)];
    const out = edge(way, 4) - shift + way * 5;
    return [onTrunk(out, -2), onTrunk(out * 0.86, 30)].map((p, i): P => { const s = straight((i + 1) / 3); return [mix(s[0], p[0], bent), mix(s[1], p[1], bent)]; });
  };
  const thigh = 43 * wide * (dhoti ? 1 : 0.94);
  /** From the waist down one side to where the outline of the thigh goes on. */
  const flank = (way: -1 | 1): P[] => { const leg = way < 0 ? a : b; const [top, end]: [P, P] = [waist(way), [leg.hip.x + way * thigh * 0.98, leg.hip.y + thigh * 0.5]]; return [top, ...round(way, top, end), end, ...seat(leg, way)]; };
  /** Behind a thigh that goes forwards the seat is round, as far as the lower side of that thigh. */
  const seat = (leg: LegLine, way: -1 | 1): P[] => {
    const from = 1.05;
    const to = way * Math.atan2(leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y) + Math.PI / 2;
    return to >= from - 0.1 ? [] : [0.34, 0.67, 1].map((t): P => { const turn = mix(from, to, t); return [leg.hip.x + way * Math.sin(turn) * thigh, leg.hip.y + Math.cos(turn) * thigh]; });
  };
  const pelvis = shape(flank(-1), [flank(-1).at(-1) ?? [mx, my], [mx, my + thigh * 0.6], flank(1).at(-1) ?? [mx, my]], flank(1).toReversed());
  /** A side over which a thigh is raised has no outline there: the thigh is in front of it. */
  const free = ([-1, 1] as const).filter((way) => { const leg = way < 0 ? a : b; return way * Math.atan2(leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y) < 0.9; });
  const x = tight ? onTrunk(front * half * 0.92, 0)[0] : cx + front * half * 0.92;
  const long = 154 * wide;
  const slim = Math.max(0.42, Math.sqrt(1 - front * front));
  const border = colors.border ?? (outfit.pattern === "shawl" ? colors.trim : GOLD);
  const sway = (mid - cx) * 0.5;
  const strip = shape([[x - 17, top + 2], [x - 18 + sway * 0.4, top + long * 0.5], [x - 19 + sway, top + long]], [[x - 19 + sway, top + long], [x + 19 + sway, top + long - 9]], [[x + 19 + sway, top + long - 9], [x + 18 + sway * 0.4, top + long * 0.5], [x + 17, top + 2]]);
  return (
    <g>
      {tight ? <><path d={pelvis} fill={cloth} />{free.map((way) => <path key={way} d={curve(flank(way))} fill="none" {...paint.outline} />)}</> : onSeat ? <><path d={curve(onSeat, true)} fill={cloth} /><path d={curve(onSeat.slice(0, 5))} fill="none" {...paint.outline} /></> : <><path d={d} fill={cloth} />
      <path d={`${curve([left, [mix(cx - half, outer(a, -1, side), 0.6), top + 36], [outer(a, -1, side), side]])} ${curve([right, [mix(cx + half, outer(b, 1, side), 0.6), top + 36], [outer(b, 1, side), side]])}`} fill="none" {...paint.outline} /></>}
      {/* The waist closes the cloth, or its sides stand out beside a slim body. */}
      {dhoti ? <path d={curve(tight ? [waist(-1), onTrunk(0, -cover + 6), waist(1)] : [left, [cx, top + 6], right])} fill="none" {...paint.outline} strokeWidth={paint.line * 0.9} /> : null}
      {tight || sits > 0.5 || b.knee.x - a.knee.x < 44 || Math.abs(front) > 0.7 ? null : <path d={curve([[mid - 7, crotch], [mid, crotch - 3], [mid + 7, crotch]])} fill="none" {...paint.outline} />}
      {dhoti ? (
        <g>
          <Folds color={cloth} width={13} lines={tight || Math.abs(front) > 0.8 ? [] : [[[cx - half * 0.96, top + 26], [cx - half * 0.5, top + 32], [x - 16, top + 14]], [[cx - half * 0.94, top + 56], [cx - half * 0.45, top + 56], [x - 16, top + 28]], [[cx + half * 0.96, top + 26], [cx + half * 0.5, top + 32], [x + 16, top + 14]]]} />
          <Folds color={cloth} width={19} lines={tight ? [] : [-1, 1].filter((way) => Math.abs(front) < 0.8 || way !== Math.sign(front)).flatMap((way) => [0.36, 0.56, 0.76, 0.94].map((t, i): P[] => { const y = mix(top, crotch, t); const leg = way < 0 ? a : b; const far = mix(leg.hip.x, leg.knee.x, within((y - leg.hip.y) / Math.max(1, leg.knee.y - leg.hip.y))) + way * 42 * wide; const from = i > 2 ? mid + way * 20 : x + way * 15 * slim; return [[from, y - 26 + i * 5], [mix(from, far, 0.5), y + 4], [far, y - 12]]; }))} />
          <g transform={`translate(${x} 0) scale(${slim} 1) translate(${-x} 0)`}>
          {/* The end of the pleats, folded like a fan. */}
          <path d={shape([[x - 16 + sway, top + long - 8], [x + 14 + sway, top + long + 10], [x - 10 + sway, top + long + 26], [x + 8 + sway, top + long + 44]], [[x + 8 + sway, top + long + 44], [x + 20 + sway, top + long + 20], [x + 17 + sway, top + long - 12]])} fill={shadow(cloth, 0.22)} {...paint.outline} strokeWidth={paint.line * 0.8} />
          <path d={strip} fill={light(cloth, 0.1)} />
          <Border line={[[x + 8, top + 8], [x + 9 + sway * 0.4, top + long * 0.5], [x + 9 + sway, top + long - 8]]} color={border} width={6} />
          <Border line={[[x - 18 + sway, top + long - 9], [x + 18 + sway, top + long - 18]]} color={border} width={11} />
          <path d={strip} fill="none" {...paint.outline} strokeWidth={paint.line * 0.9} />
          </g>
        </g>
      ) : <path d={brush([[x, top + 8], [x + 2, top + 40], [cx + 1, crotch - 2]], 3.4, { blunt: 0.6 })} fill={shadow(cloth, 0.9)} />}
    </g>
  );
};
