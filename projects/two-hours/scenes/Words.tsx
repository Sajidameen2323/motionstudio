import { motionAt, useClock, useNarration, useStyle } from "@motionstudio/engine";
import type { ReactNode } from "react";

export const SHADOW = "0 3px 22px rgba(0,10,20,0.75), 0 1px 4px rgba(0,10,20,0.6)";
export const shown = (time: number, from: number, to: number) => motionAt(time, { from: 0, to: 1, at: from, duration: 0.35 }) * (1 - motionAt(time, { from: 0, to: 1, at: to - 0.3, duration: 0.3 }));

/** The spoken words, plainly set. What is still to come is dimmed. */
export const Spoken = ({ gold = [] }: { gold?: readonly string[] }) => {
  const time = useClock().time + 0.06;
  const { type, palette } = useStyle();
  const pages = useNarration().flatMap((line) => {
    const phrases: (typeof line.words)[number][][] = [[]];
    for (const word of line.words) { phrases.at(-1)?.push(word); if (/[.,:]$/.test(word.text)) phrases.push([]); }
    return phrases.filter((phrase) => phrase.length > 0).flatMap((phrase) => {
      const size = Math.ceil(phrase.length / Math.ceil(phrase.length / 5));
      return Array.from({ length: Math.ceil(phrase.length / size) }, (_, i) => phrase.slice(i * size, (i + 1) * size));
    });
  });
  const page = pages[pages.findLastIndex((p) => (p[0]?.start ?? 99) <= time + 0.08)];
  if (!page || time > (page.at(-1)?.end ?? 0) + 0.3) return null;
  return (
    <div style={{ position: "absolute", left: 90, right: 120, top: 1270, textAlign: "center", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 72, lineHeight: 1.12, letterSpacing: "-0.02em", textShadow: SHADOW }}>
      {page.map((word, i) => <span key={i} style={{ color: gold.includes(word.text.toLowerCase().replace(/[.,:]/g, "")) ? palette.accent : "#FFFFFF", opacity: word.start <= time ? 1 : 0.34 }}>{i > 0 ? " " : ""}{word.text}</span>)}
    </div>
  );
};

/** Darker at the top and below the words, so that both can be read. */
export const Veil = () => <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(2,8,16,0.42) 0%, transparent 30%, transparent 52%, rgba(2,8,16,0.5) 78%, rgba(2,8,16,0.62) 100%)" }} />;

/** What the picture is, honestly, small. */
export const Note = ({ children, opacity = 1 }: { children: ReactNode; opacity?: number }) => {
  const { type } = useStyle();
  return <div style={{ position: "absolute", left: 90, right: 120, top: 1470, textAlign: "center", opacity: opacity * 0.9, color: "#FFFFFF", fontFamily: `"${type.body}"`, fontWeight: 500, fontSize: 30, textShadow: SHADOW }}>{children}</div>;
};

/** The time that is left before the wave arrives. */
export const TimeLeft = ({ minutes, opacity, small = false }: { minutes: number; opacity: number; small?: boolean }) => {
  const { type } = useStyle(), left = Math.max(0, Math.round(minutes));
  return opacity <= 0 ? null : (
    <div style={{ position: "absolute", left: 0, right: 0, top: small ? 222 : 250, textAlign: "center", opacity, color: "#FFFFFF", fontFamily: `"${type.display}"`, textShadow: SHADOW }}>
      <div style={{ fontWeight: 800, fontSize: small ? 132 : 190, lineHeight: 0.95, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</div>
      <div style={{ fontWeight: 600, fontSize: small ? 34 : 40, marginTop: small ? 6 : 14, opacity: 0.92 }}>hours to Sri Lanka</div>
    </div>
  );
};

export const PlaceAndDate = ({ opacity }: { opacity: number }) => {
  const { type } = useStyle();
  return opacity <= 0 ? null : (
    <div style={{ position: "absolute", left: 0, right: 0, top: 270, textAlign: "center", opacity, color: "#FFFFFF", fontFamily: `"${type.display}"`, textShadow: SHADOW }}>
      <div style={{ fontWeight: 800, fontSize: 104, letterSpacing: "-0.03em" }}>Sri Lanka</div>
      <div style={{ fontWeight: 600, fontSize: 46, marginTop: 6 }}>26 December 2004</div>
    </div>
  );
};

/** A name on the map. */
export const Name = ({ children, x, y }: { children: string; x: number; y: number }) => {
  const { type } = useStyle();
  return <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, -100%)", color: "#FFFFFF", fontFamily: `"${type.body}"`, fontWeight: 700, fontSize: 34, letterSpacing: "0.2em", whiteSpace: "nowrap", textShadow: SHADOW }}>{children}</div>;
};
