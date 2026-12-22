import { useClock, useNarration, useStyle } from "@motionstudio/engine";

/** The spoken words, a short phrase at a time. What is still to come is dimmed. */
export const Spoken = ({ plate = 0 }: { /** Strength of a dark plate behind the words, for pictures full of print. */ plate?: number }) => {
  const time = useClock().time + 0.06;
  const { type } = useStyle();
  const pages = useNarration().flatMap((line) => {
    const phrases: (typeof line.words)[number][][] = [[]];
    for (const word of line.words) {
      phrases.at(-1)?.push(word);
      if (/[.,?]$/.test(word.text)) phrases.push([]);
    }
    return phrases.filter((phrase) => phrase.length > 0).flatMap((phrase) => {
      const size = Math.ceil(phrase.length / Math.ceil(phrase.length / 5));
      return Array.from({ length: Math.ceil(phrase.length / size) }, (_, i) => phrase.slice(i * size, (i + 1) * size));
    });
  });
  const page = pages[pages.findLastIndex((words) => (words[0]?.start ?? 99) <= time + 0.08)];
  if (!page || time > (page.at(-1)?.end ?? 0) + 0.3) return null;
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 1390, textAlign: "center", color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 700, fontSize: 70, lineHeight: 1.12, letterSpacing: "-0.02em", textShadow: "0 0 34px rgba(0,0,0,0.75), 0 3px 16px rgba(0,0,0,0.8), 0 1px 4px rgba(0,0,0,0.85)" }}>
      <span style={{ display: "inline-block", padding: "8px 30px 14px", background: `rgba(11,12,13,${0.86 * plate})` }}>{page.map((word, i) => <span key={i} style={{ opacity: word.start <= time ? 1 : 0.66 }}>{i > 0 ? " " : ""}{word.text}</span>)}</span>
    </div>
  );
};
