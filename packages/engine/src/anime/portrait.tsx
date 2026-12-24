import { useId, type ReactNode } from "react";
import { mouthAt, speechOf } from "../characters/lipsync";
import { tint } from "../core/color";
import { MotionStudioError, pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { keyframesAt } from "../core/motion";
import { oscillate } from "../core/principles";
import { createRandom } from "../core/random";
import { useStyle } from "../styles/context";
import { useNarration } from "../timeline/context";
import { Cel } from "./cel";

/** A strand of hair: where it grows, where its tip hangs, how wide it is at the root, and how far it bows to the side. */
export type Lock = readonly [rootX: number, rootY: number, tipX: number, tipY: number, width: number, bow?: number];

interface HairCut {
  /** Outline of the hair on the skull. */
  cap?: string;
  /** Strands behind the head. */
  back: readonly Lock[];
  /** Strands over the forehead and temples. */
  front: readonly Lock[];
}

const CAP = "M -146 -20 C -176 -150 -120 -238 0 -240 C 120 -238 176 -150 146 -20 L 126 -62 C 116 -112 70 -140 0 -142 C -70 -140 -116 -112 -126 -62 Z";
const SLICK = "M -141 -26 C -160 -150 -112 -226 0 -228 C 112 -226 160 -150 141 -26 L 128 -40 L 122 -92 L 96 -122 L 40 -150 L 0 -138 L -40 -150 L -96 -122 L -122 -92 L -128 -40 Z";

/**
 * Haircuts for `AnimePortrait`. Change one with your own `locks`, or write one from pictures of the character.
 * - `spiky`: short and wild. Young fighters.
 * - `topknot`: pulled back and tied, with loose strands. Samurai and shinobi.
 * - `long`: a parted fringe and long strands to the chest. Nobles, mages, villains.
 * - `short`: close to the head. Soldiers.
 * - `none`: bald, or hidden by a helmet or hood that you draw.
 * @capability anime
 * @preview anime-portraits
 * @example <AnimePortrait design={{ hair: { cut: "topknot", color: "#1B1A22" } }} x={960} y={520} />
 */
export const haircuts = {
  spiky: {
    cap: CAP,
    back: [
      [96, -110, 226, -124, 110, 26], [104, -40, 214, 4, 90, 22], [112, 10, 178, 92, 70, 14], [70, -170, 214, -232, 120, 30], [28, -190, 136, -316, 124, 30],
      [-24, -196, 34, -352, 130, 26], [-74, -170, -92, -314, 126, 18], [-104, -110, -196, -222, 116, -16], [-108, -50, -212, -110, 100, -18], [-110, 0, -196, 2, 84, -16], [-116, 30, -166, 92, 60, -12],
    ],
    front: [[-118, -130, -150, 34, 52, -12], [-84, -156, -104, -6, 58, -16], [-40, -166, -42, 8, 60, -18], [8, -168, 34, -12, 58, 14], [52, -160, 82, 2, 56, 16], [96, -140, 128, 14, 52, 14], [122, -104, 150, 62, 40, 10], [-130, -96, -152, 84, 38, -10]],
  },
  topknot: {
    cap: SLICK,
    back: [[10, -222, -62, -336, 40, 16], [14, -224, -14, -372, 44, 10], [20, -224, 46, -378, 46, -8], [26, -222, 98, -346, 42, -14], [30, -218, 124, -296, 36, -12], [4, -218, -84, -290, 34, 12], [-124, -20, -156, 60, 34, -8], [126, -20, 160, 56, 34, 8]],
    front: [[-18, -150, -64, 0, 24, -26], [6, -148, 30, -44, 20, 16], [-122, -96, -146, 78, 26, -10], [-108, -112, -128, 30, 22, -14], [122, -96, 148, 84, 26, 10], [104, -116, 130, 22, 20, 14]],
  },
  long: {
    cap: CAP,
    back: [
      [-104, -90, -262, 330, 96, -30], [-96, -60, -214, 440, 100, -26], [-60, -40, -150, 500, 110, -18], [-10, -40, -40, 460, 110, -8],
      [104, -90, 262, 330, 96, 30], [96, -60, 214, 440, 100, 26], [60, -40, 150, 500, 110, 18], [10, -40, 40, 460, 110, 8],
    ],
    front: [[-14, -168, -98, 14, 62, -34], [-40, -166, -136, 62, 60, -30], [-78, -156, -158, 170, 58, -22], [10, -168, 86, 8, 60, 32], [42, -166, 136, 66, 60, 30], [82, -154, 160, 176, 58, 22], [-6, -168, -30, -26, 26, -14]],
  },
  short: {
    cap: SLICK,
    back: [[-90, -190, -118, -256, 80, 6], [-30, -212, -40, -272, 90, 4], [34, -212, 46, -274, 90, -4], [94, -188, 124, -252, 80, -6]],
    front: [[-92, -134, -112, -76, 46, -6], [-52, -148, -64, -84, 48, -8], [-8, -152, -14, -90, 48, -8], [36, -150, 46, -88, 48, 8], [80, -138, 98, -80, 46, 6], [-126, -80, -140, 14, 26, -4], [126, -80, 140, 14, 26, 4]],
  },
  none: { back: [], front: [] },
} satisfies Record<string, HairCut>;

export type HaircutName = keyof typeof haircuts;

interface Mood {
  /** Degrees. Above 0 the inner ends go down: anger. */
  brow: number;
  browY: number;
  /** 1 is a calm, open eye. */
  open: number;
  /** Size of the iris. */
  iris: number;
  /** Corners of the mouth: above 0 up, below 0 down. */
  mouth: number;
  teeth?: boolean;
}

/**
 * Moods of `AnimePortrait`.
 * - `calm`: level and quiet. - `stern`: narrow eyes, set mouth. The resting face of most game heroes.
 * - `rage`: brows down, small iris, teeth. - `sorrow`: brows up in the middle, heavy lids.
 * - `shock`: wide eyes, tiny iris. - `smirk`: sure of winning. - `closed`: eyes shut, for death, prayer and memory.
 * @capability anime
 * @preview anime-portraits
 * @example <AnimePortrait design={wolf} x={960} y={520} moods={[{ at: 0, mood: "closed" }, { at: 1.2, mood: "stern" }]} />
 */
export const moods = {
  calm: { brow: 5, browY: 0, open: 0.9, iris: 1, mouth: 0 },
  stern: { brow: 15, browY: 7, open: 0.68, iris: 0.95, mouth: -5 },
  rage: { brow: 25, browY: 12, open: 0.86, iris: 0.68, mouth: -12, teeth: true },
  sorrow: { brow: -13, browY: -3, open: 0.62, iris: 1.02, mouth: -9 },
  shock: { brow: -5, browY: -17, open: 1.3, iris: 0.55, mouth: -3 },
  smirk: { brow: 11, browY: 2, open: 0.7, iris: 0.95, mouth: 11 },
  closed: { brow: 5, browY: 5, open: 0, iris: 1, mouth: -2 },
} satisfies Record<string, Mood>;

export type MoodName = keyof typeof moods;

/** Who an `AnimePortrait` shows. Take every value from pictures of the character. What is left out is a plain traveller. */
export interface PortraitDesign {
  skin?: string;
  /** Strands are drawn from `cut`. `locks` adds more in front, `backLocks` behind: [rootX, rootY, tipX, tipY, width, bow]. */
  hair?: { cut?: HaircutName; color?: string; shine?: string; locks?: readonly Lock[]; backLocks?: readonly Lock[] };
  /** `glow` lights the iris, for spirits, curses and power. */
  eyes?: { color?: string; glow?: boolean };
  /** "sharp" is a grown fighter, "soft" is young, with larger eyes, "gaunt" is old or ill. Default "sharp". */
  face?: "sharp" | "soft" | "gaunt";
  /**
   * Colours of the clothes: coat, edge of its collar, and for `AnimeFigure` also what is under it, the sash, trousers and boots.
   * `coat` is its length. `leftArm` and `rightArm` colour a bare, bandaged or iron forearm: the character's own left and right.
   * "none" is an arm that is lost.
   */
  outfit?: {
    main?: string; trim?: string; under?: string; sash?: string; legs?: string; boots?: string; coat?: "short" | "long" | "none"; leftArm?: string; rightArm?: string;
  };
  /** Cloak from the shoulders, for `AnimeFigure`. */
  cape?: string;
  /** Cloth around the neck that moves in the wind. */
  scarf?: string;
  /** Drawn on the skin, under the hair: scars, paint, a beard, wrinkles. The face reaches from -135 to 135 and from -140 to 212, eyes at y 28. */
  marks?: ReactNode;
  /** Drawn behind the head: a hood, a sword on the back, a halo. */
  behind?: ReactNode;
  /** Drawn over the coat and below the head: armour, straps. The shoulders are at y 330, 330 to each side. */
  body?: ReactNode;
  /** Drawn over everything: a helmet, a mask, a hand on a hilt. */
  over?: ReactNode;
}

export interface AnimePortraitProps {
  /** Who it is. */
  design: PortraitDesign;
  /** Middle of the face, in pixels of the stage. */
  x: number;
  /** Middle of the face, in pixels of the stage. */
  y: number;
  /** 1 is a head 440 pixels high. Default 1. */
  scale?: number;
  /** Changes of mood, in time order. Default: stern. */
  moods?: readonly { at: number; mood: MoodName }[];
  /** Where the face points, from -1, left, to 1, right. Default 0.45. */
  turn?: number;
  /** Where the eyes go, from -1 to 1. Default: the same way as the face. */
  look?: number;
  /** Speaker of the narration whose words move the mouth. Default: the mouth stays shut. */
  speaker?: string;
  /** Strength of the wind in hair and scarf. 0 is still, 1 a storm. Below 0 it blows to the left. Default 0.3. */
  wind?: number;
  /** Which side of the face is in shadow. Default "right". */
  shadow?: "left" | "right" | "none";
  /** Light from behind, along the edge. Default: none. */
  rim?: string;
}

export const strand = ([x, y, tx, ty, wide, bow = 0]: Lock, sway: number) => {
  const [dx, dy] = [tx - x, ty - y];
  const long = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / long, dx / long];
  const [ex, ey] = [tx + sway, ty - Math.abs(sway) * 0.12];
  const curve = (side: number, share: number) => `${x + dx * share + nx * (side * wide * 0.52 - bow) + sway * 0.25} ${y + dy * share + ny * (side * wide * 0.52 - bow)}`;
  return `M ${x + nx * wide * 0.5} ${y + ny * wide * 0.5} Q ${curve(1, 0.55)} ${ex} ${ey} Q ${curve(-1, 0.45)} ${x - nx * wide * 0.5} ${y - ny * wide * 0.5} Z`;
};

/** Light on the crown: smooth above, and split by the strands below. */
const RING = (() => {
  const arc = (px: number, lift: number) => -200 + lift + (px / 112) ** 2 * 62;
  const xs = Array.from({ length: 25 }, (_, i) => -108 + i * 9);
  const teeth = [0, 20, 9, 30, 6, 24, 12];
  return `M ${xs.map((px) => `${px} ${arc(px, 0)}`).join(" L ")} L ${xs.toReversed().map((px, i) => `${px} ${arc(px, 7 + (i === 0 || i === 24 ? 0 : teeth[i % 7] ?? 0))}`).join(" L ")} Z`;
})();

export const faces = {
  sharp: { path: "M -134 -70 C -140 0 -134 52 -122 96 Q -117 122 -100 142 L -46 197 Q 0 220 46 197 L 100 142 Q 117 122 122 96 C 134 52 140 0 134 -70 C 128 -212 -128 -212 -134 -70 Z", eye: 1.06, neck: 82 },
  soft: { path: "M -132 -70 C -140 0 -134 62 -112 106 C -92 146 -46 188 0 204 C 46 188 92 146 112 106 C 134 62 140 0 132 -70 C 126 -212 -126 -212 -132 -70 Z", eye: 1.3, neck: 58 },
  gaunt: { path: "M -132 -70 C -140 -10 -134 34 -124 62 L -104 112 L -84 158 L -38 210 Q 0 228 38 210 L 84 158 L 104 112 L 124 62 C 134 34 140 -10 132 -70 C 126 -212 -126 -212 -132 -70 Z", eye: 0.92, neck: 62 },
};

interface HeadProps extends Omit<AnimePortraitProps, "x" | "y" | "scale"> {
  /** "behind" is what the body covers: hair at the back, the ends of the scarf. "front" is the rest. */
  part: "behind" | "front";
  /** Thickness of the lines. More than 1 on a small head, so that it stays clear. */
  line?: number;
  /** Tells characters apart who blink. */
  seed?: string | number;
}

/** A head around 0, 0, in two parts, with the body between them. */
export const AnimeHead = ({
  design, moods: changes = [{ at: 0, mood: "stern" }], turn = 0.45, look = turn, speaker, wind = 0.3, shadow = "right", rim, part, line = 1, seed = 0,
}: HeadProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { palette } = useStyle();
  const { time } = useClock();
  const lines = useNarration();
  const first = changes[0];
  if (!first) throw new MotionStudioError("AnimePortrait `moods` needs at least one entry.");
  if (Math.abs(turn) > 1 || Math.abs(look) > 1) throw new MotionStudioError("AnimePortrait `turn` and `look` go from -1 to 1.");

  const ink = palette.line ?? palette.ink;
  const skin = design.skin ?? "#EBC3A0";
  const shade = tint(skin, "#4A2A55", 0.42);
  const face = pick(faces, design.face ?? "sharp", "face");
  const hair = design.hair?.color ?? "#1D1B26";
  const shine = design.hair?.shine ?? tint(hair, "#8FA0D8", 0.32);
  const cut = pick<HairCut>(haircuts, design.hair?.cut ?? "short", "haircut");

  // Moods change within three frames, as drawn ones do. Hair and cloth are drawn twelve times a second.
  const mood = (value: (mood: Mood) => number) => keyframesAt(time, changes.flatMap(({ at, mood: name }, i) => {
    const now = value(pick<Mood>(moods, name, "mood"));
    const before = changes[i - 1];
    return before ? [{ at: Math.max(at, before.at + 0.02), value: value(pick<Mood>(moods, before.mood, "mood")) }, { at: Math.max(at, before.at + 0.02) + 0.1, value: now }] : [{ at, value: now }];
  }));
  const drawn = Math.floor(time * 12 + 1e-6) / 12;
  const current = moods[changes.findLast(({ at }) => at <= time)?.mood ?? first.mood] as Mood;
  const random = createRandom(`portrait-${hair}-${seed}`);
  const turnOf = Math.floor(time / 3.4);
  const since = time - turnOf * 3.4 - random.range(`blink${turnOf}`, 1, 2.8);
  const blink = since > 0 && since < 0.13 ? 0.06 : 1;
  const open = mood((m) => m.open) * blink * face.eye;
  const iris = mood((m) => m.iris);
  const brow = mood((m) => m.brow);
  const browY = mood((m) => m.browY);
  const corner = mood((m) => m.mouth);
  const spoken = speaker === undefined ? null : mouthAt(time, speechOf(lines, speaker));
  const gap = spoken ? spoken.mouthOpen : 0;

  const swayAt = (lock: Lock, i: number, share = 1) =>
    share * Math.hypot(lock[2] - lock[0], lock[3] - lock[1]) * wind * (0.34 + 0.16 * Math.sin(drawn * 5.2 - i * 0.7) + 0.06 * Math.sin(drawn * 11 + i * 2.1));
  const back = [...cut.back, ...(design.hair?.backLocks ?? [])];
  const front = [...cut.front, ...(design.hair?.locks ?? [])];
  const move = turn * 30;
  const side = shadow === "left" ? -1 : 1;

  const eye = (which: -1 | 1) => {
    // The far eye is narrower, as on a head that is turned.
    const far = 1 - 0.2 * Math.max(0, which * turn);
    const up = 25 * open;
    const lid = `M -44 9 Q -26 ${2 - up} 8 ${1 - up} Q 34 ${2 - up * 0.8} 47 -7`;
    const low = `Q 34 ${8 + 7 * open} 4 ${11 + 6 * open} Q -26 ${12 + 4 * open} -44 9 Z`;
    const to = look * 13 * which;
    const color = design.eyes?.color ?? "#5A4632";
    return (
      <g key={which} transform={`translate(${which * 63 * (1 - 0.06 * Math.max(0, which * turn)) + move} 28) scale(${which * far * (face.eye > 1.2 ? 1.28 : 1.18)} ${face.eye > 1.2 ? 1.28 : 1.18})`}>
        {open > 0.12 ? (
          <>
            <clipPath id={`${id}-eye${which}`}><path d={`${lid} ${low}`} /></clipPath>
            <g clipPath={`url(#${id}-eye${which})`}>
              <rect x={-60} y={-50} width={120} height={90} fill="#F3EDE6" />
              <g transform={`translate(${2 + to} ${3 - up * 0.28}) scale(${iris})`}>
                {design.eyes?.glow ? <circle r={34} fill={color} opacity={0.45} /> : null}
                <ellipse rx={18} ry={22} fill={design.eyes?.glow ? color : tint(color, "#0B0912", 0.45)} stroke={ink} strokeWidth={4 * line} />
                <path d="M -14 7 Q 0 25 14 7 Q 0 13 -14 7 Z" fill={tint(color, "#FFFFFF", design.eyes?.glow ? 0.6 : 0.3)} />
                <ellipse rx={design.eyes?.glow ? 4 : 7} ry={design.eyes?.glow ? 12 : 9} fill={design.eyes?.glow ? "#FFFFFF" : ink} />
              </g>
              <path d={`M -60 -60 H 60 V ${-up + 9} Q 0 ${-up + 11} -60 14 Z`} fill="#4A3550" opacity={0.45} />
              {/* Above the shadow of the lid: this one white point makes an eye alive. */}
              <circle cx={2 + to - 7 * which * iris} cy={-up * 0.28 - 4} r={6.5 * Math.min(1, open + 0.2)} fill="#FFFFFF" />
              <circle cx={2 + to + 7 * which * iris} cy={12 - up * 0.28} r={3} fill="#FFFFFF" opacity={0.85} />
            </g>
          </>
        ) : null}
        {open > 0.12 ? (
          <>
            <path d={`${lid} L 56 -13 Q 40 ${-6 - up} 8 ${-8 - up} Q -28 ${-5 - up} -44 9 Z`} fill={ink} />
            <path d={`M 40 ${4 + 5 * open} Q 20 ${11 + 6 * open} -10 ${13 + 5 * open}`} fill="none" stroke={ink} strokeWidth={3 * line} strokeLinecap="round" />
            <path d={`M -30 ${-7 - up * 0.9} Q 6 ${-19 - up} 42 ${-15 - up * 0.7}`} fill="none" stroke={shade} strokeWidth={4 * line} strokeLinecap="round" />
          </>
        ) : <path d="M -43 7 Q 2 24 50 3 Q 4 16 -43 7 Z" fill={ink} stroke={ink} strokeWidth={4 * line} strokeLinejoin="round" />}
        <g transform={`translate(2 ${-42 + browY - Math.max(0, open - 0.9) * 14}) rotate(${-brow})`}>
          <path d="M -48 8 L -44 -8 Q 0 -15 58 -9 Q 4 0 -48 8 Z" fill={tint(hair, ink, 0.55)} stroke={ink} strokeWidth={2.5 * line} strokeLinejoin="round" />
        </g>
      </g>
    );
  };

  const flutter = (at: number) => wind * 60 * Math.sin(drawn * 6 - at * 2.4) * at;
  if (part === "behind") {
    return (
      <g>
        {design.behind}
        {back.length > 0 ? (
          <Cel ink={4.5 * line} shade={12} shadeColor="#6A6590" {...(rim ? { rim } : {})}>
            <path d={back.map((lock, i) => strand(lock, swayAt(lock, i))).join(" ")} fill={tint(hair, ink, 0.25)} />
          </Cel>
        ) : null}
        {design.scarf ? (
          <Cel ink={4.5 * line} shade={14} {...(rim ? { rim } : {})}>
            {[0, 1].map((tail) => {
              const way = wind < 0 ? -1 : 1;
              const long = 250 + 330 * Math.abs(wind);
              const top = Array.from({ length: 9 }, (_, i) => i / 8);
              const point = (t: number, low: number) => `${way * (90 + long * t)} ${225 + tail * 44 + low * (50 + 26 * t) + (1 - Math.abs(wind)) * 210 * t * t + flutter(t + tail * 0.4)}`;
              return <path key={tail} d={`M ${top.map((t) => point(t, 0)).join(" L ")} L ${top.toReversed().map((t) => point(t, 1)).join(" L ")} Z`} fill={tail === 0 ? tint(design.scarf ?? "#FFFFFF", "#3A2A50", 0.28) : design.scarf} />;
            })}
          </Cel>
        ) : null}
      </g>
    );
  }
  return (
    <g>
        {design.scarf ? (
          <Cel ink={4.5 * line} shade={22} light={side > 0 ? -140 : -40} {...(rim ? { rim } : {})}>
            <path d="M -88 172 C -140 168 -186 206 -178 258 C -168 330 -70 356 0 354 C 70 356 168 330 178 258 C 186 206 140 168 88 172 C 74 214 44 236 0 238 C -44 236 -74 214 -88 172 Z" fill={design.scarf} />
            <path d="M -88 172 C -70 214 -44 236 0 238 C 60 236 96 262 142 306 M -160 214 Q -120 286 -20 300 M -140 296 Q -80 332 4 330 M 110 196 Q 100 232 58 252" fill="none" stroke={ink} strokeWidth={3.5 * line} strokeLinecap="round" />
          </Cel>
        ) : null}
        {/* Ears, half behind the face. */}
        {([-1, 1] as const).map((which) => <path key={which} d={`M ${which * 128 + move * -0.4} 4 q ${which * 30} -22 ${which * 26} 24 q ${which * -4} 44 ${which * -32} 50 Z`} fill={which === side ? shade : skin} stroke={ink} strokeWidth={4 * line} />)}
        <clipPath id={`${id}-face`}><path d={face.path} /></clipPath>
        <path d={face.path} fill={skin} stroke={ink} strokeWidth={9 * line} strokeLinejoin="round" />
        <g clipPath={`url(#${id}-face)`}>
          <path d={face.path} fill={skin} />
          {shadow === "none" ? null : (
            // One hard edge: temple, eye socket, cheekbone, then the corner of the mouth.
            <path
              d={`M ${move + side * 74} -240 L ${move + side * 84} -60 L ${move + side * 30} -8 L ${move + side * 22} 30 L ${move + side * 84} 72 L ${move + side * 92} 112 L ${move + side * 44} 150 L ${move + side * 30} 178 L ${move + side * 8} 240 H ${side * 260} V -240 Z`}
              fill={shade} opacity={0.88}
            />
          )}
          {/* Cast by the hair, and under the brows. */}
          {cut.cap ? <path d={`M -160 -220 H 160 V -62 L 118 -84 L 84 -104 L 40 -96 L 6 -108 L -40 -94 L -86 -106 L -120 -78 L -160 -50 Z`} fill={shade} opacity={0.88} /> : null}
          {design.face === "gaunt" ? <path d="M -124 66 L -70 104 L -84 158 Z M 124 66 L 70 104 L 84 158 Z" fill={shade} opacity={0.6} /> : null}
          <g transform={`translate(${move} 0)`}>
            <path d={`M ${side * 2} 26 L ${side * 8 + turn * 12} 84 L ${side * 24 + turn * 10} 96 L ${side * 4 + turn * 8} 104 Z`} fill={shade} />
            <path d={`M ${turn * 16 - 3} 74 L ${turn * 22} 95 Q ${turn * 8} 103 ${-turn * 10 - 6} 99`} fill="none" stroke={ink} strokeWidth={4 * line} strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {design.marks}
        </g>
        {eye(-1)}
        {eye(1)}
        {brow > 12 ? <path d={`M ${move - 9} -10 L ${move - 5} 8 M ${move + 9} -10 L ${move + 6} 6`} stroke={ink} strokeWidth={3.5 * line} strokeLinecap="round" /> : null}
        <g transform={`translate(${move * 1.05} 146)`}>
          {gap > 2 || current.teeth ? (
            <>
              <path d={`M -38 ${-corner * 0.5} Q 0 ${-7 - gap * 0.2} 38 ${-corner * 0.5} Q ${spoken ? 24 : 36} ${10 + gap} 0 ${12 + gap} Q ${spoken ? -24 : -36} ${10 + gap} -38 ${-corner * 0.5} Z`} fill="#4A1820" stroke={ink} strokeWidth={4.5 * line} strokeLinejoin="round" />
              <path d={`M -31 ${-corner * 0.4 + 1} Q 0 ${-3 - gap * 0.15} 31 ${-corner * 0.4 + 1} L 27 ${7 + gap * 0.12} Q 0 ${4 + gap * 0.1} -27 ${7 + gap * 0.12} Z`} fill="#F3EDE6" />
            </>
          ) : <path d={`M -36 ${-corner} Q -14 2 0 1 Q 16 2 38 ${-corner * (corner > 0 ? 1.4 : 1)}`} fill="none" stroke={ink} strokeWidth={5 * line} strokeLinecap="round" />}
          <path d={`M -13 ${22 + gap * 0.9} Q 0 ${27 + gap * 0.9} 13 ${22 + gap * 0.9}`} fill="none" stroke={shade} strokeWidth={5 * line} strokeLinecap="round" />
        </g>
        {cut.cap || front.length > 0 ? (
          <Cel ink={4.5 * line} shade={12} shadeColor="#6A6590" {...(rim ? { rim } : {})}>
            {cut.cap ? <path d={cut.cap} fill={hair} /> : null}
            {cut.cap ? <path d={RING} fill={shine} transform={`translate(${-side * 8} 0)`} /> : null}
            {front.map((lock, i) => <path key={i} d={strand(lock, swayAt(lock, i, 0.7))} fill={hair} />)}
          </Cel>
        ) : null}
        {/* Thin lines between strands, so that they do not melt together. */}
        {front.map((lock, i) => <path key={i} d={strand(lock, swayAt(lock, i, 0.7))} fill="none" stroke={ink} strokeWidth={2.5 * line} opacity={0.5} pathLength={1} strokeDasharray="0 0.2 0.17 0.18 0.15 1" />)}
        {design.over}
    </g>
  );
};

/**
 * A head and shoulders in anime style: ink lines, one hard shadow, hair and scarf in the wind, moods, blinking and a mouth
 * that speaks. The design holds what makes a character of a game recognisable. Go close with a `Camera` for a shot of the eyes.
 * Use inside a `Stage`.
 * @capability anime
 * @preview anime-portraits
 * @example <AnimePortrait design={{ hair: { cut: "spiky", color: "#D8D3E6" }, eyes: { color: "#E0A030", glow: true }, scarf: "#8E2A22" }} x={960} y={500} moods={[{ at: 0, mood: "stern" }]} rim="#FF9A5C" />
 */
export const AnimePortrait = ({ x, y, scale = 1, ...head }: AnimePortraitProps) => {
  const { palette } = useStyle();
  const { time } = useClock();
  const { design, shadow = "right", rim } = head;
  const ink = palette.line ?? palette.ink;
  const face = pick(faces, design.face ?? "sharp", "face");
  const shade = tint(design.skin ?? "#EBC3A0", "#4A2A55", 0.42);
  const main = design.outfit?.main ?? "#3A3F58";
  const trim = design.outfit?.trim ?? tint(main, "#FFFFFF", 0.35);
  const breath = oscillate(time, { period: 3.4, amplitude: 4 });
  const side = shadow === "left" ? -1 : 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g transform={`translate(0 ${breath * 0.6})`}><AnimeHead {...head} part="behind" seed={x} /></g>
      <g transform={`translate(0 ${breath})`}>
        <Cel ink={5} shade={30} light={side > 0 ? -140 : -40} {...(rim ? { rim } : {})}>
          <path d="M -86 214 L -200 262 Q -318 292 -352 420 L -430 1500 H 430 L 352 420 Q 318 292 200 262 L 86 214 Z" fill={main} />
        </Cel>
        <path d="M -84 226 L 0 470 L 84 226 Z" fill={shade} stroke={ink} strokeWidth={4} />
        {/* The left side of a coat lies over the right one. */}
        <path d="M 100 208 L 146 240 L 24 486 L -6 410 Z" fill={tint(trim, "#3A2A50", 0.25)} stroke={ink} strokeWidth={4.5} strokeLinejoin="round" />
        <path d="M -100 208 L -146 240 L 40 560 L 150 1500 H 230 L 104 500 Z" fill={trim} stroke={ink} strokeWidth={4.5} strokeLinejoin="round" />
        <path d={`M ${190 * side} 300 Q ${230 * side} 520 ${200 * side} 900 M ${-210 * side} 320 Q ${-170 * side} 560 ${-230 * side} 860`} fill="none" stroke={ink} strokeWidth={4} opacity={0.6} />
        {design.body}
      </g>
      <g transform={`translate(0 ${breath * 0.6})`}>
        <path d={`M ${-face.neck} 130 L ${-face.neck - 6} 262 L 0 330 L ${face.neck + 6} 262 L ${face.neck} 130 Z`} fill={shade} stroke={ink} strokeWidth={4.5} strokeLinejoin="round" />
        <AnimeHead {...head} part="front" seed={x} />
      </g>
    </g>
  );
};
