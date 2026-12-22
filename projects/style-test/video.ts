import { defineVideo, styles, tracks, type StyleName } from "@motionstudio/engine";
import { Race } from "./scenes/Race";

/** The same scene ten times. Nothing changes but the style. */
export const video = defineVideo({
  id: "style-test",
  style: "minimal-vector",
  music: { src: tracks.drift, volume: 0.5 },
  scenes: (Object.keys(styles) as StyleName[]).map((style) => ({ id: style, seconds: 5, component: Race, style })),
});
