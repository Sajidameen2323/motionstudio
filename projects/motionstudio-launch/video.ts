import { defineVideo, tracks } from "@motionstudio/engine";
import { Formats } from "./scenes/Formats";
import { Name } from "./scenes/Name";
import { Parts } from "./scenes/Parts";
import { Sentence } from "./scenes/Sentence";
import { Styles } from "./scenes/Styles";

const cut = { type: "cut" } as const;

/** A sentence becomes a film. The music has a beat every 0.5 seconds, and every arrival is on one: scenes last whole beats and change with a cut. */
export const video = defineVideo({
  id: "motionstudio-launch",
  preset: "motion-graphics",
  style: "3d-motion",
  music: { src: tracks.pulse, volume: 0.55, fadeOut: 1 },
  scenes: [
    { id: "sentence", seconds: 4.5, component: Sentence, transitionOut: cut },
    { id: "parts", seconds: 5, component: Parts, transitionOut: cut },
    { id: "styles", seconds: 6, component: Styles, transitionOut: cut },
    { id: "formats", seconds: 4, component: Formats, transitionOut: cut },
    { id: "name", seconds: 5, component: Name },
  ],
});
