import { extendCharacter } from "@motionstudio/engine";

/** A hero for this story only. Characters for several videos live in the `cast` folder. */
export const kit = extendCharacter("arun", {
  id: "kit", hair: "curls",
  colors: { skin: "#7A4630", hair: "#4A2C3A", top: "#F0B23A", trim: "#FFE9B0", bottom: "#23648C", shoes: "#B5432C" },
  proportions: { head: 0.74, headHeight: 1, bodyWidth: 0.74, bodyHeight: 0.8, legs: 1.45, arms: 0.95, limbs: 0.78 },
  face: { eyes: 1.12, nose: "button" }, outfit: { sleeves: "long" },
});
