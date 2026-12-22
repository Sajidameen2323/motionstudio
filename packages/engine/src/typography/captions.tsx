import { useClock } from "../core/hooks";
import { useStyle } from "../styles/context";
import { useFormat, useNarration } from "../timeline/context";
import type { SpokenWord } from "../timeline/speech";

export interface CaptionsProps {
  /** Most words shown at once. Default 4 in tall videos, 7 in others. */
  maxWords?: number;
  /** Vertical middle, in pixels from the top. Default: the bottom of the safe area. */
  y?: number;
  /** Font size in pixels of the video format. */
  size?: number;
  /** White words with a soft shadow and no box, for films. Default false. */
  bare?: boolean;
  /** Words that carry the story, in lower case. The last one in each group is larger and keeps the accent colour. Few are enough. */
  strong?: readonly string[];
}

/** Words that belong to what follows, so a group should not end on one. */
const LEADING = new Set("a an and as at but by for from his her i if in is it its my of on or our so that the their to we with you your".split(" "));

/** Reads on ash, sky and white alike. */
const SHADOW = "0 0 3px rgba(8,8,8,0.9), 0 2px 6px rgba(8,8,8,0.75), 0 0 34px rgba(8,8,8,0.75), 0 0 70px rgba(8,8,8,0.45)";
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Split a line into readable groups: at punctuation, or when a group is full. */
export const captionPages = (words: readonly SpokenWord[], maxWords: number): SpokenWord[][] => {
  const phrases: SpokenWord[][] = [[]];
  for (const word of words) {
    phrases.at(-1)?.push(word);
    if (/[.,;:!?\u2026\u2013\u2014]["'\u201d\u2019)]*$/u.test(word.text)) phrases.push([]);
  }
  return phrases.flatMap((phrase) => {
    const pages: SpokenWord[][] = [];
    for (let rest = phrase; rest.length > 0; ) {
      // Even groups, so a full one is not followed by a single leftover word.
      let size = Math.ceil(rest.length / Math.ceil(rest.length / maxWords));
      while (size > 1 && size < rest.length && LEADING.has(rest[size - 1]?.text.toLowerCase() ?? "")) size--;
      pages.push(rest.slice(0, size));
      rest = rest.slice(size);
    }
    return pages;
  });
};

/**
 * Captions for the scene's narration, with the word being spoken in the accent colour.
 * `captions: true` in `defineVideo` adds them to every scene.
 * @capability typography
 * @preview captions
 * @example <Captions bare strong={["bomb", "never"]} />
 */
export const Captions = ({ maxWords, y, size, bare = false, strong = [] }: CaptionsProps) => {
  const { palette, type, shape } = useStyle();
  const { width, height, safe } = useFormat();
  // Slightly early reads as in sync: late captions are noticed, early ones are not.
  const time = useClock().time + 0.05;
  const tall = height > width;
  const fontSize = size ?? Math.min(width, height) * (tall ? 0.062 : 0.044);
  const pages = useNarration().flatMap((line) => captionPages(line.words, maxWords ?? (tall ? 4 : 7)));
  const current = pages.findLastIndex((page) => (page[0]?.start ?? Infinity) <= time);
  const page = pages[current];
  // Held briefly after the last word, so it can be finished, but never through a long pause.
  if (!page || time > (page.at(-1)?.end ?? 0) + 0.45) return null;
  const key = page.findLastIndex((word) => strong.some((one) => plain(one) === plain(word.text)));
  return (
    <div
      style={{
        position: "absolute", left: safe.left, width: width - safe.left - safe.right,
        top: y ?? height - safe.bottom - fontSize * 0.8, transform: "translateY(-50%)", textAlign: "center",
      }}
    >
      <span
        style={{
          display: "inline-block", padding: "0.3em 0.7em",
          ...(bare ? { color: "#FFFFFF", textShadow: SHADOW } : { backgroundColor: palette.surface, color: palette.ink, borderRadius: shape.radius }),
          lineHeight: 1.25, fontSize,
          fontFamily: `"${type.body}"`, fontWeight: Math.min(900, type.bodyWeight + 200),
          ...(shape.outline > 0 && !bare ? { border: `${shape.outline * 0.7}px solid ${palette.ink}` } : {}),
        }}
      >
        {page.map((word, index) => (
          <span
            key={index}
            style={{
              color: word.start <= time && (index === key || time < (page[index + 1]?.start ?? word.end)) ? palette.accent : undefined,
              ...(index === key ? { fontSize: "1.22em", fontWeight: 900 } : {}),
            }}
          >
            {index > 0 ? " " : ""}
            {word.text}
          </span>
        ))}
      </span>
    </div>
  );
};
