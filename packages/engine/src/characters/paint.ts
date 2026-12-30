import type { CharacterDesign } from "./design";
import type { Point } from "./pose";

/** Stretch a path made of absolute M, L, Q and C commands, leaving line widths alone. */
export const stretch = (d: string, sx: number, sy: number): string => {
  let vertical = true;
  // Values close to zero are written like 3e-7.
  return d.replace(/-?\d+(\.\d+)?(e[-+]?\d+)?/g, (value) => {
    vertical = !vertical;
    return String(Math.round(Number(value) * (vertical ? sy : sx) * 10) / 10);
  });
};

/** A limb that is thicker at one end, with round ends. */
export const taper = (a: Point, b: Point, ra: number, rb: number): string => {
  const across = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
  const at = (p: Point, r: number) => `${(p.x + Math.cos(across) * r).toFixed(1)} ${(p.y + Math.sin(across) * r).toFixed(1)}`;
  return `M ${at(a, ra)} A ${ra} ${ra} 0 0 1 ${at(a, -ra)} L ${at(b, -rb)} A ${rb} ${rb} 0 0 1 ${at(b, rb)} Z`;
};

/** Line attributes. A style without outlines still needs its face lines, so those use `stroke`. */
export interface Paint {
  ink: string;
  line: number;
  outline: { stroke: string; strokeWidth: number; strokeLinejoin: "round"; strokeLinecap: "round" };
  stroke: { fill: "none"; stroke: string; strokeWidth: number; strokeLinejoin: "round"; strokeLinecap: "round" };
}
/** `least` is the thinnest that lines in a face may get. */
export const paintOf = (ink: string, outline: number, least = 7): Paint => {
  const round = { strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const line = Math.max(least, outline);
  return {
    ink, line,
    outline: { stroke: outline > 0 ? ink : "none", strokeWidth: outline, ...round },
    stroke: { fill: "none", stroke: ink, strokeWidth: line, ...round },
  };
};

/** Where a design's joints are, in drawing units with the ground at 0. */
export const bodyOf = ({ proportions: p, build }: CharacterDesign) => {
  const natural = build === "natural";
  const hip = -122 * p.legs;
  // A natural body has a neck between shoulders and chin.
  const neck = hip - (natural ? 225 : 216) * p.bodyHeight;
  return {
    hip, neck, shoulder: hip - (natural ? 188 : 162) * p.bodyHeight, shoulderX: (natural ? 81 : 90) * p.bodyWidth, hipX: (natural ? 44 : 42) * p.bodyWidth,
    crown: neck - 252 * p.head * p.headHeight,
    reach: 212 * p.arms * (0.45 + 0.55 * p.bodyHeight),
    stance: (natural ? 50 : 62) * (0.35 + 0.65 * p.bodyWidth),
    step: 112 * (0.3 + (natural ? 0.3 : 0.7) * p.legs),
  };
};
export type Body = ReturnType<typeof bodyOf>;

/** Places on a standing character, in pixels of the stage. */
export interface Landmarks {
  /** Top of the head, below any tall hair. */
  top: number;
  eyes: number;
  mouth: number;
  chin: number;
  shoulders: number;
  /** Where the body ends and the legs begin. A table in front of a standing character goes a little above this. */
  hips: number;
  /** Width of the body, without the arms. */
  width: number;
  /** Width of the head, without hair. */
  headWidth: number;
  /** How far a hand reaches to the side of the middle. */
  reach: number;
}

const JUNO = [0, -122, -284, -338, -590] as const;

/** Carry a hand from Juno's proportions to another body, so it stays at the same part of it. */
export const placeHand = ({ x, y }: Point, design: CharacterDesign, body: Body): Point => {
  const own = [0, body.hip, body.shoulder, body.neck, body.crown];
  const index = Math.max(0, Math.min(3, JUNO.findLastIndex((mark) => y <= mark)));
  const [bottom, top] = [JUNO[index] ?? 0, JUNO[index + 1] ?? 0];
  const [ownBottom, ownTop] = [own[index] ?? 0, own[index + 1] ?? 0];
  const t = (y - bottom) / (top - bottom);
  const { bodyWidth, belly, head, headWidth, arms } = design.proportions;
  // Wide bodies push the hands out. Beside the head, its width counts instead.
  const high = Math.max(0, Math.min(1, (-284 - y) / 90));
  const half = 124 * ((bodyWidth + belly * 0.18) * (1 - high) + head * headWidth * high);
  const beyond = Math.max(0, Math.abs(x) - 124);
  return {
    x: Math.sign(x) * ((Math.min(124, Math.abs(x)) / 124) * half + beyond * arms),
    y: ownBottom + (ownTop - ownBottom) * t,
  };
};
