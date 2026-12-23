import { extendCharacter } from "@motionstudio/engine";

/** Percival Ashcombe, from Kensington. Runs an auction house. Immaculate manners, believes tea solves everything. */
export const percival = extendCharacter("juno", {
  id: "percival",
  description: "Upper-class English auctioneer: immaculate, unhurried and faintly appalled.",
  voice: { like: "cast/voices/percival.wav", kokoro: "bm_lewis", elevenlabs: "qkG6pQFWpZTnYnoQZGFs", accent: "english-upper",
    credit: "Voice modelled on Crowdsourced UK and Ireland English Dialect speech data by Google, openslr.org/83, CC BY-SA 4.0" },
  model: { src: new URL("./models/percival.glb", import.meta.url).href, iris: "#5C8FB5" },
  manner: { energy: 0.45, pace: 0.75, posture: { nod: -0.22, lean: -2, browL: 1, browR: 5 } },
  colors: { skin: "#F0C4A8", hair: "#C9A66B", top: "#2F4858", trim: "#B23A48", bottom: "#8C7B6B", shoes: "#5A3324", hat: "#2B2B36", ink: "#261C2C" },
  proportions: { head: 0.8, headWidth: 0.86, headHeight: 1.12, bodyWidth: 0.9, bodyHeight: 1.16, legs: 1.85, arms: 1.12, limbs: 0.84, belly: 0.05 },
  hair: "parted",
  face: { eyes: 0.8, brows: 0.8, nose: "long", freckles: false, facialHair: "moustache" },
  outfit: { pattern: "suit", collar: "shirt", pencil: false },
});
