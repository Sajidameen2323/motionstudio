// No imports: the command-line tool loads this file directly, outside the bundler.

export interface SpokenWord {
  /** The word with its punctuation, as written. */
  text: string;
  /** Seconds. Relative to the recording in `voice.json`, to the scene in a planned line. */
  start: number;
  end: number;
}

/** A change of mouth shape, for lip sync. */
export interface MouthCue {
  /** Seconds. Relative to the recording in `voice.json`, to the scene in a planned line. */
  at: number;
  /** One of the engine's mouth shapes, for example "open" or "closed". */
  shape: string;
  /** How far the mouth opens, from 0 to 1, taken from the loudness of the audio. */
  open: number;
}

/** A stretch of sound between two pauses, in seconds. */
export type VoicedSpan = readonly [start: number, end: number];

/** Comfortable narration pace: about 155 words a minute. */
const WORDS_PER_SECOND = 2.6;

/** Words as spoken. A lone dash or bullet belongs to the word before it. */
export const wordsOf = (text: string): string[] => {
  const words: string[] = [];
  for (const token of text.trim().split(/\s+/).filter(Boolean)) {
    if (/[\p{L}\p{N}]/u.test(token) || words.length === 0) words.push(token);
    else words[words.length - 1] += ` ${token}`;
  }
  return words;
};

export const estimateSpeech = (text: string): number => wordsOf(text).length / WORDS_PER_SECOND;

/** Longer words take longer, but even the shortest take some time. */
const weight = (word: string) => word.replace(/[^\p{L}\p{N}]/gu, "").length + 2;

/** Lay words across spans in proportion to their length, never placing one in a pause. */
const spread = (words: readonly string[], spans: readonly VoicedSpan[]): SpokenWord[] => {
  const voiced = spans.reduce((sum, [start, end]) => sum + end - start, 0);
  const total = words.reduce((sum, word) => sum + weight(word), 0);
  const locate = (position: number, isEnd: boolean) => {
    let left = position;
    for (const [start, end] of spans) {
      const length = end - start;
      if (left < length - 1e-6 || (isEnd && left <= length + 1e-6)) return start + left;
      left -= length;
    }
    return spans.at(-1)?.[1] ?? 0;
  };
  let before = 0;
  return words.map((text) => {
    const from = (before / total) * voiced;
    before += weight(text);
    return { text, start: locate(from, false), end: locate((before / total) * voiced, true) };
  });
};

/**
 * Estimate when each word is spoken. If the pauses match the punctuation, every phrase is placed
 * between its own pauses, which keeps the error within a phrase.
 */
export const timeWords = (text: string, spans: readonly VoicedSpan[]): SpokenWord[] => {
  const words = wordsOf(text);
  const phrases: string[][] = [[]];
  words.forEach((word, index) => {
    phrases.at(-1)?.push(word);
    if (/[.,;:!?\u2026\u2013\u2014]["'\u201d\u2019)]*$/u.test(word) && index < words.length - 1) phrases.push([]);
  });
  if (phrases.length !== spans.length) return spread(words, spans);
  return phrases.flatMap((phrase, index) => spread(phrase, spans.slice(index, index + 1)));
};
