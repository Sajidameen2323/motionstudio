import { extendCharacter } from "@motionstudio/engine";

/** Adaeze, from Lagos. Founder of three companies. Thinks in deadlines and never in problems. */
export const adaeze = extendCharacter("juno", {
  id: "adaeze",
  description: "Nigerian founder from Lagos: fast, warm and already planning the next version.",
  voice: { like: "cast/voices/adaeze.wav", kokoro: "bf_isabella", elevenlabs: "b8XX4QShLFkd3yZQlz8T", accent: "nigerian",
    credit: "Voice modelled on Crowdsourced Nigerian English speech data by Google, openslr.org/70, CC BY-SA 4.0" },
  model: { src: new URL("./models/adaeze.glb", import.meta.url).href, iris: "#5A3218" },
  manner: { energy: 1.6, pace: 1.45, posture: { lean: 1, browL: 4, browR: 4, smile: 0.15 } },
  colors: { skin: "#7B4A2E", hair: "#1C1519", top: "#0E8C7F", trim: "#F28F3B", bottom: "#3D2645", shoes: "#F4B942", hat: "#2B2B36", ink: "#20141F" },
  proportions: { head: 0.86, headWidth: 0.94, headHeight: 1, bodyWidth: 0.92, bodyHeight: 1, legs: 1.55, arms: 1.05, limbs: 0.94, belly: 0.1 },
  hair: "puff",
  face: { eyes: 1, brows: 0.9, nose: "broad", freckles: false, earrings: "hoops" },
  outfit: { pattern: "print", sleeves: "short", collar: "crew", pencil: false },
});
