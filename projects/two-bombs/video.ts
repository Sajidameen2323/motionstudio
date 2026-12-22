import { defineVideo, extendStyle, styles } from "@motionstudio/engine";
import { PICTURES } from "./scenes";
import { SCENES } from "./timing";
import { MUSIC, SOUNDS } from "./sound";
import voice from "./voice.json";

const film = extendStyle("cinematic", {
  id: "two-bombs", palette: { background: "#0B0C0D", ink: "#FFFFFF", accent: "#F2C98A" }, type: styles["minimal-vector"].type, medium: { texture: "none" },
});

export const video = defineVideo({
  id: "two-bombs", format: "reel", preset: "documentary", style: film, captions: false, music: MUSIC, voice,
  voices: { narrator: { elevenlabs: "iP95p4xoKVk53GoZ742B", expressive: true, kokoro: "am_michael" } },
  scenes: SCENES.map(({ id, seconds, narration }) => ({ id, seconds, narration, component: PICTURES[id], sounds: SOUNDS[id], ...(id === "third" ? {} : { transitionOut: { type: "cut" as const } }) })),
});
