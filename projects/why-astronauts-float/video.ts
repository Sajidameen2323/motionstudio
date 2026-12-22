import { defineVideo, extendStyle, tracks } from "@motionstudio/engine";
import { marcus } from "../../cast/marcus";
import { Belief } from "./scenes/Belief";
import { Cannon } from "./scenes/Cannon";
import { Ninety } from "./scenes/Ninety";
import { Orbit } from "./scenes/Orbit";
import { Recap } from "./scenes/Recap";
import voice from "./voice.json";

/** The soft plastic style, at night. */
const space = extendStyle("3d-motion", {
  id: "space-3d",
  description: "Soft plastic shapes in deep space.",
  palette: { background: "#121A3E", surface: "#22306B", ink: "#FFFFFF", muted: "#A9B6E8", accent: "#FFC23D", series: ["#FF6B6B", "#FFC23D", "#4FE0C0", "#B58CFF"], line: "#101632" },
});

/** Astronauts are falling, and they keep missing. */
export const video = defineVideo({
  id: "why-astronauts-float",
  preset: "science",
  style: space,
  captions: true,
  music: { src: tracks.drift, volume: 0.2 },
  voice,
  voices: { narrator: marcus.voice ?? {} },
  scenes: [
    {
      id: "belief", seconds: "narration", component: Belief,
      narration: [
        { text: "Why do astronauts float?", at: 0.3 },
        { text: "Most people say: there's no gravity up there.", pause: 0.35 },
        { text: "Nope.", pause: 0.6 },
      ],
    },
    { id: "ninety", seconds: "narration", component: Ninety, narration: "At the space station, gravity is still about ninety percent as strong as it is down here." },
    {
      id: "cannon", seconds: 18.5, component: Cannon, transitionOut: { type: "cut" },
      narration: [
        { text: "So picture a cannon on a very tall mountain.", at: 0.8 },
        { text: "Fire it, and the ball falls.", pause: 0.3 },
        { text: "Fire it harder, and it falls further away.", pause: 0.5 },
        { text: "Fire it hard enough, and the ground curves away as fast as the ball falls.", pause: 0.5 },
      ],
    },
    {
      id: "orbit", seconds: "narration", component: Orbit,
      narration: [
        { text: "That's an orbit.", at: 0.4 },
        { text: "The station falls around the Earth at seventeen thousand five hundred miles an hour, once every ninety minutes.", pause: 0.4 },
      ],
    },
    {
      id: "recap", seconds: 10.2, component: Recap,
      narration: [
        { text: "The astronauts fall with it." },
        { text: "So they're not floating.", pause: 0.35 },
        { text: "They're falling, and they keep missing.", pause: 0.45 },
      ],
    },
  ],
});
