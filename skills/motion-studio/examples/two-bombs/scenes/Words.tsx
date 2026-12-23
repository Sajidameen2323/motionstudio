import { motionAt, useClock, useNarration, useStyle } from "@motionstudio/engine";
import type { ReactNode } from "react";

/** One word in each line that carries it. It is larger, and stays warm after it was spoken. */
const STRONG = new Set("survived bomb nagasaki hiroshima yamaguchi engineer up blast lives gone train whole third bandaged city believe explaining white again thousands both one world never".split(" "));
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");
type Word = ReturnType<typeof useNarration>[number]["words"][number];
/** Small words that belong to what follows, so that a group should not end on one. */
const LEADING = new Set("a an and as at but by for from his in is of on or that the to we with when have".split(" "));
const pagesOf = (words: readonly Word[]): Word[][] => {
  const phrases: Word[][] = [[]];
  for (const word of words) { phrases.at(-1)?.push(word); if (/[.,]$/.test(word.text)) phrases.push([]); }
  return phrases.flatMap((phrase) => {
    const pages: Word[][] = [];
    for (let rest = phrase; rest.length > 0;) {
      let size = Math.ceil(rest.length / Math.ceil(rest.length / 4));
      while (size > 1 && size < rest.length && LEADING.has(plain(rest[size - 1]?.text ?? ""))) size--;
      while (size > 1 && rest.slice(0, size).map((w) => w.text).join(" ").length > 21) size--;
      pages.push(rest.slice(0, size)); rest = rest.slice(size);
    }
    return pages;
  });
};
/** Reads as text on ash, sky and white alike. */
const SHADOW = "0 0 3px rgba(8,8,8,0.9), 0 2px 6px rgba(8,8,8,0.75), 0 0 34px rgba(8,8,8,0.75), 0 0 70px rgba(8,8,8,0.45)";

/** Everything that is said, one to four words at a time, in the lower middle and clear of the buttons on the right. */
export const Spoken = () => {
  const time = useClock().time + 0.05;
  const { type } = useStyle();
  const pages = useNarration().flatMap((line) => pagesOf(line.words));
  const current = pages.findLastIndex((page) => (page[0]?.start ?? 99) <= time);
  const page = pages[current];
  if (!page) return null;
  const next = pages[current + 1]?.[0]?.start ?? 99, end = page.at(-1)?.end ?? 0;
  if (time > Math.min(end + 0.55, next)) return null;
  const strong = page.findLastIndex((word) => STRONG.has(plain(word.text)));
  return (
    <div style={{ position: "absolute", left: 80, width: 862, top: 1420, transform: "translateY(-50%)", textAlign: "center", color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 74, lineHeight: 1.16, letterSpacing: "-0.018em", textShadow: SHADOW, opacity: 1 - motionAt(time, { from: 0, to: 1, at: end + 0.4, duration: 0.15 }) }}>
      {page.map((word, i) => {
        const now = word.start <= time && time < (page[i + 1]?.start ?? word.end), said = word.start <= time;
        const pop = said ? motionAt(time, { from: 0, to: 1, at: word.start, duration: 0.16 }) : 0;
        return (
          <span key={i}>
            {i > 0 ? " " : ""}
            <span style={{ display: "inline-block", fontSize: i === strong ? 92 : undefined, color: said && (now || i === strong) ? "#FFD08A" : undefined, opacity: said ? 1 : 0.6, transform: `translateY(${(1 - pop) * 8}px) scale(${0.96 + 0.04 * pop})` }}>{word.text}</span>
          </span>
        );
      })}
    </div>
  );
};

interface NoteProps { at: number; until: number; children: ReactNode; /** From the top. */ top?: number; size?: number; quick?: boolean }
/** A few words beside the story: dates, numbers, places. */
export const Note = ({ at, until, children, top = 330, size = 40, quick = false }: NoteProps) => {
  const { time } = useClock();
  const { type } = useStyle();
  const seen = motionAt(time, { from: 0, to: 1, at, duration: quick ? 0.12 : 0.35 }) * (1 - motionAt(time, { from: 0, to: 1, at: until - 0.2, duration: 0.2 }));
  if (seen <= 0) return null;
  const big = size >= 60;
  return <div style={{ position: "absolute", left: 80, width: 850, top, opacity: seen, transform: `translateY(${(1 - seen) * 10}px)`, color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: big ? 800 : 600, fontSize: size, lineHeight: 1.22, letterSpacing: big ? "-0.025em" : "0", textShadow: SHADOW }}>{children}</div>;
};
/** Says that the picture is not an old photograph. */
export const Mark = ({ at, until, children = "Animated reconstruction" }: { at: number; until: number; children?: ReactNode }) => <Note at={at} until={until} top={232} size={36}><span style={{ borderLeft: "4px solid #FFD08A", paddingLeft: 16 }}>{children}</span></Note>;
