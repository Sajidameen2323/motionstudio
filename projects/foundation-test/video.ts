import { defineVideo, extendStyle } from "@motionstudio/engine";
import { Spacing } from "./scenes/Spacing";
import { Weight } from "./scenes/Weight";
import { Wordmark } from "./scenes/Wordmark";

const night = extendStyle("minimal-vector", {
  id: "minimal-vector-night",
  palette: { background: "#12303B", ink: "#E9EEF0" },
});

/** Milestone 1 acceptance video: ten seconds, three scenes, one ball followed throughout. */
export const video = defineVideo({
  id: "foundation-test",
  format: "landscape",
  style: "minimal-vector",
  scenes: [
    { id: "weight", seconds: 3.2, component: Weight },
    {
      id: "spacing",
      seconds: 3.8,
      component: Spacing,
      transitionOut: { type: "fade", duration: 0.5 },
    },
    { id: "wordmark", seconds: 3.5, component: Wordmark, style: night },
  ],
});
