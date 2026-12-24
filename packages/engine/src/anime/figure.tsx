import type { ReactNode } from "react";
import { tint } from "../core/color";
import { finite, MotionStudioError, pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { oscillate } from "../core/principles";
import { useStyle } from "../styles/context";
import { Cel } from "./cel";
import { AnimeHead, haircuts, strand, type AnimePortraitProps, type Lock, type PortraitDesign } from "./portrait";

type Spot = readonly [x: number, y: number];

interface Stance {
  hip: Spot;
  /** How far the back leans forward, in degrees. */
  lean: number;
  /** The hands behind and before the body, for somebody who faces right. */
  hands: readonly [Spot, Spot];
  feet: readonly [Spot, Spot];
  /** Direction of the weapon in degrees: 0 points ahead, -90 up. Not set: it is sheathed or slung. */
  weapon?: number;
  /** Both hands hold it. Otherwise only the character's right one does. */
  both?: boolean;
}

/**
 * How an `AnimeFigure` stands. All face to the right, and `flip` turns them round.
 * - `stand`: upright, arms down. - `walk`: a slow step. - `guard`: weapon before the body, both hands.
 * - `ready`: low, hand on the hilt, about to draw. - `strike`: a long step into the blow. - `raise`: weapon above the head.
 * - `lowered`: weapon out, point to the ground: before or after a fight. - `kneel`: on one knee, leaning on the weapon. Defeat, grief, an oath.
 * @capability anime
 * @preview anime-figures
 * @example <AnimeFigure design={wolf} pose="ready" x={700} y={960} />
 */
export const stances = {
  stand: { hip: [0, -505], lean: 0, hands: [[-128, -470], [124, -472]], feet: [[-62, 0], [66, 0]] },
  walk: { hip: [0, -492], lean: 4, hands: [[-110, -500], [138, -508]], feet: [[-150, -14], [120, 0]] },
  guard: { hip: [-10, -462], lean: 4, hands: [[70, -560], [122, -592]], feet: [[-168, 0], [128, 0]], weapon: -52, both: true },
  ready: { hip: [-16, -392], lean: 22, hands: [[-62, -432], [22, -462]], feet: [[-232, 0], [168, 0]] },
  strike: { hip: [30, -402], lean: 27, hands: [[262, -566], [318, -582]], feet: [[-300, 0], [212, 0]], weapon: -8, both: true },
  raise: { hip: [0, -470], lean: -5, hands: [[-10, -985], [32, -1016]], feet: [[-150, 0], [122, 0]], weapon: -142, both: true },
  lowered: { hip: [0, -492], lean: 2, hands: [[-150, -492], [150, -492]], feet: [[-104, 0], [100, 0]], weapon: 62 },
  kneel: { hip: [-30, -262], lean: 12, hands: [[118, -452], [130, -420]], feet: [[-226, 0], [96, 0]], weapon: 90, both: true },
} satisfies Record<string, Stance>;

export type StanceName = keyof typeof stances;

const INK_SCALE = 0.31;
const blade = (d: string, edge: string, ink: string) => <><path d={d} fill="#DCE6F0" /><path d={edge} fill="none" stroke={ink} strokeWidth={2} opacity={0.45} /></>;

/** Weapons along the x axis, held at 0, 0. */
const weapons = {
  katana: (ink: string) => (
    <>
      <path d="M -74 -9 H 34 V 9 H -74 Z" fill="#5E1E24" />
      <path d="M -66 -9 l 18 18 l 18 -18 l 18 18 l 18 -18 l 18 18 l 18 -18" fill="none" stroke={ink} strokeWidth={5} />
      <path d="M 32 -26 H 42 V 26 H 32 Z" fill="#A8894A" />
      {blade("M 42 -10 C 200 -14 340 -26 482 -58 C 356 -4 210 9 42 10 Z", "M 60 3 C 210 0 350 -14 450 -44", ink)}
    </>
  ),
  sword: (ink: string) => (
    <>
      <path d="M -70 -8 H 26 V 8 H -70 Z" fill="#4A3328" /><circle cx={-76} r={13} fill="#A8894A" />
      <path d="M 24 -56 H 40 V 56 H 24 Z" fill="#A8894A" />
      {blade("M 40 -17 L 410 -12 L 456 0 L 410 12 L 40 17 Z", "M 52 0 H 420", ink)}
    </>
  ),
  greatsword: (ink: string) => (
    <>
      <path d="M -120 -10 H 40 V 10 H -120 Z" fill="#3A2C2A" /><circle cx={-128} r={17} fill="#7A6A58" />
      <path d="M 38 -84 L 62 -70 V 70 L 38 84 Z" fill="#7A6A58" />
      {blade("M 62 -46 L 640 -38 L 730 0 L 640 38 L 62 46 Z", "M 80 -12 H 620 M 80 12 H 620", ink)}
    </>
  ),
  spear: (ink: string) => (
    <>
      <path d="M -420 -7 H 420 V 7 H -420 Z" fill="#5A3A2A" /><path d="M 380 -12 H 424 V 12 H 380 Z" fill="#A8894A" />
      {blade("M 424 -12 L 470 -26 L 600 0 L 470 26 L 424 12 Z", "M 440 0 H 580", ink)}
    </>
  ),
  staff: () => <><path d="M -420 -9 H 400 V 9 H -420 Z" fill="#5A3A2A" /><path d="M 400 -12 C 420 -70 500 -60 500 0 C 500 60 430 60 424 20 C 450 30 468 16 466 0 C 464 -24 430 -26 426 12 Z" fill="#7A5236" /></>,
} satisfies Record<string, (ink: string) => ReactNode>;

export type AnimeWeaponName = keyof typeof weapons;

export interface AnimeFigureProps extends Pick<AnimePortraitProps, "moods" | "look" | "speaker" | "wind" | "rim"> {
  /** Who it is: the same design as for `AnimePortrait`, so that every shot shows the same person. */
  design: PortraitDesign;
  /** Middle between the feet, in pixels of the stage. */
  x: number;
  /** Ground under the feet, in pixels of the stage. */
  y: number;
  /** 1 is a grown person 980 pixels high. Default 0.8. */
  scale?: number;
  /** Default "stand". */
  pose?: StanceName;
  /** Seen from the front or from behind. Default "front". */
  view?: "front" | "back";
  /** Faces to the left. Scars, and which hand holds the weapon, stay on their side. Default false. */
  flip?: boolean;
  /** What they carry, along the x axis and held at 0, 0 if you draw your own. Default: nothing. */
  weapon?: AnimeWeaponName | ReactNode;
  /** Shows only the outline in this colour, with `rim` along its edge: an enemy, a memory, a legend. */
  silhouette?: string;
  /** Where the light comes from, in degrees, as in `Cel`. Default: above, from the side they face. */
  light?: number;
  /** Your own drawing on the chest, such as armour or straps: the neck is at 0, 0 and the belt at 0, 300. */
  chest?: ReactNode;
}

/** The joint between two bones, bent to one side. The bones stretch rather than tear off. */
const jointOf = (from: Spot, to: Spot, first: number, second: number, side: number): Spot => {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const far = Math.max(1, Math.hypot(dx, dy));
  const along = Math.min(far, (first ** 2 - second ** 2 + far ** 2) / (2 * far));
  const out = Math.sqrt(Math.max(0, first ** 2 - along ** 2)) * side;
  return [from[0] + (dx * along - dy * out) / far, from[1] + (dy * along + dx * out) / far];
};

/** A limb that gets thinner, round at the joint. */
const limb = (a: Spot, b: Spot, c: Spot, [wa, wb, wc]: readonly [number, number, number]) => {
  const normal = (p: Spot, q: Spot): Spot => {
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [-(q[1] - p[1]) / long, (q[0] - p[0]) / long];
  };
  const [first, second, middle] = [normal(a, b), normal(b, c), normal(a, c)];
  const at = (p: Spot, n: Spot, w: number) => `${p[0] + n[0] * w} ${p[1] + n[1] * w}`;
  const mid = (p: Spot, q: Spot): Spot => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const [u, l] = [mid(a, b), mid(b, c)];
  const [wu, wl] = [(wa + wb) / 2 + 3, (wb + wc) / 2 + 3];
  return `M ${at(a, first, wa)} L ${at(u, first, wu)} Q ${at(b, middle, wb * 1.12)} ${at(l, second, wl)} L ${at(c, second, wc)} L ${at(c, second, -wc)} L ${at(l, second, -wl)} Q ${at(b, middle, -wb * 1.12)} ${at(u, first, -wu)} L ${at(a, first, -wa)} Z`;
};

/**
 * A whole person in anime style, seven heads high, from the front or from behind: real proportions, clothes with hard shadows, hair,
 * scarf, coat and cloak in the wind, and a weapon that lies in the hands. Takes the same design as `AnimePortrait`. `silhouette` turns
 * anybody into an outline. For creatures and armour that nobody else has, draw your own with `Cel`. Use inside a `Stage`.
 * @capability anime
 * @preview anime-figures
 * @example <AnimeFigure design={{ hair: { cut: "topknot" }, outfit: { main: "#8C3524", sash: "#2E4A4A" }, scarf: "#E2D3A8" }} pose="guard" weapon="katana" x={700} y={960} rim="#CFE0F2" />
 */
export const AnimeFigure = ({
  design, x, y, scale = 0.8, pose = "stand", view = "front", flip = false, weapon, silhouette, light, chest, wind = 0.4, rim, moods, look, speaker,
}: AnimeFigureProps) => {
  const { palette } = useStyle();
  const { time } = useClock();
  if (finite(scale, "AnimeFigure `scale`") <= 0) throw new MotionStudioError("AnimeFigure `scale` must be above 0.");
  const stance = pick<Stance>(stances, pose, "stance");
  const ink = palette.line ?? palette.ink;
  const dir = flip ? -1 : 1;
  const back = view === "back";
  const turned = (p: Spot): Spot => [p[0] * dir, p[1]];
  const drawn = Math.floor(time * 12 + 1e-6) / 12;
  const breath = oscillate(time, { period: 3.4, amplitude: 3 });

  const { outfit = {} } = design;
  const main = outfit.main ?? "#3A3F58";
  const trim = outfit.trim ?? tint(main, "#FFFFFF", 0.35);
  const under = outfit.under ?? tint(main, "#14101E", 0.5);
  const sash = outfit.sash ?? tint(trim, "#2A2038", 0.45);
  const legs = outfit.legs ?? "#34323E";
  const boots = outfit.boots ?? "#241F2A";
  const skin = design.skin ?? "#EBC3A0";

  // The skeleton: hip, neck and shoulders from the lean, elbows and knees from where hands and feet are.
  const hip = turned(stance.hip);
  const lean = (stance.lean * dir * Math.PI) / 180;
  const up = (far: number, side = 0): Spot => [hip[0] + Math.sin(lean) * far + Math.cos(lean) * side, hip[1] - Math.cos(lean) * far + Math.sin(lean) * side - breath * (far / 300)];
  const neck = up(318);
  const shoulders = [up(270, -90), up(270, 90)] as const;
  // Index 0 is always the one on the left of the picture.
  const sides = <T,>([a, b]: readonly [T, T]): readonly [T, T] => (flip ? [b, a] : [a, b]);
  const hands = sides(stance.hands).map((p) => { const [px, py] = turned(p); return [px, py - breath] as Spot; }) as [Spot, Spot];
  const feet = sides(stance.feet).map(turned) as [Spot, Spot];
  const elbows = hands.map((hand, i) => jointOf(shoulders[i as 0 | 1], hand, 152, 142, stance.both ? dir : i === 0 ? 1 : -1)) as [Spot, Spot];
  const knees = feet.map((foot, i) => {
    // Bent only as far as looks natural: a deep stance shows in the width, not in a knee that sticks out.
    const straight = Math.hypot(foot[0] - hip[0] + (i === 0 ? 40 : -40), foot[1] - 34 - hip[1]);
    const reach = pose === "kneel" ? 200 : straight * 0.518;
    return jointOf([hip[0] + (i === 0 ? -40 : 40), hip[1]], [foot[0], foot[1] - 34], reach, reach, -dir);
  }) as [Spot, Spot];

  // From the front the character's right hand is on the left of the picture.
  const rightHand = back ? 1 : 0;
  const holding = stance.both ? hands[flip ? 0 : 1] : hands[rightHand];
  const armColor = (i: number) => (i === rightHand ? outfit.rightArm : outfit.leftArm);
  const outward = rightHand === 0 ? -1 : 1;
  const aim = stance.both ? dir : outward;
  const lit = light ?? (flip ? -50 : -130);
  const edge = rim && !silhouette ? { rim, rimWidth: 5, rimFrom: lit } : {};
  const cel = { ink: 5, light: lit, ...edge };

  const wave = (share: number, late = 0) => wind * share * (74 + 30 * Math.sin(drawn * 5 - share * 4 - late) + 11 * Math.sin(drawn * 9 - share * 9));
  const waist = [up(20, -62), up(20, 62)] as const;
  const fall = outfit.coat === "none" ? 0 : outfit.coat === "short" ? 170 : 330;
  const spread = Math.abs(feet[1][0] - feet[0][0]) * (fall / 900);
  const hemY = Math.min(-26, hip[1] + fall);
  const hem = Array.from({ length: 9 }, (_, i) => {
    const across = i / 8;
    return `${hip[0] - 92 - spread + across * (184 + spread * 2) + wave(0.45 + across * 0.5)} ${hemY - (i % 2) * fall * 0.09 - Math.abs(wind) * across * 26}`;
  });
  const cloak = (low: number, wide: number) => {
    const [l, r] = [up(296, -104), up(296, 104)];
    const edgeOf = Array.from({ length: 11 }, (_, i) => `${neck[0] - wide + (i / 10) * wide * 2 + wave(0.9 + (i / 10) * 0.8)} ${low - (i % 2) * 34 - Math.abs(wind) * i * 7}`);
    return `M ${neck[0]} ${neck[1] - 6} Q ${l[0]} ${l[1] - 26} ${l[0] - 14} ${l[1] + 50} L ${edgeOf.join(" L ")} L ${r[0] + 14 + wave(0.1)} ${r[1] + 50} Q ${r[0]} ${r[1] - 26} ${neck[0]} ${neck[1] - 6} Z`;
  };

  const leg = (i: 0 | 1) => {
    const top: Spot = [hip[0] + (i === 0 ? -36 : 36), hip[1] - 6];
    const [foot, knee] = [feet[i], knees[i]];
    const toe = back && pose === "stand" ? (i === 0 ? -1 : 1) * 26 : dir * 62;
    const shin: Spot = [knee[0] + (foot[0] - knee[0]) * 0.42, knee[1] + (foot[1] - 30 - knee[1]) * 0.42];
    return (
      <Cel key={i} {...cel} shade={16}>
        <path d={limb(top, knee, [foot[0], foot[1] - 40], [50, 38, 26])} fill={legs} />
        <path d={`M ${shin[0] - 38} ${shin[1]} L ${shin[0] + 38} ${shin[1]} L ${foot[0] + 27} ${foot[1] - 44} L ${foot[0] + Math.max(toe, 24)} ${foot[1] - 14} V ${foot[1]} H ${foot[0] + Math.min(toe, -24)} V ${foot[1] - 14} L ${foot[0] - 27} ${foot[1] - 44} Z`} fill={boots} strokeLinejoin="round" />
        <path d={`M ${shin[0] - 40} ${shin[1] + 4} L ${shin[0] + 40} ${shin[1] + 4} L ${shin[0] + 38} ${shin[1] + 24} L ${shin[0] - 38} ${shin[1] + 24} Z`} fill={tint(boots, "#FFFFFF", 0.16)} />
        {pose === "kneel" ? null : <path d={`M ${knee[0] - 15} ${knee[1] - 8} Q ${knee[0]} ${knee[1] + 6} ${knee[0] + 16} ${knee[1] - 4}`} fill="none" stroke={ink} strokeWidth={3.5} strokeLinecap="round" opacity={0.7} />}
      </Cel>
    );
  };

  const arm = (i: 0 | 1) => {
    const [shoulder, elbow, hand] = [shoulders[i], elbows[i], hands[i]];
    if (armColor(i) === "none") {
      // Lost: an empty sleeve that hangs and moves with the wind.
      const end: Spot = [shoulder[0] + (i === 0 ? -34 : 34) + wave(0.25), shoulder[1] + 168];
      return <Cel key={i} {...cel} shade={12}><path d={`M ${shoulder[0] - 37} ${shoulder[1]} Q ${shoulder[0]} ${shoulder[1] - 38} ${shoulder[0] + 37} ${shoulder[1]} L ${end[0] + 24} ${end[1] - 8} L ${end[0] + 8} ${end[1] - 26} L ${end[0] - 4} ${end[1] + 4} L ${end[0] - 26} ${end[1] - 20} Z`} fill={main} strokeLinejoin="round" /></Cel>;
    }
    const cuff: Spot = [elbow[0] + (hand[0] - elbow[0]) * 0.3, elbow[1] + (hand[1] - elbow[1]) * 0.3];
    const angle = (Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]) * 180) / Math.PI;
    return (
      <Cel key={i} {...cel} shade={12}>
        <path d={limb(elbow, cuff, hand, [25, 26, 17])} fill={armColor(i) ?? under} />
        {[0.45, 0.62, 0.79].map((share) => {
          const [px, py] = [elbow[0] + (hand[0] - elbow[0]) * share, elbow[1] + (hand[1] - elbow[1]) * share];
          return <path key={share} d="M 0 -23 Q 7 0 0 23" transform={`translate(${px} ${py}) rotate(${angle})`} fill="none" stroke={ink} strokeWidth={3} opacity={0.6} />;
        })}
        {/* A closed hand: the back of it, and the line of the fingers. */}
        <g transform={`translate(${hand[0]} ${hand[1]}) rotate(${angle})`}>
          <path d="M -12 -17 Q 12 -24 25 -13 Q 31 2 23 16 Q 6 23 -12 16 Z" fill={armColor(i) ? tint(armColor(i) ?? skin, "#1A1420", 0.3) : skin} />
          <path d="M 10 -17 Q 15 0 9 16 M 24 -5 H 12 M 25 5 H 12" fill="none" stroke={ink} strokeWidth={2.5} strokeLinecap="round" />
        </g>
        <circle cx={shoulder[0]} cy={shoulder[1] + 4} r={38} fill={main} />
        <path d={limb(shoulder, elbow, cuff, [37, 33, 37])} fill={main} strokeLinejoin="round" />
        <path d={`M ${elbow[0] - 20} ${elbow[1] - 4} Q ${elbow[0]} ${elbow[1] + 12} ${elbow[0] + 22} ${elbow[1] - 2}`} fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      </Cel>
    );
  };

  const own = weapon !== undefined && typeof weapon === "string";
  const drawnWeapon = weapon === undefined || weapon === null ? null : own ? pick<(ink: string) => ReactNode>(weapons, weapon as string, "weapon")(ink) : (weapon as ReactNode);
  const heldWeapon = drawnWeapon === null || stance.weapon === undefined ? null : (
    <g transform={`translate(${holding[0]} ${holding[1]}) scale(${aim} 1) rotate(${stance.weapon})`}><Cel ink={4} shade={5} light={-60} {...edge}>{drawnWeapon}</Cel></g>
  );
  // Not in the hand: at the belt if it can be drawn, on the back if it is long.
  const belt = up(34, -34 * dir);
  const slung = drawnWeapon === null || stance.weapon !== undefined ? null : weapon === "katana" || weapon === "sword" ? (
    <g transform={`translate(${belt[0]} ${belt[1]}) scale(${dir} 1) rotate(152)`}>
      <Cel ink={4} shade={5} {...edge}><path d="M -8 -15 C 160 -19 300 -8 430 26 L 424 46 C 300 18 160 14 -8 15 Z" fill="#2A1C28" /><path d="M 12 -18 h 16 v 34 h -16 Z" fill="#A8894A" /><path d="M -112 -10 H -16 V 10 H -112 Z" fill="#5E1E24" /><path d="M -18 -25 H -8 V 25 H -18 Z" fill="#A8894A" /></Cel>
    </g>
  ) : <g transform={`translate(${neck[0]} ${neck[1] + 160}) rotate(${-58 * dir})`}><Cel ink={4} shade={5} {...edge}>{drawnWeapon}</Cel></g>;

  const torso = (
    <>
      {fall > 0 ? (
        <>
          <Cel {...cel} shade={30}><path d={`M ${waist[0].join(" ")} L ${hem.join(" L ")} L ${waist[1].join(" ")} Z`} fill={main} strokeLinejoin="round" /></Cel>
          <path d={[-40, 6, 44].map((from, i) => `M ${hip[0] + from} ${hip[1] + 4} Q ${hip[0] + from * 1.2} ${hip[1] + fall * 0.4} ${hip[0] + from * 1.7 + wave(0.4 + i * 0.12)} ${hip[1] + fall * (0.6 + 0.1 * i)}`).join(" ")} fill="none" stroke={ink} strokeWidth={3.5} strokeLinecap="round" opacity={0.65} />
        </>
      ) : null}
      <g transform={`translate(${neck[0]} ${neck[1]}) rotate(${(lean * 180) / Math.PI})`}>
        <Cel {...cel} shade={24}><path d="M -34 -6 C -60 8 -104 14 -118 44 C -112 124 -82 190 -66 304 L -62 330 H 62 L 66 304 C 82 190 112 124 118 44 C 104 14 60 8 34 -6 Z" fill={main} /></Cel>
        {back ? <path d="M 0 22 Q -6 150 2 286 M -72 60 Q -54 110 -58 160 M 72 60 Q 54 110 58 160" fill="none" stroke={ink} strokeWidth={3.5} strokeLinecap="round" opacity={0.6} /> : (
          <>
            <path d="M -34 -6 L 4 150 L 40 -6 Z" fill={under} stroke={ink} strokeWidth={3.5} strokeLinejoin="round" />
            <path d="M 34 -8 L 56 4 L 4 176 L -16 138 Z" fill={tint(trim, "#3A2A50", 0.25)} stroke={ink} strokeWidth={3.5} strokeLinejoin="round" />
            <path d="M -34 -8 L -56 4 L 26 296 L 58 296 L 48 210 Z" fill={trim} stroke={ink} strokeWidth={3.5} strokeLinejoin="round" />
            <path d="M -92 84 Q -70 120 -74 176 M 92 80 Q 74 120 76 170" fill="none" stroke={ink} strokeWidth={3.5} strokeLinecap="round" opacity={0.6} />
          </>
        )}
        <path d="M -70 276 Q 0 292 70 276 L 74 334 Q 0 350 -74 334 Z" fill={sash} stroke={ink} strokeWidth={4.5} strokeLinejoin="round" />
        <path d="M -70 300 Q 0 316 72 302 M -30 318 Q 20 326 60 318" fill="none" stroke={ink} strokeWidth={3} opacity={0.6} />
        {chest}
      </g>
    </>
  );

  const headAt = up(388);
  const headProps = {
    design, wind, turn: 0.6 * dir, shadow: flip ? "right" as const : "left" as const, line: 1.9, seed: x,
    ...(moods ? { moods } : {}), ...(look === undefined ? {} : { look }), ...(speaker === undefined ? {} : { speaker }), ...(rim && !silhouette ? { rim } : {}),
  };
  const placed = (art: ReactNode) => <g transform={`translate(${headAt[0]} ${headAt[1]}) rotate(${stance.lean * dir * 0.35}) scale(${INK_SCALE})`}>{art}</g>;
  const hair = design.hair?.color ?? "#1D1B26";
  const cut: { cap?: string; back: readonly Lock[] } = haircuts[design.hair?.cut ?? "short"];
  const nape = (
    <>
      <path d="M -72 120 L -78 268 H 78 L 72 120 Z" fill={tint(skin, "#4A2A55", 0.42)} stroke={ink} strokeWidth={9} />
    </>
  );
  const behindHead = (
    <>
      <Cel ink={9} shade={30} light={lit} {...(rim && !silhouette ? { rim, rimWidth: 14, rimFrom: lit } : {})}>
        <path d="M -128 20 q -34 -26 -28 22 q 6 42 34 44 Z M 128 20 q 34 -26 28 22 q -6 42 -34 44 Z" fill={skin} />
        <path d="M -144 -40 C -156 -296 156 -296 144 -40 C 144 70 104 160 58 178 Q 0 190 -58 178 C -104 160 -144 70 -144 -40 Z" fill={cut.cap ? hair : skin} />
      </Cel>
      <Cel ink={9} shade={20} light={lit} {...(rim && !silhouette ? { rim, rimWidth: 14, rimFrom: lit } : {})}>
        <path d={[...cut.back, ...(design.hair?.backLocks ?? [])].map((lock, i) => strand(lock, Math.hypot(lock[2] - lock[0], lock[3] - lock[1]) * wind * (0.34 + 0.16 * Math.sin(drawn * 5.2 - i * 0.7)))).join(" ")} fill={tint(hair, "#FFFFFF", 0.05)} />
      </Cel>
      {design.scarf ? <Cel ink={9} shade={20} light={lit}><path d="M -120 150 C -190 176 -196 270 -150 312 C -70 350 70 350 150 312 C 196 270 190 176 120 150 C 60 196 -60 196 -120 150 Z" fill={design.scarf} /><path d="M -160 220 Q 0 290 160 214 M -130 296 Q 0 330 120 292" fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" /></Cel> : null}
    </>
  );

  const figure = back ? (
    // From behind, what is held before the body is covered by it.
    <>
      {heldWeapon}{arm(0)}{arm(1)}{leg(0)}{leg(1)}{torso}{slung}
      {placed(nape)}
      {design.cape ? <Cel {...cel} shade={40}><path d={cloak(-120, 190)} fill={design.cape} /></Cel> : null}
      {design.scarf || design.behind ? placed(<AnimeHead {...headProps} design={{ ...design, hair: { ...design.hair, cut: "none", locks: [], backLocks: [] } }} part="behind" />) : null}
      {placed(behindHead)}
    </>
  ) : (
    <>
      {design.cape ? <Cel {...cel} shade={40}><path d={cloak(-110, 190)} fill={tint(design.cape, "#1A1024", 0.25)} /></Cel> : null}
      {placed(<AnimeHead {...headProps} part="behind" />)}
      {slung}{leg(flip ? 1 : 0)}{leg(flip ? 0 : 1)}{torso}
      {placed(nape)}
      {placed(<AnimeHead {...headProps} part="front" />)}
      {heldWeapon}{arm(flip ? 1 : 0)}{arm(flip ? 0 : 1)}
    </>
  );
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {silhouette ? <Cel ink={0} shade={0} {...(rim ? { rim, rimWidth: 6, rimFrom: lit } : {})} flat={silhouette}>{figure}</Cel> : figure}
    </g>
  );
};
