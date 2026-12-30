import type { ReactNode } from "react";
import { brightness, tint } from "../../core/color";
import { yawOf } from "../anchors";
import type { CharacterDesign } from "../design";
import type { Paint } from "../paint";
import type { Pose } from "../pose";
import { GOLD, light, shadow } from "./colors";
import { coversEars, Hair } from "./hair";
import { brush, curve, mix, shape, within, type P } from "./ink";
import { mouthOf, viewOf, type View } from "./views";

/** Outline of the head, clockwise from the crown. Turned to the right, points 5 to 17 become the profile. */
const SKULL = {
  front: [[0, -138], [50, -127], [84, -95], [96, -50], [96, -26], [94, -6], [93, 10], [92, 24], [90, 34], [88, 44], [85, 54], [81, 64], [76, 74], [70, 85], [58, 102], [38, 122], [0, 132], [-38, 122], [-62, 98], [-81, 64], [-91, 30], [-94, -5], [-96, -50], [-84, -95], [-50, -127]],
  turned: [[0, -138], [54, -128], [90, -97], [104, -54], [104, -30], [98, -8], [99, 8], [102, 22], [102, 34], [100, 46], [97, 57], [94, 67], [91, 78], [87, 90], [77, 108], [62, 126], [38, 132], [2, 122], [-42, 98], [-68, 72], [-82, 42], [-98, 8], [-106, -42], [-92, -96], [-54, -127]],
  side: [[-6, -138], [42, -128], [76, -95], [91, -58], [98, -35], [92, -12], [105, 16], [121, 45], [115, 57], [99, 62], [103, 72], [96, 79], [100, 88], [90, 97], [93, 112], [83, 127], [60, 131], [30, 121], [-2, 106], [-26, 80], [-44, 54], [-74, 36], [-93, -10], [-94, -62], [-60, -118]],
} satisfies Record<string, readonly P[]>;
/** How much shorter than a long nose the others are, from the side. */
const SNUB = { long: 0, broad: 4, round: 6, button: 13 } as const;
/** How far each point goes down with the jaw. */
const JAW = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.5, 0.8, 1, 1, 1, 1, 0.7, 0.25, 0, 0, 0, 0, 0];

export const skullOf = (view: View, open = 0, nose: CharacterDesign["face"]["nose"] = "long"): P[] =>
  view.points(SKULL.front, SKULL.turned, SKULL.side).map(([x, y], i) => [x - view.aside * SNUB[nose] * (i === 11 ? 0.8 : i === 10 || i === 12 ? 0.35 : 0), y + open * 0.42 * (JAW[i] ?? 0)]);

interface EyeProps { x: number; y: number; half: number; size: number; lid: number; cheek: number; look: P; iris: string; paint: Paint; skin: string; lashes: boolean; id: string; way: number; old: boolean }
const Eye = ({ x, y, half, size, lid, cheek, look, iris, paint, skin, lashes, id, way, old }: EyeProps) => {
  const [top, bottom] = [21 * size * lid, 13 * size * (1 - cheek * 0.42)];
  const lidInk = lashes ? 6.6 : 5.6;
  const crease = shadow(skin, 0.5);
  if (lid < 0.24) {
    const bow = cheek > 0.35 ? -13 : 9;
    return (
      <g transform={`translate(${x} ${y})`}>
        <path d={brush([[-half - 2, 4], [0, 4 + bow], [half + 2, 4]], lidInk + 0.6)} fill={paint.ink} />
        <path d={brush([[-half + 2, -9], [0, -14 + bow * 0.3], [half - 2, -9]], 2.4)} fill={crease} opacity={0.6} />
      </g>
    );
  }
  // The inner corner sits a little lower than the outer one.
  const [inner, outer] = way < 0 ? [-half, half] : [half, -half];
  const d = `M ${inner} 4 C ${inner * 0.62} ${-top} ${outer * 0.5} ${-top - 2} ${outer} -1 C ${outer * 0.6} ${bottom} ${inner * 0.5} ${bottom + 2} ${inner} 4 Z`;
  const upper: P[] = [[inner, 4], [inner * 0.55, -top * 0.62 + 1], [outer * 0.05, -top * 0.77], [outer * 0.62, -top * 0.6 - 1], [outer * (lashes ? 1.22 : 1.06), lashes ? -5 : -1]];
  const r = 13.2 * size * (lid > 1.15 ? 0.86 : 1);
  const ball: P = [look[0] * half * 0.42, -1 - (top - bottom) * 0.12 + look[1] * 6];
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={id}><path d={d} /></clipPath>
      <path d={d} fill="#FCF7EE" />
      <g clipPath={`url(#${id})`}>
        <circle cx={ball[0]} cy={ball[1]} r={r} fill={iris} stroke={tint(iris, paint.ink, 0.65)} strokeWidth={2.2} />
        <path d={`M ${ball[0] - r * 0.72} ${ball[1] + r * 0.35} A ${r * 0.8} ${r * 0.8} 0 0 0 ${ball[0] + r * 0.72} ${ball[1] + r * 0.35} Z`} fill={light(iris, 0.35)} opacity={0.55} />
        <circle cx={ball[0]} cy={ball[1]} r={r * 0.52} fill="#160C0A" />
        <circle cx={ball[0] + r * 0.36} cy={ball[1] - r * 0.4} r={r * 0.24} fill="#FFFFFF" />
        {/* The lid throws a shadow on the eye. */}
        <path d={curve(upper)} fill="none" stroke="#6E4A3A" strokeOpacity={0.35} strokeWidth={8} />
      </g>
      <path d={brush(upper, lidInk, { peak: 0.62, blunt: 0.35 })} fill={paint.ink} />
      <path d={brush([[inner * 0.7, bottom * 0.62], [0, bottom * 0.84], [outer * 0.92, bottom * 0.34]], 2)} fill={paint.ink} opacity={0.75} />
      {lid < 1.2 ? <path d={brush([[inner * 0.86, -top * 0.5 - 5], [outer * 0.1, -top * 0.77 - 7.5], [outer * 1.02, -8 - top * 0.12]], 2.4)} fill={crease} opacity={0.7} /> : null}
      <path d={brush([[inner * 0.5, bottom + 7], [outer * 0.2, bottom + 9.5], [outer * 0.95, bottom + 3]], old ? 3.4 : 2.2)} fill={crease} opacity={old ? 0.6 : 0.08 + cheek * 0.4} />
      {old ? <path d={`${brush([[outer * 1.15, 2], [outer * 1.45, -3]], 2)} ${brush([[outer * 1.13, 7], [outer * 1.42, 9]], 2)}`} fill={crease} opacity={0.55} /> : null}
    </g>
  );
};

const Mouth = ({ pose, view, paint, id, skin, lips, way }: { pose: Pose; view: View; paint: Paint; id: string; skin: string; lips: string | null; way: number }) => {
  const { smile, mouthOpen: open } = pose;
  const [cx, cy] = mouthOf(view);
  const w = pose.mouthWidth * 0.94;
  const squeeze = view.number(1, 0.86, 0.46);
  const shift = pose.mouthShift * way * 0.6;
  const corner = -smile * 9 - 1.5;
  // From the side one corner lies on the edge of the face, and hardly lifts.
  const at = (x: number, y: number): P => [cx + (x + shift) * squeeze, cy + y];
  const farCorner = corner * view.number(1, 0.9, 0.2);
  const arch = open < 3 ? 0 : -open * 0.13;
  const upper: P[] = [at(-w, corner), at(-w * 0.5, smile * 3.4 + arch), at(-w * 0.2, smile * 4.6 + arch), at(0, smile * 4.6 + 0.4 + arch), at(w * 0.2, smile * 4.6 + arch), at(w * 0.5, smile * 3.4 + arch), at(w, farCorner)];
  const crease = shadow(skin, 0.5);
  const dimple = smile > 0.35 ? (
    <g fill={crease} opacity={within((smile - 0.3) * 1.2) * 0.75}>
      <path d={brush([at(-w - 3, corner - 6), at(-w - 7, corner), at(-w - 3, corner + 6)], 2.6)} />
      {view.aside < 0.4 ? <path d={brush([at(w + 3, corner - 6), at(w + 7, corner), at(w + 3, corner + 6)], 2.6)} /> : null}
    </g>
  ) : null;
  if (open < 3) {
    const lower = smile * 5 + 13;
    return (
      <g>
        {lips ? <path d={shape([at(-w * 0.86, corner * 0.9), at(-w * 0.3, -6 + smile * 2), at(0, -4 + smile * 2), at(w * 0.3, -6 + smile * 2), at(w * 0.86, farCorner * 0.9)], [at(w * 0.4, 9 + smile * 4), at(0, 12 + smile * 4), at(-w * 0.4, 9 + smile * 4)])} fill={lips} /> : null}
        {lips ? <path d={brush([at(-w * 0.2, 7 + smile * 4), at(w * 0.16, 7 + smile * 4)], 3)} fill="#FFFFFF" opacity={0.28} /> : null}
        <path d={brush(upper, 4.4, { blunt: 0.4 })} fill={paint.ink} />
        <path d={brush([at(-w * 0.32, lower), at(0, lower + 3), at(w * 0.32, lower)], 3)} fill={crease} opacity={0.75} />
        {dimple}
      </g>
    );
  }
  const drop = smile * 3 + open * 1.32;
  const round = 1 + (1 - Math.max(0, smile)) * 0.1;
  const lower: P[] = [at(w, farCorner), at(w * 0.9 * round, mix(corner, drop, 0.42)), at(w * 0.54, drop * 0.88), at(0, drop), at(-w * 0.54, drop * 0.88), at(-w * 0.9 * round, mix(corner, drop, 0.42)), at(-w, corner)];
  const d = shape(upper, lower);
  const teeth = Math.max(pose.teeth, smile > 0.55 ? 1 : 0.35) * Math.min(13, open * 0.62);
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      {lips ? <path d={d} fill="none" stroke={lips} strokeWidth={9} strokeLinejoin="round" /> : null}
      <path d={d} fill="#4E1418" />
      <g clipPath={`url(#${id})`}>
        <ellipse cx={cx + shift * squeeze} cy={cy + drop + 4 - pose.tongue * 8} rx={w * 0.66 * squeeze} ry={open * 0.52} fill="#C9615B" />
        <path d={shape(upper, [at(w, teeth + corner * 0.5), at(0, teeth + smile * 4), at(-w, teeth + corner * 0.5)])} fill="#FFFBF2" />
      </g>
      <path d={d} fill="none" stroke={paint.ink} strokeWidth={paint.line * 0.72} strokeLinejoin="round" />
      <path d={brush([at(-w * 0.3, drop + 8), at(0, drop + 10), at(w * 0.3, drop + 8)], 3)} fill={crease} opacity={0.7} />
      {dimple}
    </g>
  );
};

const NOSE = { long: [1, 1], broad: [1.22, 1.05], round: [1.12, 1.08], button: [0.76, 0.82] } as const;
const Nose = ({ kind, view, paint, skin }: { kind: CharacterDesign["face"]["nose"]; view: View; paint: Paint; skin: string }) => {
  const [wide, strong] = NOSE[kind];
  const line = shadow(skin, 0.62);
  // Made wider or smaller around its own middle.
  const middle = view.number(0, 53, 101);
  const at = (front: P[], turned: P[], side: P[]) => view.points(front, turned, side).map(([x, y]): P => [middle + (x - middle) * mix(wide, 1, view.aside) - view.aside * SNUB[kind] * 0.8 * within((x - 88) / 28), y]);
  const side = at([[14, -8], [13, 22], [20, 42], [22, 52], [0, 54], [6, 20]], [[60, -10], [66, 14], [75, 36], [74, 52], [54, 54], [56, 16]], [[92, -10], [104, 16], [120, 45], [113, 57], [98, 58], [92, 16]]);
  return (
    <g>
      <path d={curve(side, true)} fill={line} opacity={0.2} />
      <path d={curve(at([[-6, -4], [-7, 20], [-9, 40], [0, 46], [6, 38], [3, 16]], [[48, -6], [54, 18], [58, 36], [66, 40], [69, 32], [60, 10]], [[88, -8], [98, 18], [110, 42], [117, 44], [104, 18], [94, 0]]), true)} fill={light(skin, 0.7)} opacity={0.4} />
      <path d={brush(at([[11, -6], [10, 10], [13, 26]], [[57, -16], [62, 8], [76, 32]], [[93, -12], [105, 16], [119, 42]]), 3 * strong)} fill={paint.ink} opacity={view.number(0.12, 0.75, 0)} />
      <path d={brush(at([[-13, 50], [-6, 56], [0, 57.5], [6, 56], [13, 50]], [[42, 53], [50, 57], [59, 57], [70, 51], [77, 38]], [[92, 57], [97, 61], [102, 61], [112, 57], [120, 47]]), 4.2 * strong)} fill={paint.ink} />
      <path d={brush(at([[-15, 36], [-22, 46], [-15, 54]], [[39, 38], [32, 47], [40, 55]], [[93, 38], [86, 48], [92, 58]]), 3.8 * strong)} fill={paint.ink} opacity={0.9} />
      <path d={brush(at([[15, 36], [22, 46], [15, 54]], [[76, 40], [78, 46], [74, 52]], [[118, 46], [119, 48], [116, 52]]), 3.8 * strong)} fill={paint.ink} opacity={view.number(0.9, 0.3, 0)} />
    </g>
  );
};

export const Ear = ({ x, squeeze, size, design, paint }: { x: number; squeeze: number; size: number; design: CharacterDesign; paint: Paint }) => {
  const { skin } = design.colors;
  const crease = shadow(skin, 0.55);
  const { earrings } = design.face;
  return (
    <g transform={`translate(${x} 26) scale(${squeeze * size} ${size})`}>
      <path d="M 16 -22 C 8 -40 -14 -40 -19 -20 C -23 -2 -14 10 -11 24 C -9 38 4 42 11 30 C 14 24 14 14 16 8 Z" fill={skin} />
      <path d="M 16 -22 C 8 -40 -14 -40 -19 -20 C -23 -2 -14 10 -11 24 C -9 38 4 42 11 30" fill="none" {...paint.outline} />
      <path d="M 10 -18 C 2 -28 -10 -24 -11 -12 C -12 0 -3 4 -5 16 C 2 14 8 6 9 -4 Z" fill={crease} opacity={0.42} />
      <path d={brush([[10, -20], [-2, -26], [-11, -14], [-7, 2], [-5, 15]], 3)} fill={crease} />
      {earrings === "hoops" ? (
        <g transform={`translate(-1 ${43})`} fill="none">
          <ellipse rx={9} ry={11} stroke={paint.ink} strokeWidth={9.5} />
          <ellipse rx={9} ry={11} stroke={GOLD} strokeWidth={5.6} />
          <path d="M -8 -5 A 9 11 0 0 1 -1 -11" stroke="#FFF0B8" strokeWidth={2.4} strokeLinecap="round" />
        </g>
      ) : earrings === "bells" ? (
        <g transform="translate(-1 36)" stroke={paint.ink} strokeWidth={2.6} strokeLinejoin="round">
          <circle r={5} fill={GOLD} /><path d="M -13 24 C -12 8 -6 5 0 5 C 6 5 12 8 13 24 Z" fill={GOLD} /><path d="M -9 24 v 5 M -3 24 v 7 M 3 24 v 7 M 9 24 v 5" stroke="#B87918" strokeWidth={3.4} strokeLinecap="round" />
          <path d="M -8 18 C -7 11 -5 9 -2 9" fill="none" stroke="#FFF0B8" />
        </g>
      ) : null}
    </g>
  );
};

const Mark = ({ kind, view, y }: { kind: NonNullable<CharacterDesign["face"]["mark"]>; view: View; y: number }) => {
  if (kind === "none") return null;
  const at = (x: number, up: number): P => [view.number(x, 42 + x * 0.86 - (x * x) / 260, 80 + x * 0.34 - (x * x) / 700), up + y];
  const [middle, cy] = at(0, kind === "bindi" ? -47 : kind === "namam" ? -52 : -64);
  const cx = middle + (kind === "bindi" ? view.aside * 14 : 0);
  const lines = kind === "ash" ? [-80, -68, -56].map((up, i) => brush([at(-40 + i, up + 3), at(0, up - 1), at(40 - i, up + 3)], 6.4, { blunt: 0.4 }))
    : kind === "namam" ? [brush([at(-13, -104), at(-10, -80), at(0, -62), at(10, -80), at(13, -104)], 7, { blunt: 0.7 })] : [];
  return (
    <g>
      {lines.map((d) => <path key={d} d={d} fill="#FFF7E6" opacity={0.9} />)}
      <ellipse cx={cx} cy={cy} rx={view.number(6.4, 5.6, 3.4)} ry={6.4} fill="#B3261E" />
    </g>
  );
};

const FacialHair = ({ design, view, paint, pose, skull }: { design: CharacterDesign; view: View; paint: Paint; pose: Pose; skull: readonly P[] }) => {
  const { facialHair } = design.face;
  if (facialHair === "none") return null;
  const { hair } = design.colors;
  const [cx, cy] = mouthOf(view);
  const lift = pose.smile * 5;
  const squeeze = view.number(1, 0.86, 0.5);
  const at = (x: number, y: number): P => [cx + x * squeeze + view.number(0, 2, 4), cy - 13 + y];
  const curled = facialHair === "moustache";
  const wing = (way: number): P[] => curled
    ? [at(0, -6), at(way * 14, -11), at(way * 34, -5), at(way * 50, 1 - lift), at(way * 62, -7 - lift), at(way * 67, -17 - lift), at(way * 65, -3 - lift), at(way * 52, 11 - lift), at(way * 30, 12), at(way * 8, 5), at(0, 3)]
    : [at(0, -4), at(way * 14, -8), at(way * 32, -2), at(way * 46, 12 - lift), at(way * 48, 22 - lift), at(way * 38, 12 - lift), at(way * 24, 6), at(way * 8, 4), at(0, 2)];
  const strands = (way: number) => [0, 1, 2].map((i) => brush([at(way * (8 + i * 5), -4 + i * 3), at(way * (26 + i * 4), -1 + i * 3), at(way * 46, 4 + i * 2 - lift)], 1.8));
  const long = facialHair === "beard" ? 20 : 5;
  const jawFrom = facialHair === "goatee" ? 14 : 12;
  const jawTo = facialHair === "goatee" ? 18 : 21;
  // Along the edge of the face, and back over the cheeks around the mouth.
  const edge = skull.slice(jawFrom, jawTo).map(([x, y], i, all): P => { const t = Math.sin((i / (all.length - 1)) * Math.PI); return [x - (i === 0 ? 0 : (view.number(0, 1, 2) * t)), y + long * t]; });
  const drop = 12 + pose.mouthOpen * 1.3;
  const inside: P[] = facialHair === "goatee"
    ? view.points([[-30, 100], [0, 92], [28, 100]], [[4, 100], [34, 92], [66, 100]], [[44, 104], [66, 94], [88, 98]])
    : view.points([[-88, 40], [-66, 58], [-52, 66], [-40, 74 + drop], [0, 80 + drop], [40, 74 + drop], [52, 66], [74, 62]], [[-78, 44], [-46, 60], [-22, 68], [-2, 76 + drop], [34, 80 + drop], [68, 74 + drop], [80, 68], [90, 68]], [[-38, 40], [8, 58], [38, 66], [52, 76 + drop], [66, 80 + drop], [84, 80 + drop], [90, 84], [96, 82]]);
  return (
    <g>
      {facialHair === "moustache" ? null : (
        <>
          <path d={shape(edge, inside)} fill={hair} {...paint.outline} strokeWidth={paint.line * 0.7} />
          {[0.25, 0.4, 0.55, 0.7].map((t) => { const p = edge[Math.round(t * (edge.length - 1))] ?? [0, 0]; return <path key={t} d={brush([[p[0], p[1] - 24], [p[0] * 0.98 + 2, p[1] - 5]], 2)} fill={light(hair, 0.4)} opacity={0.4} />; })}
        </>
      )}
      {[-1, 1].map((way) => way > 0 && view.aside > 0.75 ? null : (
        <g key={way}>
          <path d={curve(wing(way), true)} fill={hair} stroke={tint(hair, paint.ink, 0.6)} strokeWidth={2} strokeLinejoin="round" />
          {strands(way).map((d) => <path key={d} d={d} fill={light(hair, 0.4)} opacity={0.35} />)}
        </g>
      ))}
    </g>
  );
};

const Glasses = ({ design, eyes, y, paint, view }: { design: CharacterDesign; eyes: { x: number; half: number }[]; y: number; paint: Paint; view: View }) => {
  const { glasses, lenses } = design.face;
  if (glasses === "none") return null;
  const dark = lenses === "dark";
  return (
    <g fill={dark ? "#1F1B2C" : "#FFFFFF"} fillOpacity={dark ? 0.94 : 0.14} stroke={paint.ink} strokeWidth={paint.line * 0.95} strokeLinejoin="round">
      <path d={`M ${(eyes[0]?.x ?? 0) - (eyes[0]?.half ?? 0) - 7} ${y - 3} L ${view.number(-94, -84, -34)} ${y + 6}`} fill="none" />
      {eyes.map(({ x, half }) => {
        const r = half + 8;
        return glasses === "square" ? <rect key={x} x={x - r} y={y - 22} width={r * 2} height={44} rx={9} />
          : glasses === "aviator" ? <path key={x} d={`M ${x - r} ${y - 18} Q ${x} ${y - 25} ${x + r} ${y - 18} C ${x + r + 2} ${y + 14} ${x + r * 0.4} ${y + 28} ${x} ${y + 26} C ${x - r * 0.6} ${y + 26} ${x - r - 2} ${y + 10} ${x - r} ${y - 18} Z`} />
          : <ellipse key={x} cx={x} cy={y} rx={r} ry={27} />;
      })}
      {eyes.length === 2 ? <path d={`M ${(eyes[0]?.x ?? 0) + (eyes[0]?.half ?? 0) + 8} ${y - 4} Q ${((eyes[0]?.x ?? 0) + (eyes[1]?.x ?? 0)) / 2} ${y - 11} ${(eyes[1]?.x ?? 0) - (eyes[1]?.half ?? 0) - 8} ${y - 4}`} fill="none" /> : null}
    </g>
  );
};

export interface NaturalHeadProps { pose: Pose; design: CharacterDesign; paint: Paint; id: string; hair: number }

const faceOf = ({ pose, design }: Pick<NaturalHeadProps, "pose" | "design">) => {
  const yaw = yawOf(pose);
  const way = yaw < 0 ? -1 : 1;
  const view = viewOf(yaw);
  return { yaw, way, view, skull: skullOf(view, pose.mouthOpen, design.face.nose), wide: design.proportions.headWidth, tall: design.proportions.headHeight };
};
const turnedTo = (way: number, wide: number, tall: number) => `scale(${way * wide} ${tall})`;

/** What hangs behind the neck and the body: a braid, a knot, long hair. */
export const NaturalHeadBack = ({ pose, design, paint, id, hair }: NaturalHeadProps): ReactNode => {
  const { way, view, skull, wide, tall } = faceOf({ pose, design });
  return <g transform={turnedTo(way, wide, tall)}><Hair part="back" {...{ design, view, skull, paint, id }} sway={hair * way} /></g>;
};

/** The head around its middle, with its crown at -138 and its chin at 132, as wide as a real one. It is drawn turned to the right, and mirrored for the left. */
export const NaturalHead = ({ pose, design, paint, id, hair }: NaturalHeadProps) => {
  const { way, view, skull, wide, tall } = faceOf({ pose, design });
  const { colors, face } = design;
  const old = face.wrinkles === true;
  const nod = pose.nod * 12 * view.number(1, 0.9, 0.35);
  const crease = shadow(colors.skin, 0.5);
  const d = curve(skull, true);
  // Mirrored, what was on the left of the character is on the right of the drawing.
  const near = way > 0 ? { lid: pose.lidL, brow: pose.browL } : { lid: pose.lidR, brow: pose.browR };
  const far = way > 0 ? { lid: pose.lidR, brow: pose.browR } : { lid: pose.lidL, brow: pose.browL };
  const apart = face.spacing;
  const eyes = [
    { key: "near", x: view.number(-43 * apart, -4, 62), half: view.number(21.5, 22.5, 16) * face.eyes, side: -1, ...near },
    { key: "far", x: view.number(43 * apart, 79, 100), half: view.number(21.5, 16, 3) * face.eyes, side: 1, ...far },
  ].filter(({ half }) => half > 8);
  const eyeY = 3 + nod;
  const brows = [
    { key: "near", d: view.points([[-18, -34], [-44, -45], [-78, -31]], [[33, -35], [3, -47], [-37, -32]], [[93, -36], [68, -47], [32, -33]]), ...near, size: 1 },
    { key: "far", d: view.points([[18, -34], [44, -45], [78, -31]], [[60, -35], [80, -46], [103, -34]], [[97, -36], [99, -40], [101, -36]]), ...far, size: view.number(1, 0.9, 0) },
  ].filter(({ size }) => size > 0.25);
  const browColor = design.hair === "none" || colors.hair === colors.skin ? tint(colors.hair, paint.ink, 0.6) : tint(colors.hair, paint.ink, 0.25);
  const covers = coversEars(design);
  const earX = view.number(-100, -88, -40);
  const nearEar = <Ear x={earX} squeeze={view.number(0.86, 1, 1.08)} size={face.ears ?? 1} design={design} paint={paint} />;
  const frown = within(pose.browAngle / 18);
  const smiling = within((pose.smile - 0.05) * 1.3) * 0.8 + (old ? 0.6 : 0);
  return (
    <g transform={turnedTo(way, wide, tall)}>
      <defs>
        <clipPath id={`${id}-skull`}><path d={d} /></clipPath>
        <linearGradient id={`${id}-side`} x1={way > 0 ? 0 : 1} y1={0} x2={way > 0 ? 1 : 0} y2={0.45}>
          <stop offset="0.52" stopColor={shadow(colors.skin, 0.6)} stopOpacity={0} /><stop offset="1" stopColor={shadow(colors.skin, 0.6)} stopOpacity={0.6} />
        </linearGradient>
        <radialGradient id={`${id}-glow`}><stop offset="0" stopColor={light(colors.skin, 0.7)} stopOpacity={0.1 + brightness(colors.skin) * 0.0033} /><stop offset="1" stopColor={light(colors.skin, 0.7)} stopOpacity={0} /></radialGradient>
        <radialGradient id={`${id}-blush`}><stop offset="0" stopColor="#D9542F" stopOpacity={0.3} /><stop offset="1" stopColor="#D9542F" stopOpacity={0} /></radialGradient>
        <radialGradient id={`${id}-hollow`}><stop offset="0" stopColor={crease} stopOpacity={0.42} /><stop offset="1" stopColor={crease} stopOpacity={0} /></radialGradient>
      </defs>
      {view.turned < 0.97 && !covers ? <g transform={`translate(${view.number(100, 95, 80)} 0) scale(-1 1)`}><Ear x={0} squeeze={view.number(0.86, 0.45, 0.2)} size={face.ears ?? 1} design={design} paint={paint} /></g> : null}
      <path d={d} fill={colors.skin} />
      <g clipPath={`url(#${id}-skull)`}>
        <ellipse cx={view.number(-22, 24, 40)} cy={-84} rx={74} ry={58} fill={`url(#${id}-glow)`} />
        <ellipse cx={view.number(-56, -26, 34)} cy={42} rx={40} ry={32} fill={`url(#${id}-glow)`} />
        <ellipse cx={view.number(-56, -18, 44)} cy={44} rx={34} ry={25} fill={`url(#${id}-blush)`} />
        <ellipse cx={view.number(56, 84, 96)} cy={44} rx={view.number(34, 22, 6)} ry={25} fill={`url(#${id}-blush)`} />
        {eyes.map(({ key, x, half }) => <ellipse key={key} cx={x} cy={eyeY - 8} rx={half * 1.5} ry={22} fill={`url(#${id}-hollow)`} />)}
        <ellipse cx={view.number(0, 34, 74)} cy={101} rx={30} ry={10} fill={`url(#${id}-hollow)`} opacity={0.6} />
        <path d={d} fill={`url(#${id}-side)`} />
        <path d={curve(skull.slice(12, 21))} fill="none" stroke={crease} strokeOpacity={0.24} strokeWidth={20} />
        {pose.browAngle > 4 ? <g fill={crease} opacity={frown * 0.8}>{[-6, 6].map((x) => <path key={x} d={brush([[view.number(x, 47 + x * 0.7, 91 + x * 0.2), -44 + nod], [view.number(x * 0.7, 48 + x * 0.5, 92), -28 + nod]], 2.8)} />)}</g> : null}
        {old || pose.browAngle < -12 || (pose.browL + pose.browR) / 2 > 19 ? <g fill={crease} opacity={old ? 0.45 : 0.4}>{[-76, -64].map((y) => <path key={y} d={brush(view.points([[-34, y], [0, y - 3], [34, y]], [[4, y], [42, y - 3], [80, y]], [[50, y], [70, y - 3], [86, y]]), 2.6)} />)}</g> : null}
        {eyes.map(({ key, x, half, lid, side }) => (
          <Eye key={key} x={x} y={eyeY} half={half} size={face.eyes} lid={lid} cheek={pose.cheek} look={[pose.lookX * way, pose.lookY]} iris={face.iris ?? "#5B3418"} paint={paint} skin={colors.skin} lashes={face.lashes === true} id={`${id}-${key}`} way={-side} old={old} />
        ))}
        {/* From the nose to the corners of the mouth. */}
        <g fill={crease} opacity={within(smiling)}>
          <path d={brush(view.points([[-24, 46], [-42, 56], [-52, 72]], [[30, 48], [12, 58], [-3, 73]], [[86, 50], [68, 58], [56, 72]]), 3.2)} />
          {view.aside < 0.5 ? <path d={brush(view.points([[24, 46], [42, 56], [52, 72]], [[78, 46], [84, 56], [86, 68]], [[100, 50], [102, 58], [102, 66]]), 3.2)} opacity={view.number(1, 0.5, 0)} /> : null}
        </g>
        {face.freckles ? <g fill={crease} opacity={0.55}>{([[-62, 34], [-50, 42], [-66, 48], [-54, 54], [62, 34], [50, 42], [66, 48]] as const).map(([x, y]) => <circle key={`${x}${y}`} cx={view.number(x, 38 + x * 0.72, 74 + x * 0.36)} cy={y} r={2.6} />)}</g> : null}
        <Mark kind={face.mark ?? "none"} view={view} y={nod * 0.6} />
      </g>
      <path d={d} fill="none" {...paint.outline} />
      <Hair part="front" {...{ design, view, skull, paint, id }} sway={hair * way} />
      {brows.map(({ key, d: points, brow, size }) => {
        const [a, b, c] = points as [P, P, P];
        const up = nod - Math.min(brow, 28) * 0.55 + 2;
        const inner = pose.browAngle * 0.5;
        return <path key={key} d={brush([[a[0], a[1] + up + inner], [mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.62) + up + inner * 0.4], [b[0], b[1] + up - inner * 0.15], [c[0], c[1] + up - inner * 0.3]], 13.5 * face.brows * size, { peak: 0.24, blunt: 0.62 })} fill={browColor} />;
      })}
      <Nose kind={face.nose} view={view} paint={paint} skin={colors.skin} />
      <Mouth pose={pose} view={view} paint={paint} id={`${id}-mouth`} skin={colors.skin} lips={face.lashes ? tint(colors.skin, "#A32E2A", 0.42) : null} way={way} />
      <FacialHair design={design} view={view} paint={paint} pose={pose} skull={skull} />
      {covers ? null : nearEar}
      <Glasses design={design} eyes={eyes} y={eyeY + (pose.glasses > 0 ? pose.glasses * -92 : pose.glasses * -26)} paint={paint} view={view} />
      <Hair part="over" {...{ design, view, skull, paint, id }} sway={hair * way} />
    </g>
  );
};
