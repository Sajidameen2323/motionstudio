import { extendCharacter } from "@motionstudio/engine";

/** Marcus, from Chicago. Teaches astronomy and is the coolest person on any floor. Never hurries, never misses a thing. */
export const marcus = extendCharacter("juno", {
  id: "marcus",
  description: "African American astronomy teacher from Chicago: effortlessly cool, stylish and quietly observant.",
  voice: { kokoro: "am_fenrir", elevenlabs: "6OzrBCQf8cjERkYgzSg8", accent: "african-american", speed: 0.92 },
  model: { src: new URL("./models/marcus.glb", import.meta.url).href, iris: "#4A2814" },
  manner: { energy: 0.85, pace: 0.8, posture: { headTilt: 5, lean: -3, smile: 0.15, nod: -0.1 } },
  colors: { skin: "#7A4A2F", hair: "#221820", top: "#5B2A86", trim: "#FFF1D6", bottom: "#24222E", shoes: "#E5383B", hat: "#2B2B36", ink: "#1E1420" },
  proportions: { head: 0.8, headWidth: 0.88, headHeight: 1.08, bodyWidth: 0.96, bodyHeight: 1.12, legs: 1.95, arms: 1.12, limbs: 0.94, belly: 0 },
  hair: "locs",
  face: { eyes: 0.88, brows: 1.15, nose: "broad", freckles: false, glasses: "none", facialHair: "goatee" },
  outfit: { pattern: "varsity", collar: "crew", shoes: "high-tops", chain: true, pencil: false },
});
