import { extendCharacter } from "@motionstudio/engine";

/** A hero for this story only. Characters for several videos live in the `cast` folder. */
export const kit = extendCharacter("juno", {
  id: "kit", hair: "curls",
  colors: { skin: "#7A4630", hair: "#4A2C3A", top: "#F0B23A", trim: "#FFE9B0", bottom: "#23648C", shoes: "#B5432C" },
  proportions: { head: 1.05, bodyWidth: 0.86, bodyHeight: 0.78, legs: 0.8, arms: 0.9 },
  face: { eyes: 1.12, freckles: false }, outfit: { pattern: "plain", collar: "crew", pencil: false },
});
