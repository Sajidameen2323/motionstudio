import { phonemize } from "phonemizer";
import type { AccentName } from "../../../engine/src/timeline/plan.ts";
import { UserError } from "../paths.ts";

interface Accent {
  /** Pronunciation the phonemes start from. */
  language: string;
  /** Sound changes on top, in order. */
  changes: readonly (readonly [RegExp, string])[];
}

/**
 * Accents for the local voice, as everyday pronunciation, not a parody. Each is one common way of
 * speaking, not how everyone from there sounds.
 */
const ACCENTS: Record<AccentName, Accent> = {
  // eSpeak has this one. The voice model has no ʉ, and tapping the r is what carries the accent.
  scottish: {
    language: "en-gb-scotland",
    changes: [[/ʉ/g, "u"], [/ɜ(?=\s|$)/g, "əɾ"], [/[ɹr]/g, "ɾ"]],
  },
  // Received Pronunciation: the classic upper-class English accent.
  "english-upper": { language: "en-gb-x-rp", changes: [] },
  // Full, even vowels without glides, and t and d for the two th sounds.
  nigerian: {
    language: "en",
    changes: [
      [/eɪ/g, "e"], [/əʊ/g, "o"], [/θ/g, "t"], [/ð/g, "d"], [/ɜː/g, "ɛ"], [/eə/g, "ɛ"], [/ɪə/g, "ia"],
      [/ʌ/g, "ɔ"], [/ɐ/g, "a"], [/ə(?=\s|$)/g, "a"], [/ɪ/g, "i"], [/ʊ/g, "u"], [/([iuɔɑ])ː/g, "$1"], [/[ɹr]/g, "ɾ"],
    ],
  },
  // Light features only: -in' for unstressed -ing, softer final r, and a flatter "i" before voiced sounds.
  "african-american": {
    language: "en-us",
    changes: [[/(?<!ˈ)ɪŋ(?=\s|$)/g, "ɪn"], [/ɚ(?=\s|$)/g, "ə"], [/aɪ(?=[mnvzdl]|\s|$)/g, "aː"]],
  },
  // Of the American South: a long, flat "i", "pen" like "pin", and -in' for unstressed -ing.
  southern: {
    language: "en-us",
    changes: [[/(?<!ˈ)ɪŋ(?=\s|$)/g, "ɪn"], [/ɛ(?=[mn])/g, "ɪ"], [/aɪ(?=[mnvzdlbɡ]|\s|$)/g, "aː"]],
  },
  // The long vowels start lower and further back. "i" goes first, or "day" would change twice.
  australian: { language: "en-gb", changes: [[/aɪ/g, "ɒɪ"], [/eɪ/g, "æɪ"], [/əʊ/g, "ɐʊ"], [/aʊ/g, "æʊ"], [/ɑː/g, "aː"]] },
  // v for w, s and z for the two th sounds, and hard last consonants.
  german: {
    language: "en-gb",
    changes: [
      [/v(?=\s|$)/g, "f"], [/w/g, "v"], [/θ/g, "s"], [/ð/g, "z"], [/z(?=\s|$)/g, "s"], [/d(?=\s|$)/g, "t"], [/ɡ(?=\s|$)/g, "k"], [/b(?=\s|$)/g, "p"],
      [/əʊ/g, "oː"], [/eɪ/g, "eː"], [/æ/g, "ɛ"],
    ],
  },
};

/** The sounds of a sentence in an accent, with its punctuation kept for the rhythm. */
export const pronounce = async (text: string, accent: AccentName): Promise<string> => {
  if (!Object.hasOwn(ACCENTS, accent)) {
    throw new UserError(`Unknown accent "${accent}". Valid: ${Object.keys(ACCENTS).join(", ")}.`);
  }
  const { language, changes } = ACCENTS[accent];
  const parts = await Promise.all(
    text.replace(/[‘’]/g, "'").split(/([,.!?;:…—]+\s*)/).map(async (part, index) => {
      if (index % 2 === 1 || part.trim() === "") return part;
      const sounds = (await phonemize(part, language)).join(" ");
      return changes.reduce((result, [from, to]) => result.replace(from, to), sounds);
    }),
  );
  return parts.join("").trim();
};
