import { motionAt, screenPointAt, useClock, useFormat, useNarration, useStyle, type Shot3D } from "@motionstudio/engine";
import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { at } from "./Relief";

const SHADOW = "0 3px 22px rgba(0,10,20,0.75), 0 1px 4px rgba(0,10,20,0.6)";

/** The spoken words, plainly set. What is still to come is dimmed, so the eye follows the voice. */
export const Spoken = ({ gold = [] }: { gold?: readonly string[] }) => {
  const time = useClock().time + 0.06;
  const { type, palette } = useStyle();
  const pages = useNarration().flatMap((line) => {
    const phrases: (typeof line.words)[number][][] = [[]];
    for (const word of line.words) {
      phrases.at(-1)?.push(word);
      if (/[.,:]$/.test(word.text)) phrases.push([]);
    }
    // Long phrases in even parts, so that no single word is left over.
    return phrases.filter((phrase) => phrase.length > 0).flatMap((phrase) => {
      const size = Math.ceil(phrase.length / Math.ceil(phrase.length / 5));
      return Array.from({ length: Math.ceil(phrase.length / size) }, (_, i) => phrase.slice(i * size, (i + 1) * size));
    });
  });
  const now = pages.findLastIndex((page) => (page[0]?.start ?? 99) <= time + 0.08);
  const page = pages[now];
  if (!page || time > (page.at(-1)?.end ?? 0) + 0.3) return null;
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 1300, textAlign: "center", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 76, lineHeight: 1.12, letterSpacing: "-0.02em", textShadow: SHADOW }}>
      {page.map((word, i) => (
        <span key={i} style={{ color: gold.includes(word.text.toLowerCase().replace(/[.,:]/g, "")) ? palette.accent : "#FFFFFF", opacity: word.start <= time ? 1 : 0.34 }}>{i > 0 ? " " : ""}{word.text}</span>
      ))}
    </div>
  );
};

/** Darker edges, and darker below the words. */
export const Frame = ({ children }: { children?: ReactNode }) => (
  <AbsoluteFill>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 120% 95% at 50% 46%, transparent 35%, rgba(2,8,16,0.14) 62%, rgba(2,8,16,0.5) 100%), linear-gradient(0deg, rgba(2,8,16,0.62) 0%, rgba(2,8,16,0.25) 32%, transparent 48%)" }} />
    {children}
  </AbsoluteFill>
);

/** How visible something is that comes at `from` and is gone at `to`. */
export const shown = (time: number, from: number, to: number) =>
  motionAt(time, { from: 0, to: 1, at: from, duration: 0.3 }) * (1 - motionAt(time, { from: 0, to: 1, at: to - 0.25, duration: 0.25 }));

/** Where a place on the map is in the frame, lifted `metres` above the sea and lowered by the curve of the planet, as the shaders do it. */
export const placeInFrame = (time: number, shots: readonly Shot3D[], eye: readonly [number, number, number], exaggeration: number, lon: number, lat: number, metres: number, frame: { width: number; height: number }) => {
  const [x, z] = at(lon, lat);
  const { x: left, y: top } = screenPointAt(time, shots, [x, (metres * exaggeration) / 111_000 - ((x - eye[0]) ** 2 + (z - eye[2]) ** 2) / 150, z], frame);
  return { x: left, y: top };
};

/** A name on the map, letterspaced like on an atlas. */
export const Name = ({ children, x, y, opacity, size = 30, line = 0 }: { children: string; x: number; y: number; opacity: number; size?: number; line?: number }) => {
  const { type } = useStyle();
  return opacity <= 0 ? null : (
    <div style={{ position: "absolute", left: x, top: y - line, transform: "translate(-50%, -100%)", opacity, textAlign: "center", color: "#FFFFFF", fontFamily: `"${type.body}"`, fontWeight: 700, fontSize: size, letterSpacing: "0.24em", whiteSpace: "nowrap", textShadow: SHADOW }}>
      {children}
      {line > 0 ? <div style={{ position: "absolute", left: "50%", top: "110%", width: 3, height: line - 8, background: "linear-gradient(#FFFFFF, rgba(255,255,255,0.2))" }} /> : null}
    </div>
  );
};

/** The one number that matters now, large, with what it means. */
export const Figure = ({ value, unit, note, opacity }: { value: string; unit?: string; note: string; opacity: number }) => {
  const { type } = useStyle();
  const { width } = useFormat();
  return opacity <= 0 ? null : (
    <div style={{ position: "absolute", left: 0, width, top: 265, textAlign: "center", opacity, color: "#FFFFFF", fontFamily: `"${type.display}"`, textShadow: SHADOW }}>
      <div style={{ fontWeight: 800, fontSize: 190, lineHeight: 0.95, letterSpacing: "-0.045em", fontVariantNumeric: "tabular-nums" }}>{value}{unit ? <span style={{ fontSize: 92, letterSpacing: "-0.02em" }}> {unit}</span> : null}</div>
      <div style={{ fontWeight: 600, fontSize: 40, marginTop: 14, opacity: 0.92 }}>{note}</div>
    </div>
  );
};

/** What the picture is, honestly, small. */
export const Source = ({ opacity, children }: { opacity: number; children: string }) => {
  const { type } = useStyle();
  return <div style={{ position: "absolute", left: 60, right: 60, top: 1520, textAlign: "center", whiteSpace: "pre-line", opacity: opacity * 0.85, color: "#FFFFFF", fontFamily: `"${type.body}"`, fontWeight: 500, fontSize: 27, lineHeight: 1.3, textShadow: SHADOW }}>{children}</div>;
};
