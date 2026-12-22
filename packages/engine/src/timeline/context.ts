import { createContext, useContext } from "react";
import { MotionStudioError } from "../core/errors";
import { formats, type Format } from "./formats";
import type { PlannedLine } from "./plan";

export const FormatContext = createContext<Format>(formats.landscape);

/**
 * Frame size and safe margins of the current video.
 * @capability timeline
 * @example const { width, height, safe } = useFormat()
 */
export const useFormat = (): Format => useContext(FormatContext);

export const NarrationContext = createContext<readonly PlannedLine[]>([]);

/**
 * Narration lines of the current scene, with the time of every word in scene seconds.
 * Times are estimates until `ms voice` has produced the audio.
 * @capability audio
 * @example const { words } = useNarration()[0] ?? { words: [] }
 */
export const useNarration = (): readonly PlannedLine[] => useContext(NarrationContext);

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();

/** Time at which a word or phrase starts, or an error listing what is actually spoken. */
export const cueIn = (lines: readonly PlannedLine[], phrase: string, occurrence = 1): number => {
  const words = lines.flatMap((line) => line.words);
  const wanted = plain(phrase).split(" ");
  const spoken = words.map((word) => plain(word.text));
  let seen = 0;
  for (let index = 0; index + wanted.length <= spoken.length; index++) {
    if (!wanted.every((word, offset) => spoken[index + offset] === word)) continue;
    seen += 1;
    if (seen === occurrence) return words[index]?.start ?? 0;
  }
  throw new MotionStudioError(
    `Cue "${phrase}" (occurrence ${occurrence}) is not in this scene's narration: "${words.map(({ text }) => text).join(" ")}".`,
  );
};

/**
 * Seconds into the scene at which a word or phrase is spoken. Start animations from it, so they stay
 * in sync when the narration is recorded again or the voice changes.
 * @param occurrence which match to use when the phrase is spoken more than once. Default 1.
 * @capability audio
 * @preview captions
 * @example const at = useCue("gravity"); <Animate enter="pop" at={at}>...</Animate>
 */
export const useCue = (phrase: string, occurrence = 1): number =>
  cueIn(useNarration(), phrase, occurrence);
