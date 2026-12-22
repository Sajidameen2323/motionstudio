import { defineVideo, extendStyle, tracks } from "@motionstudio/engine";
import { Count } from "./scenes/Count";
import { Still } from "./scenes/Still";
import { Trick } from "./scenes/Trick";
import { Weight } from "./scenes/Weight";
import voice from "./voice.json";

const night = extendStyle("minimal-vector", {
  id: "minimal-vector-night",
  palette: { background: "#12303B", ink: "#E9EEF0" },
});

/** Milestone 2 acceptance video: narration, music and sound, with every action cued by a word. */
export const video = defineVideo({
  id: "motion-library-test",
  format: "landscape",
  style: "minimal-vector",
  voice,
  voices: { narrator: { kokoro: "af_heart" } },
  music: { src: tracks.drift },
  scenes: [
    {
      id: "still",
      seconds: "narration",
      component: Still,
      narration: "Every picture on a screen is standing still. Motion begins when the pictures disagree.",
      transitionOut: { type: "push", from: "right" },
    },
    {
      id: "count",
      seconds: "narration",
      component: Count,
      narration: "Show twenty-four of them every second, and the eye stops counting.",
      transitionOut: { type: "zoom" },
    },
    {
      id: "weight",
      seconds: "narration",
      component: Weight,
      narration: "Let one fall slowly at first, then faster, and suddenly it has weight.",
      transitionOut: { type: "sweep", duration: 0.8 },
    },
    {
      id: "trick",
      seconds: "narration",
      component: Trick,
      narration: "Timing is the whole trick.",
      style: night,
    },
  ],
});
