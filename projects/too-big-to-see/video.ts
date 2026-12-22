import { asset, defineVideo, extendStyle, styles } from "@motionstudio/engine";
import { Dam } from "./scenes/Dam";
import { Again } from "./scenes/Again";
import { Proof } from "./scenes/Proof";
import { Sand } from "./scenes/Sand";
import { SCENES } from "./timing";
import voice from "./voice.json";

/** Now is silver, the ice age is in colour. */
const survey = extendStyle("cinematic", {
  id: "survey",
  palette: { background: "#0B0C0D", ink: "#FFFFFF", accent: "#FFFFFF" },
  type: styles["minimal-vector"].type,
  medium: { texture: "none" },
});

/** The water runs off while the ripples appear, and is still heard when the ice comes back. */
const DRAIN = { src: asset("drain.wav"), at: -1.55, volume: 0.45 };

const PICTURES = { sand: Sand, dam: Dam, again: Again, proof: Proof };

/** What looks like ripples in wet sand is a row of hills, left by a giant flood. */
export const video = defineVideo({
  id: "too-big-to-see",
  format: "reel",
  preset: "documentary",
  style: survey,
  captions: false,
  // Its level against the voice is set in score.ts, part by part.
  music: { src: asset("score.wav"), volume: 1, duckTo: 1, fadeIn: 0, fadeOut: 0 },
  voice,
  voices: { narrator: { elevenlabs: "iP95p4xoKVk53GoZ742B", expressive: true, kokoro: "am_michael" } },
  scenes: SCENES.map(({ id, seconds, narration }) => ({ id, seconds, narration, component: PICTURES[id], ...(id === "again" ? { sounds: [DRAIN] } : {}), ...(id === "proof" ? {} : { transitionOut: { type: "cut" as const } }) })),
});
