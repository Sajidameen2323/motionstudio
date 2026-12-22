import type { Ease } from "../core/easing";
import type { Duration } from "../core/tokens";
import type { BackdropName } from "../effects/backdrop";
import type { TransitionName } from "../timeline/transitions";

export interface FontFace {
  family: string;
  /** URL of a bundled font file. Never a network address: renders must work offline. */
  url: string;
  /** CSS weight or range, for example "200 800". */
  weight: string;
}

/**
 * Everything that makes one visual style different from another.
 * Only fields the engine actually reads belong here.
 * @capability styles
 */
export interface StyleDefinition {
  id: string;
  /** One sentence on the look and when to choose it. */
  description: string;
  palette: {
    background: string;
    /** Panels and shapes that sit on the background. */
    surface: string;
    /** Text and outlines. */
    ink: string;
    /** Secondary text and guide lines. */
    muted: string;
    /** The one colour that marks what matters most in a scene. */
    accent: string;
    /** Extra colours for telling items apart. */
    series: readonly [string, string, string, string];
    /** Outlines and facial features of characters, and shadows. Set it when `ink` is light. Default: `ink`. */
    line?: string;
  };
  type: {
    display: string;
    body: string;
    displayWeight: number;
    bodyWeight: number;
    /** Letter spacing of display text, in em. */
    tracking: number;
    /** Line height of display text. */
    leading: number;
    fonts: readonly FontFace[];
  };
  shape: {
    /** Outline width at 1080p. 0 means no outlines. */
    outline: number;
    /** Corner radius at 1080p. */
    radius: number;
  };
  motion: {
    /** Speed multiplier for duration and gap tokens. Above 1 is faster. */
    tempo: number;
    /** Used when a motion names no easing. */
    ease: Ease;
  };
  transition: {
    /** Used between scenes that name no transition. */
    type: TransitionName;
    duration: Duration;
  };
  /** What pictures are made of. */
  medium: {
    /** "hand" makes every line slightly uneven, and redraws it six times a second. */
    line: "clean" | "hand";
    /** "cutout" is paper with a shadow, "puffy" is soft plastic, "block" has thickness. */
    relief: "flat" | "cutout" | "puffy" | "block";
    /** Laid over the whole frame. */
    texture: "none" | "paper" | "board" | "film";
    /** Poses per second, like stop motion. 0 moves on every frame. Sound and transitions stay smooth. */
    rate: number;
  };
  /** Pulls the colours of an `Environment` towards the style. */
  scenery: {
    shade: string;
    /** 0 leaves the places as they are. */
    amount: number;
  };
  /** Pattern behind a `Stage` that names no background. */
  backdrop: { pattern: BackdropName; strength: number } | null;
}

type Section<T> = T extends readonly unknown[] | string | number | null ? T : Partial<T>;
export type StyleOverrides = { [K in keyof StyleDefinition]?: K extends "backdrop" ? StyleDefinition[K] : Section<StyleDefinition[K]> };
