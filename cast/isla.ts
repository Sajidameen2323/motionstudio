import { extendCharacter } from "@motionstudio/engine";

/** Isla, from Aberdeen. Fixes ship engines. Dry, direct, and sure that most things need a thump. */
export const isla = extendCharacter("juno", {
  id: "isla",
  description: "Scottish ship engineer: dry, practical and impossible to impress.",
  voice: { like: "cast/voices/isla.wav", kokoro: "bf_emma", elevenlabs: "TVmbglAk3F1GkiCoOq47", accent: "scottish",
    credit: "Voice modelled on Crowdsourced UK and Ireland English Dialect speech data by Google, openslr.org/83, CC BY-SA 4.0" },
  model: { src: new URL("./models/isla.glb", import.meta.url).href, iris: "#4C8A6A" },
  manner: { energy: 0.9, pace: 1.25, posture: { lean: 2, browAngle: 3, headTilt: 3 } },
  colors: { skin: "#F2C9AE", hair: "#6B3A2A", top: "#E4572E", trim: "#F4E9D8", bottom: "#2E4057", shoes: "#3A3238", hat: "#2B2B36", ink: "#2B1B2E" },
  proportions: { head: 0.86, headWidth: 0.95, headHeight: 1, bodyWidth: 0.92, bodyHeight: 0.98, legs: 1.45, arms: 1.05, limbs: 0.96, belly: 0.1 },
  hair: "waves",
  face: { eyes: 0.92, brows: 0.9, nose: "button", freckles: true },
  outfit: { pattern: "hoodie", collar: "crew", pencil: false },
});
