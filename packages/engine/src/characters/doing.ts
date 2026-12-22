import type { ReactNode } from "react";
import { finite, MotionStudioError } from "../core/errors";
import type { BodyPlace } from "./anchors";
import type { HandShape, Point, Pose } from "./pose";

export type ThingPoint = "rim" | "bite" | "spout" | "tip" | "ear" | "other" | "middle";

/** A thing that characters can use. Take one from `things`, or describe your own. */
export interface Thing {
  /** How a hand holds it. */
  hand: HandShape;
  /**
   * The parts that have to meet something, in drawing units from the middle of the palm. Draw the thing with
   * its working end to the right. `rim` goes to the lips, `bite` into the mouth, `spout` over a cup, `tip` on
   * paper or into a pot, `ear` to the ear, `other` is where a second hand holds it, `middle` is its centre.
   */
  points: Readonly<Partial<Record<ThingPoint, Point>>>;
  /** Colour of what pours out of the spout. */
  pours?: string;
  /** Draws it with the palm at 0. `tilt` is in degrees, clockwise: turn the drawing by it, and keep liquids level. */
  draw: (state: { tilt: number; time: number }) => ReactNode;
}
export const isThing = (value: unknown): value is Thing => typeof value === "object" && value !== null && "draw" in value && "points" in value;

export interface Doing {
  do: DoingName;
  /** Which hand. Default: the one that holds something, or the one nearest to the place. */
  hand?: "left" | "right";
  /** Where on the stage, in pixels: the cup to fill, the key to press, the person to give it to. */
  at?: Point;
  /** Length of the main part, such as the sip. Default suits the action. */
  seconds?: number;
}

/** Where a hand is while it does something. Offsets point forwards, the way the character works. */
export interface Contact {
  /** A place on the own body, or "at" for the place on the stage. */
  to: BodyPlace | "at";
  x?: number;
  y?: number;
  /** Which part of the thing is exactly there. Default: the palm. "finger" is the tip of a pointing finger. */
  with?: ThingPoint | "finger";
  /** Degrees. Positive tips the working end down. */
  tilt?: number;
}

export interface Act {
  /** The hand that does it. With `to`, it is on its way from the first contact to the second, by `amount`. */
  main: { from: Contact; to?: Contact; amount?: number; shape?: HandShape };
  other?: { from: Contact; shape?: HandShape };
  /** Added to the pose. Sideways values point forwards. */
  pose?: Partial<Record<"nod" | "turn" | "headTilt" | "lean" | "bodyY" | "lookX" | "lookY", number>>;
  /** Replaces these controls of the face, by `amount`. */
  face?: { amount: number; values: Partial<Pose> };
  /** What the eyes follow. Default "ahead": the way they work. */
  eyes?: "at" | "thing" | "ahead";
  /** 0 to 1: how much flows out of the spout. */
  flow?: number;
}
interface Rule {
  /** Seconds of the main part when the beat does not say. */
  seconds: number;
  /** Needs a place on the stage. */
  place?: boolean;
  /** The part that the thing must have. */
  needs?: ThingPoint;
  /** The working end points back at the character: cups, food and phones. */
  inward?: boolean;
  /** `t` is in seconds since the action began, at the pace of the character. */
  play: (scene: { t: number; seconds: number }) => Act;
}

const soft = (t: number, from: number, to: number) => {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
};
/** There, stay, and back again. */
const visit = (t: number, go: number, stay: number, back: number) => soft(t, 0, go) * (1 - soft(t, go + stay, go + stay + back));
const REST: Contact = { to: "chest", x: 104, y: 14, with: "middle" };
/** Seconds to bring a hand to its work. */
const RAISE = 0.8;

/**
 * The rules of each action: how the hand closes, which part of the thing has to touch what, how far it tips,
 * and what the head and eyes do meanwhile. They hold for every design, size and direction.
 * - `hold`: keeps a thing ready in front of the chest. `carry`: lets it hang from the arm. `lift`: holds it with both hands.
 * - `drink`: rim to the lips, then cup and head tip. `eat`: opens the mouth, bites, chews.
 * - `pour`: spout above `at`, tips, flows, and back. `stir`, `write`: the tip works at `at`. `wipe`: a flat hand moves over it.
 * - `give`, `take`: the arm goes out to `at`, eyes on the other person. `call`: a phone at the ear. `read`: two hands, eyes on the page.
 * - `type`: both hands tap at `at`. `press`: a fingertip pushes it. `knock`: three times. `point`: a straight arm at it.
 * @capability characters
 * @preview doings
 * @example <Character design="otto" x={700} y={980} holding={{ right: things.mug() }} acting={[{ at: 0, facing: "right", doing: { do: "hold" } }, { at: 1, doing: { do: "drink" } }]} />
 */
export const doings = {
  hold: { seconds: 1, play: () => ({ main: { from: REST } }) },
  carry: { seconds: 1, play: () => ({ main: { from: { to: "belly", x: 98, y: 46 } }, pose: { lean: -3 } }) },
  lift: {
    seconds: 1, needs: "other",
    play: () => ({ main: { from: { to: "chest", x: 92, y: 34, with: "middle" } }, other: { from: { to: "chest", x: 92, y: 34, with: "other" } }, pose: { lean: -5, bodyY: 6 } }),
  },
  drink: {
    seconds: 1.5, needs: "rim", inward: true,
    play: ({ t, seconds }) => {
      const up = visit(t, RAISE, seconds, 0.6);
      // Nothing tips before the rim is at the lips, and the cup is level again before it leaves them.
      const tip = soft(t, RAISE, RAISE + 0.35) * (1 - soft(t, RAISE + seconds - 0.3, RAISE + seconds));
      return {
        main: { from: REST, to: { to: "mouth", x: 2, y: 5, with: "rim", tilt: 30 * tip }, amount: up }, eyes: "thing",
        pose: { nod: -0.35 * tip, headTilt: -5 * tip },
        face: { amount: soft(up, 0.5, 1), values: { mouthOpen: 5, mouthWidth: 20, smile: 0, teeth: 0, lidL: 0.4, lidR: 0.4 } },
      };
    },
  },
  eat: {
    seconds: 1.6, needs: "bite", inward: true,
    play: ({ t, seconds }) => {
      const up = visit(t, RAISE, 0.3, 0.5);
      const open = soft(t, 0.4, RAISE - 0.05) * (1 - soft(t, RAISE + 0.05, RAISE + 0.2));
      const chew = soft(t, RAISE + 0.3, RAISE + 0.5) * (1 - soft(t, RAISE + seconds, RAISE + seconds + 0.3));
      return {
        main: { from: REST, to: { to: "mouth", x: 4, with: "bite" }, amount: up }, eyes: up > 0.2 ? "thing" : "ahead", pose: { nod: 0.15 * up },
        face: {
          amount: Math.max(open, chew),
          values: open > chew ? { mouthOpen: 30, mouthWidth: 42, teeth: 0.5 } : { mouthOpen: 2, mouthWidth: 22, smile: 0.2, cheek: 0.5, mouthShift: Math.sin(t * 13) * 7 },
        },
      };
    },
  },
  pour: {
    seconds: 1.4, place: true, needs: "spout",
    play: ({ t, seconds }) => {
      const there = visit(t, RAISE, seconds + 0.6, 0.6);
      const tip = soft(t, RAISE, RAISE + 0.3) * (1 - soft(t, RAISE + 0.3 + seconds, RAISE + 0.6 + seconds));
      return {
        main: { from: REST, to: { to: "at", x: -6, y: -62, with: "spout", tilt: 34 * tip }, amount: there }, eyes: there > 0.15 ? "at" : "ahead",
        pose: { nod: 0.25 * there, lean: 4 * there }, flow: soft(tip, 0.7, 1),
      };
    },
  },
  stir: {
    seconds: 2, place: true, needs: "tip",
    play: ({ t, seconds }) => ({
      main: { from: REST, to: { to: "at", x: Math.cos(t * 9) * 12, y: Math.sin(t * 9) * 3, with: "tip", tilt: Math.cos(t * 9) * 5 }, amount: visit(t, RAISE, seconds, 0.5) },
      eyes: "at", pose: { nod: 0.3 * visit(t, RAISE, seconds, 0.5) },
    }),
  },
  write: {
    seconds: 2, place: true, needs: "tip",
    play: ({ t, seconds }) => {
      const along = Math.min(1, Math.max(0, (t - RAISE) / seconds));
      return {
        main: { from: { to: "at", x: (along - 0.5) * 60, y: along > 0 && along < 1 ? Math.sin(t * 24) * 5 : 0, with: "tip" } },
        eyes: "at", pose: { nod: 0.4, lean: 6 },
      };
    },
  },
  wipe: {
    seconds: 2, place: true,
    play: ({ t }) => ({ main: { from: { to: "at", x: Math.sin(t * 7) * 52, y: Math.abs(Math.cos(t * 7)) * 4 }, shape: "open" }, eyes: "at", pose: { lean: 4 + Math.sin(t * 7) * 2 } }),
  },
  give: { seconds: 1, place: true, play: () => ({ main: { from: { to: "at", with: "middle" } }, eyes: "ahead", pose: { lean: 5, nod: -0.1 } }) },
  take: { seconds: 1, place: true, play: ({ t }) => ({ main: { from: { to: "at" }, shape: t < 0.6 ? "open" : "grip" }, eyes: "at", pose: { lean: 5 } }) },
  call: { seconds: 1, needs: "ear", inward: true, play: () => ({ main: { from: { to: "ear", with: "ear" } }, eyes: "ahead", pose: { headTilt: -4 } }) },
  read: {
    seconds: 1, needs: "other",
    // The eyes travel along each line and jump back.
    play: ({ t }) => ({
      main: { from: { to: "chest", x: 96, y: 4, with: "middle" } }, other: { from: { to: "chest", x: 96, y: 4, with: "other" } },
      eyes: "thing", pose: { nod: 0.35, lookX: ((t * 0.7) % 1) * 0.3 - 0.15 },
    }),
  },
  type: {
    seconds: 1, place: true,
    play: ({ t }) => {
      const tap = (shift: number) => Math.max(0, Math.sin((t * 5.5 + shift) * 2 * Math.PI)) * 12 * soft(t, 0.4, 0.6);
      return {
        main: { from: { to: "at", x: 40, y: -20 - tap(0) } }, other: { from: { to: "at", x: -40, y: -20 - tap(0.5) } },
        eyes: Math.sin(t * 1.3) > 0.4 ? "ahead" : "at", pose: { nod: 0.2, lean: 4 },
      };
    },
  },
  press: {
    seconds: 0.25, place: true,
    play: ({ t, seconds }) => ({
      main: {
        from: { to: "at", x: -74, y: -22, with: "finger" }, to: { to: "at", with: "finger" },
        amount: soft(t, 0.45, RAISE) * (1 - soft(t, RAISE + seconds, RAISE + seconds + 0.35)), shape: "point",
      },
      eyes: "at", pose: { lean: 5 },
    }),
  },
  knock: {
    seconds: 0.9, place: true,
    play: ({ t, seconds }) => {
      const beat = (t - RAISE) / (seconds / 3);
      const away = beat < 0 || beat >= 3 ? 1 : Math.min(1, (Math.abs((beat % 1) - 0.5) * 2) ** 0.7);
      return { main: { from: { to: "at", x: -24 - away * 34, y: -away * 10 }, shape: "fist" }, eyes: beat < 3 ? "at" : "ahead", pose: { lean: 3 } };
    },
  },
  // It may be far away: then the direction of the arm is what counts.
  point: { seconds: 1, place: true, play: () => ({ main: { from: { to: "at", with: "finger" }, shape: "point" }, eyes: "at" }) },
} satisfies Record<string, Rule>;
export type DoingName = keyof typeof doings;

/** Finds the rule, the hand and the thing for one direction, and says in words what is missing. */
export const ruleOf = (doing: Doing, things: { left?: Thing; right?: Thing }): { rule: Rule; hand?: "left" | "right"; thing?: Thing } => {
  const rule: Rule | undefined = Object.hasOwn(doings, doing.do) ? doings[doing.do] : undefined;
  if (!rule) throw new MotionStudioError(`Unknown action "${doing.do}". Valid: ${Object.keys(doings).join(", ")}.`);
  if (rule.place && !doing.at) throw new MotionStudioError(`doing "${doing.do}" needs \`at\`: the place on the stage, in pixels.`);
  if (doing.at) {
    finite(doing.at.x, `doing "${doing.do}" at.x`);
    finite(doing.at.y, `doing "${doing.do}" at.y`);
  }
  if (doing.seconds !== undefined && finite(doing.seconds, "doing `seconds`") <= 0) {
    throw new MotionStudioError(`doing \`seconds\` must be above 0, got ${doing.seconds}.`);
  }
  const { needs } = rule;
  const bare = ["press", "point", "knock", "wipe", "take", "type"].includes(doing.do);
  const fits = (side: "left" | "right") => !bare && things[side] !== undefined && (needs === undefined || things[side].points[needs] !== undefined);
  const free = (side: "left" | "right") => bare && things[side] === undefined && things[side === "left" ? "right" : "left"] !== undefined;
  const hand = doing.hand ?? (fits("right") || free("right") ? "right" : fits("left") || free("left") ? "left" : undefined);
  const thing = hand ? things[hand] : undefined;
  if (needs && thing?.points[needs] === undefined) {
    throw new MotionStudioError(`doing "${doing.do}" needs a thing with a \`${needs}\` point in \`holding\`. Use one from \`things\`, or give yours that point.`);
  }
  return { rule, ...(hand ? { hand } : {}), ...(thing ? { thing } : {}) };
};
