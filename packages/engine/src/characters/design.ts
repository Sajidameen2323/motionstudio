import type { ReactNode } from "react";
import { MotionStudioError, pick } from "../core/errors";
import type { VoiceChoice } from "../timeline/plan";
import { bodyOf, type Landmarks } from "./paint";
import type { Pose } from "./pose";

/** Colours handed to a custom hair drawing. */
export interface HairPaint { hair: string; light: string; ink: string; line: number }
/**
 * Your own hair. Drawn around a head centred on 0, 141 wide to each side, from -135 at the top to 124
 * at the chin. `back` goes behind the head, `front` over the forehead.
 */
export type HairDrawing = (paint: HairPaint) => { back?: ReactNode; front?: ReactNode; side?: HairSide };
/** What shows over the side of the head once it turns. Default: short hair that ends above the neck. */
export interface HairSide {
  /** Height of the crown above the middle of the head. Default 182. */
  top?: number;
  /** How far it reaches behind the head. Default 156. */
  back?: number;
  /** Where it ends, below the middle of the head. Default 74. */
  nape?: number;
  /** Long hair covers the ear. */
  coversEar?: boolean;
  /** Number of separate locks that hang over it. */
  locks?: number;
}
export type HairName = "quiff" | "short" | "bob" | "curls" | "bun" | "tufts" | "waves" | "parted" | "fade" | "puff" | "locs" | "none" | "braid" | "topknot" | "long";

/** How someone carries themselves, whatever they are doing. This is what sets two characters apart. */
export interface Manner {
  /** How much the head, brows and body move while speaking. 1 is average, 0.4 reserved, 1.6 lively. */
  energy: number;
  /** How fast they change pose. 1 is average, 0.7 unhurried, 1.4 brisk. */
  pace: number;
  /** Added to every pose, for example `{ nod: -0.2 }` for a raised chin. */
  posture: Partial<Record<"lean" | "headTilt" | "nod" | "smile" | "browL" | "browR" | "browAngle", Pose["lean"]>>;
}

/** A sculpted body for a design, made in Blender by `ms cast`. It acts, talks and holds things exactly as the drawing does. */
export interface CharacterModel {
  /** The .glb file. In a file of `cast/`: `new URL("./models/dave.glb", import.meta.url).href`. */
  src: string;
  /** Sculpted hair for a design whose hair is a drawing of its own. Default: the same style as `hair`. */
  hair?: HairName | "swept";
  /** Colour of the eyes, as "#rrggbb". Default a dark brown. */
  iris?: string;
}

/** A character as data: colours, proportions and features. The same acting works on every design. */
export interface CharacterDesign {
  id: string;
  /** One sentence on who this is. */
  description: string;
  /**
   * How the body is drawn. "natural" has elbows and knees, hands with four fingers, a neck, and finer lines. "classic" is rounder: soft bent tubes,
   * mitten hands and a large head, and the one that Blender can sculpt. Default "classic", so that characters made before stay as they were.
   */
  build?: "classic" | "natural";
  /** Default: average energy and pace, upright. */
  manner?: Manner;
  /** Their voice and accent. Pass it on in `voices` of `defineVideo`. */
  voice?: VoiceChoice;
  /** A sculpted body. Without one the character is drawn. */
  model?: CharacterModel;
  /** Written as "#rrggbb", so darker and lighter shades can be worked out. */
  colors: {
    skin: string;
    hair: string;
    /** Jumper, shirt or cardigan. */
    top: string;
    /** Stripe, buttons, tie or apron. */
    trim: string;
    /** Trousers or skirt. */
    bottom: string;
    shoes: string;
    hat: string;
    /** Natural build only, like the next three: a cloth round the waist. Default the `trim` colour. */
    sash?: string;
    /** A cloth over the shoulder. */
    drape?: string;
    /** Woven edges of a dhoti, gown or sari. Default gold. */
    border?: string;
    /** Straps and bag. Default brown. */
    leather?: string;
    /** Outlines, pupils and mouth lines. Keep it dark. */
    ink: string;
  };
  /** All relative to Juno, who is 1 everywhere. Roughly 0.6 to 1.6 stays well drawn. */
  proportions: {
    head: number; headWidth: number; headHeight: number;
    bodyWidth: number; bodyHeight: number;
    legs: number; arms: number;
    /** Thickness of arms and legs. */
    limbs: number;
    /** Roundness of the lower body, 0 to 1. */
    belly: number;
    /** Natural build only: how wide the waist is. Default 1. */
    waist?: number;
  };
  hair: HairName | HairDrawing;
  face: {
    eyes: number;
    /** Distance between the eyes. */
    spacing: number;
    brows: number;
    nose: "button" | "round" | "long" | "broad";
    freckles: boolean;
    glasses: "none" | "round" | "square" | "aviator";
    /** Dark lenses hide the eyes, so brows and mouth carry the expression. */
    lenses: "clear" | "dark";
    /** "boxed" is a short full beard joined to a moustache. */
    facialHair: "none" | "moustache" | "beard" | "boxed" | "goatee";
    /** "bells" hang down, in the natural build. */
    earrings: "none" | "hoops" | "bells";
    /** Natural build only, like the next three: size of the ears. Default 1. */
    ears?: number;
    /** Colour of the eyes, as "#rrggbb". Default a dark brown. */
    iris?: string;
    /** Lashes and coloured lips. */
    lashes?: boolean;
    /** Lines of age. */
    wrinkles?: boolean;
    /** On the forehead. "namam" is the white V with a red dot of Vaishnavas, "ash" the three lines of Shaivas. Default "none". */
    mark?: "none" | "bindi" | "namam" | "ash";
  };
  outfit: {
    /**
     * "hoodie" is an open zip hoodie in the `top` colour over a T-shirt in the `trim` colour. "suit" is
     * a jacket with a shirt and a tie in the `trim` colour. "print" is a bold geometric fabric. For the natural build: "shawl" is a cloth over one shoulder and a bare chest,
     * "kurta" a long tunic with a golden edge, "coat" an open one over a shirt in the `trim` colour, "sari" a blouse under a sari in the `bottom` colour, with `bottom: "gown"`.
     * "varsity" is an open jacket with sleeves in the `trim` colour over a white T-shirt.
     */
    pattern: "plain" | "stripe" | "buttons" | "tie" | "apron" | "camo" | "hoodie" | "suit" | "print" | "varsity" | "shawl" | "kurta" | "coat" | "sari";
    sleeves: "long" | "short";
    collar: "turtleneck" | "crew" | "shirt";
    /** "cropped" trousers are rolled up below the knee. "dhoti" is a wrapped cloth to the calves, and "gown" one to the ankles, both in the natural build. */
    bottom: "trousers" | "cropped" | "skirt" | "dhoti" | "gown";
    /** "juttis" have curled toes, and like "barefoot" belong to the natural build. */
    shoes: "sneakers" | "high-tops" | "sandals" | "juttis" | "barefoot";
    /** Drawn in the `hat` colour. Replaces the hair on top, and keeps it at the sides. */
    hat: "none" | "cap" | "turban" | "crown";
    /** A feather and a jewel on a turban. Natural build only, like the next four. */
    plume?: boolean;
    /** White flowers in a braid or a bun. */
    flowers?: boolean;
    /** A cloth on top of a tunic: "across" the chest, or a "stole" that hangs from the shoulder. */
    drape?: "across" | "stole";
    /** Wound round the waist: "cloth" has a knot and a hanging end, "belt" a golden buckle. */
    sash?: "cloth" | "belt";
    /** Two leather straps that cross on chest and back. */
    straps?: boolean;
    /** A leather bag that hangs at the left hip. */
    bag?: boolean;
    /** Gold patterns woven into the top. */
    brocade?: boolean;
    /** Up to four characters printed on the chest. Empty for none. */
    badge: string;
    /** Gold, with a pendant. "beads" are of dark wood. */
    chain: boolean | "beads";
    /** Tucked into the hair. */
    pencil: boolean;
    /** Gold, on both wrists. Natural build only. */
    bangles?: boolean;
  };
}

/** What differs from the character you start from. */
export interface CharacterChanges {
  id?: string;
  description?: string;
  /** Changing a classic character to "natural" also gives it a smaller head and longer limbs. */
  build?: CharacterDesign["build"];
  manner?: Partial<Manner>;
  voice?: VoiceChoice;
  /** Never taken over from the character you start from: a changed look needs a model of its own. */
  model?: CharacterModel;
  colors?: Partial<CharacterDesign["colors"]>;
  proportions?: Partial<CharacterDesign["proportions"]>;
  hair?: CharacterDesign["hair"];
  face?: Partial<CharacterDesign["face"]>;
  outfit?: Partial<CharacterDesign["outfit"]>;
}

const juno: CharacterDesign = {
  id: "juno",
  description: "Curious young maker with a big purple quiff and a pencil in it.",
  voice: { kokoro: "af_sarah", elevenlabs: "b8gbDO0ybjX1VA89pBdX", accent: "australian", speed: 1.05 },
  colors: { skin: "#C67C52", hair: "#5B1A7A", top: "#3BCEAC", trim: "#FFF8E7", bottom: "#43386B", shoes: "#EE4266", hat: "#2B2B36", ink: "#2B1B3D" },
  proportions: { head: 1, headWidth: 1, headHeight: 1, bodyWidth: 1, bodyHeight: 1, legs: 1, arms: 1, limbs: 1, belly: 0 },
  hair: "quiff",
  face: { eyes: 1, spacing: 1, brows: 1, nose: "button", freckles: true, glasses: "none", lenses: "clear", facialHair: "none", earrings: "none" },
  outfit: { pattern: "stripe", sleeves: "long", collar: "turtleneck", bottom: "trousers", shoes: "sneakers", hat: "none", badge: "", chain: false, pencil: true },
};

const otto: CharacterDesign = {
  id: "otto",
  description: "Tall, thin, precise older neighbour with round glasses and a grand moustache.",
  voice: { kokoro: "bm_fable", elevenlabs: "zZp9y0VzL7J3DmI1Z0U6", accent: "german" },
  colors: { skin: "#F0B690", hair: "#F3EFE6", top: "#3C6FB4", trim: "#FFE08A", bottom: "#7A4A35", shoes: "#3A2740", hat: "#2B2B36", ink: "#2B1B3D" },
  proportions: { head: 0.86, headWidth: 0.86, headHeight: 1.12, bodyWidth: 0.8, bodyHeight: 1.2, legs: 1.6, arms: 1.12, limbs: 0.82, belly: 0 },
  hair: "tufts",
  face: { eyes: 0.86, spacing: 0.94, brows: 1.15, nose: "long", freckles: false, glasses: "round", lenses: "clear", facialHair: "moustache", earrings: "none" },
  outfit: { pattern: "buttons", sleeves: "long", collar: "shirt", bottom: "trousers", shoes: "sneakers", hat: "none", badge: "", chain: false, pencil: false },
};

const bea: CharacterDesign = {
  id: "bea",
  description: "Warm, broad baker with a red bun and an apron. Takes up space and enjoys it.",
  voice: { kokoro: "af_bella", elevenlabs: "c4TutCiAuWP4vwb1xebb", accent: "southern" },
  colors: { skin: "#8A4F36", hair: "#C8371F", top: "#FFF3DC", trim: "#E4572E", bottom: "#2E6F73", shoes: "#F2B134", hat: "#2B2B36", ink: "#2B1B3D" },
  proportions: { head: 0.94, headWidth: 1.06, headHeight: 0.94, bodyWidth: 1.32, bodyHeight: 1.06, legs: 0.95, arms: 1.04, limbs: 1.14, belly: 0.7 },
  hair: "bun",
  face: { eyes: 0.92, spacing: 1.02, brows: 0.8, nose: "round", freckles: false, glasses: "none", lenses: "clear", facialHair: "none", earrings: "none" },
  outfit: { pattern: "apron", sleeves: "long", collar: "crew", bottom: "skirt", shoes: "sneakers", hat: "none", badge: "", chain: false, pencil: false },
};

const arun: CharacterDesign = {
  id: "arun",
  build: "natural",
  description: "Easy-going young man with a natural build, short hair and a long nose. The base for new men.",
  voice: { kokoro: "am_michael", elevenlabs: "bIHbv24MWmeRgasZH58o" },
  colors: { skin: "#C98A5B", hair: "#2A1D1A", top: "#2F7F86", trim: "#F6D58A", bottom: "#33415E", shoes: "#8A4B32", hat: "#2B2B36", ink: "#2A1712" },
  proportions: { head: 0.57, headWidth: 1, headHeight: 1, bodyWidth: 0.96, bodyHeight: 1, legs: 2.62, arms: 0.97, limbs: 0.96, belly: 0 },
  hair: "short",
  face: { eyes: 1, spacing: 1, brows: 1, nose: "long", freckles: false, glasses: "none", lenses: "clear", facialHair: "none", earrings: "none" },
  outfit: { pattern: "plain", sleeves: "short", collar: "crew", bottom: "trousers", shoes: "sneakers", hat: "none", badge: "", chain: false, pencil: false },
};

const mira: CharacterDesign = {
  id: "mira",
  build: "natural",
  description: "Quick, warm young woman with a natural build, a long dark bob and lashes. The base for new women.",
  voice: { kokoro: "af_heart", elevenlabs: "EXAVITQu4vr4xnSDxMaL" },
  colors: { skin: "#D79A6C", hair: "#2B1A22", top: "#C8375A", trim: "#F7C65B", bottom: "#4A2F63", shoes: "#7A3B4A", hat: "#2B2B36", ink: "#2A1712" },
  proportions: { head: 0.56, headWidth: 0.98, headHeight: 0.97, bodyWidth: 0.82, bodyHeight: 0.94, legs: 2.45, arms: 0.92, limbs: 0.8, belly: 0, waist: 0.84 },
  hair: "bob",
  face: { eyes: 1.1, spacing: 1, brows: 0.66, nose: "button", freckles: false, glasses: "none", lenses: "clear", facialHair: "none", earrings: "hoops", ears: 0.86, lashes: true },
  outfit: { pattern: "plain", sleeves: "short", collar: "crew", bottom: "gown", shoes: "sandals", hat: "none", badge: "", chain: false, pencil: false, bangles: true },
};

/**
 * Built-in characters. Change one with `extendCharacter`.
 * @capability characters
 * @preview characters
 * @example <Character design="bea" x={960} y={950} />
 */
export const characters = { juno, otto, bea, arun, mira } satisfies Record<string, CharacterDesign>;
export type CharacterName = keyof typeof characters;

export const resolveCharacter = (design: CharacterName | CharacterDesign): CharacterDesign =>
  typeof design === "string" ? pick<CharacterDesign>(characters, design, "character") : design;

/**
 * Where the mouth, chin, shoulders and so on of a standing character are. Use it to point a bubble at the
 * mouth, to stand somebody behind a table, or to bring a cup to the lips. Moves from `acting` are not included.
 * @capability characters
 * @example const { mouth } = landmarksOf("bea", { y: 1344, scale: 0.8 }); <SpeechBubble x={620} y={mouth} at={1}>Hello!</SpeechBubble>
 */
export const landmarksOf = (design: CharacterName | CharacterDesign, { y, scale = 1 }: { y: number; scale?: number }): Landmarks => {
  const own = resolveCharacter(design);
  const { head, headWidth, headHeight, bodyWidth, belly } = own.proportions;
  const body = bodyOf(own);
  const at = (value: number) => Math.round(y + value * scale);
  // The head is drawn around its middle, which sits this far above the neck.
  const face = (below: number) => at(body.neck + head * (below - 4 - 124 * headHeight));
  return {
    top: at(body.crown), eyes: face(2), mouth: face(76 + (headHeight - 1) * 40), chin: face(124 * headHeight),
    shoulders: at(body.shoulder), hips: at(body.hip),
    width: Math.round((own.build === "natural" ? 186 : 248) * (bodyWidth + belly * 0.18) * scale), headWidth: Math.round((own.build === "natural" ? 200 : 282) * head * headWidth * scale),
    reach: Math.round((body.shoulderX + body.reach) * scale),
  };
};

/** Brings the proportions of a classic character to a natural body, and keeps what sets it apart. */
const natural = (p: CharacterDesign["proportions"]): CharacterDesign["proportions"] => ({
  head: 0.34 + 0.24 * p.head, headWidth: 0.4 + 0.6 * p.headWidth, headHeight: 0.4 + 0.6 * p.headHeight,
  bodyWidth: p.bodyWidth, bodyHeight: 0.35 + 0.65 * p.bodyHeight, legs: Math.min(3, 1.9 + 0.65 * p.legs), arms: 0.45 + 0.5 * p.arms, limbs: p.limbs, belly: p.belly,
});

/**
 * Make a new character from an existing one, naming only what differs. Call it outside components.
 * @capability characters
 * @preview characters
 * @example const mo = extendCharacter("juno", { id: "mo", hair: "curls", colors: { top: "#F2B134" }, proportions: { legs: 1.3 } })
 */
export const extendCharacter = (base: CharacterName | CharacterDesign, changes: CharacterChanges): CharacterDesign => {
  const source = resolveCharacter(base);
  const build = changes.build ?? source.build;
  const grown = build === "natural" && source.build !== "natural" ? natural(source.proportions) : source.proportions;
  const proportions = { ...grown, ...changes.proportions };
  for (const [name, value] of Object.entries(proportions)) {
    const least = name === "belly" ? 0 : 0.3;
    if (!Number.isFinite(value) || value < least || value > 3) {
      throw new MotionStudioError(`Character proportion "${name}" must be from ${least} to 3, got ${value}.`);
    }
  }
  const colors = { ...source.colors, ...changes.colors };
  for (const [name, value] of Object.entries(colors) as [string, string][]) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) {
      throw new MotionStudioError(`Character colour "${name}" must look like "#3BCEAC", got "${value}".`);
    }
  }
  const manner = { energy: 1, pace: 1, posture: {}, ...source.manner, ...changes.manner };
  for (const name of ["energy", "pace"] as const) {
    if (!(manner[name] >= 0.2 && manner[name] <= 2)) {
      throw new MotionStudioError(`Character manner "${name}" must be from 0.2 to 2, got ${manner[name]}.`);
    }
  }
  return {
    id: changes.id ?? source.id,
    description: changes.description ?? source.description,
    ...(build ? { build } : {}),
    manner,
    voice: changes.voice ?? source.voice,
    ...(changes.model ? { model: changes.model } : {}),
    colors,
    proportions,
    hair: changes.hair ?? source.hair,
    face: { ...source.face, ...changes.face },
    outfit: { ...source.outfit, ...changes.outfit },
  };
};
