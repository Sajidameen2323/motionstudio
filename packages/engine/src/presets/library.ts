import { tracks } from "../audio/library";
import { pick } from "../core/errors";
import type { Duration } from "../core/tokens";
import type { StyleName } from "../styles/library";
import type { MusicInput, VoiceChoice } from "../timeline/plan";
import type { TransitionName } from "../timeline/transitions";

/** What a kind of video has in common. Everything can be replaced in `defineVideo`. */
export interface Preset {
  /** What it is for, and how to tell it. */
  description: string;
  style: StyleName;
  captions: boolean;
  music: MusicInput;
  /** Voice of lines without a speaker. */
  narrator: VoiceChoice;
  /** Between scenes that name no transition. */
  transition: { type: TransitionName; duration: Duration };
  /** Silence after the last word of a scene with `seconds: "narration"`. */
  pause: number;
  /** A scene that lasts longer than this many seconds gets a warning. */
  longestScene: number;
}

/**
 * Starting points for kinds of video: style, music, voice, captions, transitions and pace that suit
 * each other. `ms create <name> --preset comedy` makes a project with scenes that show how to use it.
 * - `comedy`: set up, pause, surprise. Cartoon style, cuts, a bouncing tune.
 * - `educational`: ask, show step by step, repeat. Whiteboard that is drawn along with the voice.
 * - `science`: a wrong belief, the mechanism, the evidence. Solid 3D objects with named parts.
 * - `documentary`: place and time, people, meaning. Film look, slow fades, names at the bottom.
 * - `storytelling`: a wish, a difficulty, a change. Cut paper that moves like stop motion.
 * - `motion-graphics`: one promise, one proof, one action. Big words on a beat of 120 a minute.
 * - `lore`: a legend, who they were, what it cost. Anime look, hard cuts, a deep voice that takes its time.
 * @capability presets
 * @example defineVideo({ id: "gravity", preset: "science", scenes: [...] })
 */
export const presets = {
  comedy: {
    description: "Short jokes and sketches with characters. Set up, pause, surprise.",
    style: "cartoon", captions: true, music: { src: tracks.romp, volume: 0.38 },
    narrator: { kokoro: "am_puck", elevenlabs: "TX3LPaxmHKxFdv7VOQHJ", speed: 1.05 }, transition: { type: "cut", duration: "fast" }, pause: 0.3, longestScene: 14,
  },
  educational: {
    description: "Lessons and instructions. Ask a question, show it step by step, then repeat the point.",
    style: "whiteboard", captions: true, music: { src: tracks.drift, volume: 0.38 },
    narrator: { kokoro: "af_heart", elevenlabs: "XrExE9yKIg1WjnnlVkGX" }, transition: { type: "push", duration: "medium" }, pause: 0.5, longestScene: 25,
  },
  science: {
    description: "How something in nature works. A common belief, the mechanism, the evidence.",
    style: "3d-motion", captions: true, music: { src: tracks.drift, volume: 0.38 },
    narrator: { kokoro: "am_michael", elevenlabs: "cjVigY5qzO86Huf0OWal" }, transition: { type: "zoom", duration: "medium" }, pause: 0.45, longestScene: 22,
  },
  documentary: {
    description: "True events and people. Place and time first, then who, then why it matters.",
    style: "cinematic", captions: false, music: { src: tracks.ember, volume: 0.38 },
    narrator: { kokoro: "bm_george", elevenlabs: "onwK4e9ZLuTAKqWW03F9", speed: 0.92 }, transition: { type: "fade", duration: "slow" }, pause: 0.8, longestScene: 30,
  },
  storytelling: {
    description: "Short stories, also for children. Somebody wants something, it gets difficult, something changes.",
    style: "paper-cutout", captions: false, music: { src: tracks.ember, volume: 0.38 },
    narrator: { kokoro: "bf_emma", elevenlabs: "pFZP5JQG7iQjIQuC4Bku", speed: 0.94 }, transition: { type: "push", duration: "slow" }, pause: 1.1, longestScene: 25,
  },
  lore: {
    description: "The story behind a game: a character, a war, an ending. A mystery first, then who, what they did, and what it cost.",
    style: "anime", captions: true, music: { src: tracks.dusk, volume: 0.5 },
    narrator: { kokoro: "bm_lewis", elevenlabs: "JBFqnCBsd6RMkjVDRZzb", speed: 0.88 }, transition: { type: "cut", duration: "fast" }, pause: 0.5, longestScene: 14,
  },
  "motion-graphics": {
    description: "Adverts, launches and openers without a narrator. One promise, one proof, one thing to do.",
    style: "motion-graphics", captions: false, music: { src: tracks.pulse, volume: 0.6, duckTo: 0.3 },
    narrator: { kokoro: "af_bella", elevenlabs: "hpp4J3VqNfWAUOO0d1Us", speed: 1.08 }, transition: { type: "sweep", duration: "medium" }, pause: 0.4, longestScene: 8,
  },
} satisfies Record<string, Preset>;

export type PresetName = keyof typeof presets;

export const resolvePreset = (name: PresetName | undefined): Preset | undefined =>
  name === undefined ? undefined : pick<Preset>(presets, name, "preset");
