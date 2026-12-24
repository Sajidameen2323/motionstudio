import bigShoulders from "@fontsource-variable/big-shoulders/files/big-shoulders-latin-wght-normal.woff2";
import bricolage from "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2";
import figtree from "@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2";
import fredoka from "@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2";
import grandstander from "@fontsource-variable/grandstander/files/grandstander-latin-wght-normal.woff2";
import lexend from "@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2";
import libreFranklin from "@fontsource-variable/libre-franklin/files/libre-franklin-latin-wght-normal.woff2";
import literata from "@fontsource-variable/literata/files/literata-latin-wght-normal.woff2";
import nunito from "@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2";
import shantell from "@fontsource-variable/shantell-sans/files/shantell-sans-latin-wght-normal.woff2";
import syne from "@fontsource-variable/syne/files/syne-latin-wght-normal.woff2";
import unbounded from "@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2";
import marcellus from "@fontsource/marcellus/files/marcellus-latin-400-normal.woff2";
import { pick } from "../core/errors";
import type { StyleDefinition, StyleOverrides } from "./types";

const faces = {
  "Big Shoulders": { url: bigShoulders, weight: "100 900" },
  "Bricolage Grotesque": { url: bricolage, weight: "200 800" },
  Figtree: { url: figtree, weight: "300 900" },
  Fredoka: { url: fredoka, weight: "300 700" },
  Grandstander: { url: grandstander, weight: "100 900" },
  Lexend: { url: lexend, weight: "100 900" },
  "Libre Franklin": { url: libreFranklin, weight: "100 900" },
  Literata: { url: literata, weight: "200 900" },
  Marcellus: { url: marcellus, weight: "400" },
  Nunito: { url: nunito, weight: "200 1000" },
  "Shantell Sans": { url: shantell, weight: "300 800" },
  Syne: { url: syne, weight: "400 800" },
  Unbounded: { url: unbounded, weight: "200 900" },
};
type Family = keyof typeof faces;

const type = (
  display: Family, displayWeight: number, body: Family, bodyWeight: number, tracking: number, leading: number,
): StyleDefinition["type"] => ({
  display, body, displayWeight, bodyWeight, tracking, leading,
  fonts: [...new Set([display, body])].map((family) => ({ family, ...faces[family] })),
});

const flat: Pick<StyleDefinition, "medium" | "scenery" | "backdrop"> = {
  medium: { line: "clean", relief: "flat", texture: "none", rate: 0 },
  scenery: { shade: "#FFFFFF", amount: 0 },
  backdrop: null,
};

const minimalVector: StyleDefinition = {
  ...flat,
  id: "minimal-vector",
  description: "Flat shapes, generous space, one accent. Calm explainers and product stories.",
  palette: {
    background: "#E9EEF0", surface: "#FFFFFF", ink: "#12303B", muted: "#7D959E", accent: "#F2542D",
    series: ["#0E9594", "#F2B134", "#5B6BD6", "#9DB8BF"],
  },
  type: type("Bricolage Grotesque", 700, "Figtree", 500, -0.03, 1),
  shape: { outline: 0, radius: 12 },
  motion: { tempo: 1, ease: "enter" },
  transition: { type: "cut", duration: "medium" },
};

const cartoon: StyleDefinition = {
  ...flat,
  id: "cartoon",
  description: "Thick outlines, saturated colour, elastic motion. Comedy and character stories.",
  palette: {
    background: "#FFD23F", surface: "#FFF8E7", ink: "#2B1B3D", muted: "#8A6F5A", accent: "#EE4266",
    series: ["#3BCEAC", "#0EAD69", "#540D6E", "#FF8C42"],
  },
  type: type("Fredoka", 700, "Nunito", 700, -0.01, 0.95),
  shape: { outline: 8, radius: 28 },
  motion: { tempo: 1.3, ease: "overshoot" },
  transition: { type: "cut", duration: "fast" },
};

const motionGraphics: StyleDefinition = {
  ...flat,
  id: "motion-graphics",
  description: "Bold shapes on strong blue, quick precise moves. Launches, adverts and channel openers.",
  palette: {
    background: "#1D2BE0", surface: "#0D1580", ink: "#FFFFFF", muted: "#A9B2FF", accent: "#FFE14D",
    series: ["#FF6B4A", "#59E0BC", "#B58CFF", "#FF9FD0"], line: "#0A0F4F",
  },
  type: type("Syne", 800, "Figtree", 600, -0.03, 0.98),
  shape: { outline: 0, radius: 0 },
  motion: { tempo: 1.25, ease: "snap" },
  transition: { type: "sweep", duration: "medium" },
  scenery: { shade: "#1D2BE0", amount: 0.45 },
  backdrop: { pattern: "bands", strength: 0.28 },
};

const motion3d: StyleDefinition = {
  ...flat,
  id: "3d-motion",
  description: "Soft plastic shapes with light and shadow. Products and playful titles. Add `Scene3D` for real depth.",
  palette: {
    background: "#A9DDF0", surface: "#E9F8FD", ink: "#17384F", muted: "#4F7C92", accent: "#FF5A43",
    series: ["#1E9FB8", "#FFBE3D", "#7A63E8", "#F58BB0"],
  },
  type: type("Unbounded", 700, "Lexend", 400, -0.03, 1.05),
  shape: { outline: 0, radius: 36 },
  motion: { tempo: 1, ease: "overshoot" },
  transition: { type: "zoom", duration: "medium" },
  medium: { line: "clean", relief: "puffy", texture: "none", rate: 0 },
  backdrop: { pattern: "spot", strength: 0.85 },
};

const whiteboard: StyleDefinition = {
  ...flat,
  id: "whiteboard",
  description: "Marker on a white board, drawn while you watch. Lessons and how things work.",
  palette: {
    background: "#FAFCFC", surface: "#EAF1F4", ink: "#22303A", muted: "#72838F", accent: "#D6322A",
    series: ["#1F6FD0", "#E8831A", "#7A3DB8", "#1F9350"],
  },
  type: type("Shantell Sans", 700, "Shantell Sans", 500, -0.01, 1.05),
  shape: { outline: 7, radius: 22 },
  motion: { tempo: 0.95, ease: "move" },
  transition: { type: "push", duration: "medium" },
  medium: { line: "hand", relief: "flat", texture: "board", rate: 0 },
  scenery: { shade: "#FAFCFC", amount: 0.62 },
};

const paperCutout: StyleDefinition = {
  ...flat,
  id: "paper-cutout",
  description: "Cut paper with shadows, moved by hand twelve times a second. Children's stories and crafts.",
  palette: {
    background: "#EBCF9F", surface: "#FFF7E6", ink: "#3A261A", muted: "#8C6C4C", accent: "#CF3F2B",
    series: ["#15808A", "#E39A2C", "#B85C86", "#6F8F3A"],
  },
  type: type("Grandstander", 800, "Grandstander", 600, -0.02, 1),
  shape: { outline: 0, radius: 6 },
  motion: { tempo: 1, ease: "overshoot" },
  transition: { type: "push", duration: "medium" },
  medium: { line: "clean", relief: "cutout", texture: "paper", rate: 12 },
  scenery: { shade: "#EBCF9F", amount: 0.16 },
};

const isometric: StyleDefinition = {
  ...flat,
  id: "isometric",
  description: "Solid blocks on a slanted grid. Systems, cities, technology and how parts connect. Build with `IsoScene`.",
  palette: {
    background: "#22305F", surface: "#33457F", ink: "#EDF2FF", muted: "#93A3D6", accent: "#FF8A3D",
    series: ["#2FC3D4", "#F5C542", "#9A86FF", "#4FCB86"], line: "#121B3B",
  },
  type: type("Lexend", 700, "Lexend", 400, -0.03, 1.02),
  shape: { outline: 0, radius: 4 },
  motion: { tempo: 1.05, ease: "enter" },
  transition: { type: "push", duration: "medium" },
  medium: { line: "clean", relief: "block", texture: "none", rate: 0 },
  scenery: { shade: "#22305F", amount: 0.4 },
  backdrop: { pattern: "isometric", strength: 0.22 },
};

const cinematic: StyleDefinition = {
  ...flat,
  id: "cinematic",
  description: "Low light, warm glow, film grain, slow moves. Trailers, history and serious stories.",
  palette: {
    background: "#12262D", surface: "#1D3A42", ink: "#F7E9CF", muted: "#9CAA9F", accent: "#F0A23B",
    series: ["#3E9C93", "#D7623C", "#8C79C9", "#B7BE93"], line: "#081317",
  },
  type: type("Marcellus", 400, "Literata", 400, 0.02, 1.08),
  shape: { outline: 0, radius: 2 },
  motion: { tempo: 0.75, ease: "glide" },
  transition: { type: "fade", duration: "slow" },
  medium: { line: "clean", relief: "flat", texture: "film", rate: 0 },
  scenery: { shade: "#173540", amount: 0.5 },
  backdrop: { pattern: "spot", strength: 0.3 },
};

const infographic: StyleDefinition = {
  ...flat,
  id: "infographic",
  description: "Newspaper graphics: clear type, quiet background, the data is the loudest thing. Facts and reports.",
  palette: {
    background: "#FBE9DC", surface: "#FFF8F2", ink: "#1E1A2B", muted: "#80717A", accent: "#B0123F",
    series: ["#1F6FB5", "#CF8A12", "#0F9178", "#8B5FBF"],
  },
  type: type("Libre Franklin", 800, "Libre Franklin", 500, -0.025, 1),
  shape: { outline: 0, radius: 4 },
  motion: { tempo: 1.05, ease: "enter" },
  transition: { type: "cut", duration: "medium" },
  scenery: { shade: "#FBE9DC", amount: 0.5 },
};

const kinetic: StyleDefinition = {
  ...flat,
  id: "kinetic",
  description: "The words are the picture: huge condensed letters, hard moves, few colours. Build with `BigWords`.",
  palette: {
    background: "#FF4A1C", surface: "#FFF4EA", ink: "#170A06", muted: "#8E2409", accent: "#FFF4EA",
    series: ["#FFC81F", "#7A1406", "#FFB59E", "#3A120A"],
  },
  type: type("Big Shoulders", 900, "Big Shoulders", 700, -0.015, 0.9),
  shape: { outline: 0, radius: 0 },
  motion: { tempo: 1.5, ease: "snap" },
  transition: { type: "cut", duration: "fast" },
  scenery: { shade: "#FF4A1C", amount: 0.7 },
};

const anime: StyleDefinition = {
  ...flat,
  id: "anime",
  description: "Ink lines, hard shadows, glowing edges on night colours. Game lore, legends and fights. Build with `AnimePortrait`, `Cel` and `AnimeSky`.",
  palette: {
    background: "#15122A", surface: "#262044", ink: "#FFF1DC", muted: "#A79BC2", accent: "#F0382B",
    series: ["#F2A03D", "#4FB3C8", "#B98AE8", "#D9C7A0"], line: "#0C0914",
  },
  type: type("Literata", 800, "Figtree", 600, -0.01, 1),
  shape: { outline: 5, radius: 2 },
  motion: { tempo: 1.2, ease: "snap" },
  transition: { type: "cut", duration: "fast" },
  scenery: { shade: "#2A1F4A", amount: 0.4 },
  backdrop: { pattern: "spot", strength: 0.3 },
};

/**
 * Built-in styles. Each one sets colours, fonts, shapes, speed, the way scenes change, and the
 * medium everything is made of, so the same scene looks and moves differently in each.
 * @capability styles
 * @preview styles
 * @example defineVideo({ style: "paper-cutout", ... })
 */
export const styles = {
  "minimal-vector": minimalVector,
  cartoon,
  "motion-graphics": motionGraphics,
  "3d-motion": motion3d,
  whiteboard,
  "paper-cutout": paperCutout,
  isometric,
  cinematic,
  infographic,
  kinetic,
  anime,
} satisfies Record<string, StyleDefinition>;

export type StyleName = keyof typeof styles;

/** Accepts a built-in name or a complete custom style. */
export const resolveStyle = (style: StyleName | StyleDefinition): StyleDefinition =>
  typeof style === "string" ? pick<StyleDefinition>(styles, style, "style") : style;

/**
 * Make a new style from an existing one, replacing only the fields you name.
 * Layer it to combine styles: start from one and take sections from another.
 * @capability styles
 * @example const night = extendStyle("cartoon", { id: "cartoon-night", palette: { background: "#1B1035", ink: "#FFF8E7" } })
 */
export const extendStyle = (
  base: StyleName | StyleDefinition,
  overrides: StyleOverrides,
): StyleDefinition => {
  const source = resolveStyle(base);
  return {
    id: overrides.id ?? source.id,
    description: overrides.description ?? source.description,
    palette: { ...source.palette, ...overrides.palette },
    type: { ...source.type, ...overrides.type },
    shape: { ...source.shape, ...overrides.shape },
    motion: { ...source.motion, ...overrides.motion },
    transition: { ...source.transition, ...overrides.transition },
    medium: { ...source.medium, ...overrides.medium },
    scenery: { ...source.scenery, ...overrides.scenery },
    backdrop: overrides.backdrop === undefined ? source.backdrop : overrides.backdrop,
  };
};
