import { defineVideo, tracks } from "@motionstudio/engine";
import { Ship } from "./scenes/Ship";
import voice from "./voice.json";

/** A short acted scene with the software engineer, for approval. The stills are in the look-test project. */
export const video = defineVideo({
  id: "dave-intro",
  style: "cartoon",
  voice,
  voices: { dave: { kokoro: "am_michael", speed: 1.02 } },
  music: { src: tracks.drift, volume: 0.16 },
  scenes: [
    {
      id: "ship",
      seconds: 16.6,
      component: Ship,
      narration: [
        { speaker: "dave", text: "One tiny fix. Two minutes.", at: 1.3 },
        { speaker: "dave", text: "Strange. It works on my machine!", pause: 1.6 },
        { speaker: "dave", text: "Oh. This is my machine.", pause: 1.3 },
        { speaker: "dave", text: "And, shipped!", pause: 2 },
      ],
    },
  ],
});
