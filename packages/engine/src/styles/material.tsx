import { createContext, useContext, useId, type ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { useClock } from "../core/hooks";
import { Grain, Vignette } from "../effects/film";
import { useFormat } from "../timeline/context";
import { tint } from "../core/color";
import { useStyle } from "./context";
import type { StyleDefinition } from "./types";

/** A piece inside another piece is made of the same material, so only the outermost one is treated. */
const InsidePiece = createContext(false);

const shadowOf = (palette: StyleDefinition["palette"], strength: number) =>
  `${palette.line ?? palette.ink}${Math.round(strength * 255).toString(16).padStart(2, "0")}`;

/** Shadow of one large sheet of scenery. A single one: the second costs much time and is not missed. */
export const sheetShadow = (palette: StyleDefinition["palette"]): string => `drop-shadow(3px -5px 6px ${shadowOf(palette, 0.34)})`;

/** Lit from the upper left, like a soft plastic toy. */
const puffy = (id: string, shadow: string) => (
  <filter id={id} filterUnits="userSpaceOnUse" x="-100%" y="-100%" width="300%" height="300%" colorInterpolationFilters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="9" result="height" />
    <feDiffuseLighting in="height" surfaceScale="9" diffuseConstant="1.15" lightingColor="#FFFFFF" result="light">
      <feDistantLight azimuth="235" elevation="58" />
    </feDiffuseLighting>
    <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="1.02" k2="0.06" result="shaded" />
    <feSpecularLighting in="height" surfaceScale="7" specularConstant="0.5" specularExponent="26" lightingColor="#FFFFFF" result="shine">
      <feDistantLight azimuth="235" elevation="52" />
    </feSpecularLighting>
    <feComposite in="shaded" in2="shine" operator="arithmetic" k2="1" k3="0.55" result="lit" />
    <feComposite in="lit" in2="SourceAlpha" operator="in" result="body" />
    <feDropShadow in="SourceAlpha" dx="10" dy="20" stdDeviation="16" floodColor={shadow} floodOpacity="0.28" result="shadow" />
    <feMerge><feMergeNode in="shadow" /><feMergeNode in="body" /></feMerge>
  </filter>
);

/** Given thickness down and to the right. Each step doubles it, so four copies make fifteen. */
const block = (id: string) => (
  <filter id={id} filterUnits="userSpaceOnUse" x="-100%" y="-100%" width="300%" height="300%" colorInterpolationFilters="sRGB">
    <feColorMatrix in="SourceGraphic" values="0.5 0 0 0 0.02  0 0.5 0 0 0.02  0 0 0.6 0 0.06  0 0 0 1 0" result="s0" />
    {[1, 2, 4, 8].flatMap((step, i) => [
      <feOffset key={`o${step}`} in={`s${i}`} dx={step} dy={step * 0.58} result={`o${i}`} />,
      <feMerge key={`m${step}`} result={`s${i + 1}`}><feMergeNode in={`o${i}`} /><feMergeNode in={`s${i}`} /></feMerge>,
    ])}
    <feMerge><feMergeNode in="s4" /><feMergeNode in="SourceGraphic" /></feMerge>
  </filter>
);

export interface PieceProps {
  children?: ReactNode;
}

/**
 * Makes a drawing out of the style's material: a sheet of paper with a shadow, soft plastic, or a
 * thick block. `Animate`, `Character`, the charts and `Environment` do this themselves, so use it
 * only for your own still drawings. In a flat style it changes nothing. Use inside a `Stage`.
 * @capability styles
 * @preview styles
 * @example <Piece><circle cx={960} cy={540} r={200} fill={palette.accent} /></Piece>
 */
export const Piece = ({ children }: PieceProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { medium: { relief }, palette } = useStyle();
  const inside = useContext(InsidePiece);
  if (relief === "flat" || inside) return <>{children}</>;
  const content = <InsidePiece.Provider value={true}>{children}</InsidePiece.Provider>;
  if (relief === "cutout") {
    return <g style={{ filter: `drop-shadow(2px 3px 1.5px ${shadowOf(palette, 0.4)}) drop-shadow(6px 12px 9px ${shadowOf(palette, 0.26)})` }}>{content}</g>;
  }
  return (
    <>
      {relief === "puffy" ? puffy(id, palette.line ?? palette.ink) : block(id)}
      <g filter={`url(#${id})`}>{content}</g>
    </>
  );
};

/** The same material for headlines, which are HTML. Sizes are in em, so they suit any text. */
export const letterShadow = (relief: StyleDefinition["medium"]["relief"], shadow: string, color: string): string | undefined =>
  ({
    flat: undefined,
    cutout: `0.015em 0.025em 0.015em ${shadow}66, 0.04em 0.08em 0.07em ${shadow}40`,
    puffy: `-0.012em -0.016em 0.01em ${tint(color, "#FFFFFF", 0.45)}, 0.06em 0.1em 0.12em ${shadow}40`,
    block: Array.from({ length: 8 }, (_, i) => `${(i + 1) * 0.009}em ${(i + 1) * 0.0055}em 0 ${tint(color, shadow, 0.55)}`).join(", "),
  })[relief];

const svg = (content: string, size: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${content}</svg>`)}")`;
const noise = (frequency: string, octaves: number, matrix: string) =>
  `<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="${octaves}" seed="11" stitchTiles="stitch"/><feColorMatrix values="${matrix}"/></filter><rect width="100%" height="100%" filter="url(#n)"/>`;

/** Fibres and soft lumps, dark on transparent. */
const fibres = svg(noise("0.16 0.05", 4, "0 0 0 0 0.25  0 0 0 0 0.17  0 0 0 0 0.1  1.5 0 0 0 -0.6"), 640);
/** What is left after wiping a board. */
const smudges = svg(noise("0.0035 0.011", 3, "0 0 0 0 0.35  0 0 0 0 0.45  0 0 0 0 0.55  1.2 0 0 0 -0.52"), 1400);

const Texture = () => {
  const { medium: { texture }, palette } = useStyle();
  if (texture === "paper") {
    return (
      <>
        <AbsoluteFill style={{ backgroundImage: fibres, opacity: 0.13, mixBlendMode: "multiply" }} />
        <Grain strength={0.28} rate={0} />
      </>
    );
  }
  if (texture === "board") {
    return (
      <>
        <AbsoluteFill style={{ backgroundImage: smudges, opacity: 0.12, mixBlendMode: "multiply" }} />
        <AbsoluteFill style={{ background: "linear-gradient(115deg, #7c93a52e 0%, #ffffff00 22%, #ffffff00 74%, #7c93a540 100%)", mixBlendMode: "multiply" }} />
      </>
    );
  }
  if (texture === "film") {
    return (
      <>
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 90% at 78% 8%, ${palette.accent} 0%, transparent 70%)`, mixBlendMode: "soft-light", opacity: 0.75 }} />
        <AbsoluteFill style={{ background: `linear-gradient(0deg, ${palette.background} 0%, transparent 45%)`, mixBlendMode: "multiply", opacity: 0.3 }} />
        <Vignette strength={0.5} />
        <Grain strength={0.2} />
      </>
    );
  }
  return null;
};

export interface TreatmentProps {
  children?: ReactNode;
}

/**
 * Finishes a whole scene in the style's medium: hand-drawn lines, paper, whiteboard or film.
 * `defineVideo` adds it to every scene. Use it yourself only next to a `StyleProvider`.
 * @capability styles
 * @preview styles
 * @example <StyleProvider style="whiteboard"><Treatment><Panel /></Treatment></StyleProvider>
 */
export const Treatment = ({ children }: TreatmentProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { time } = useClock();
  const { width, height } = useFormat();
  const { medium: { line, texture }, palette } = useStyle();
  if (line === "clean" && texture === "none") return <>{children}</>;
  // The drawing is traced again six times a second, as if by hand. Three tracings are enough.
  const tracing = Math.floor(time * 6 + 1e-6) % 3;
  const wobble = Math.min(width, height) / 170;
  return (
    <AbsoluteFill style={{ backgroundColor: palette.background, isolation: "isolate" }}>
      {line === "hand" ? (
        <>
          <svg width={0} height={0} style={{ position: "absolute" }}>
            <filter id={id} filterUnits="userSpaceOnUse" x={0} y={0} width={width} height={height} colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="2" seed={tracing + 3} result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale={wobble} xChannelSelector="R" yChannelSelector="G" />
              <feGaussianBlur stdDeviation={wobble * 0.11} />
            </filter>
          </svg>
          {/* Slightly enlarged, so that the uneven edge stays outside the frame. */}
          <AbsoluteFill style={{ filter: `url(#${id})` }}><AbsoluteFill style={{ transform: "scale(1.008)" }}>{children}</AbsoluteFill></AbsoluteFill>
        </>
      ) : children}
      <AbsoluteFill style={{ pointerEvents: "none" }}><Texture /></AbsoluteFill>
    </AbsoluteFill>
  );
};
