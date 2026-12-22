import { defineVideo, tracks } from "@motionstudio/engine";
import { Button } from "./scenes/Button";
import voice from "./voice.json";

/** Milestone 3 acceptance video: two characters hold a conversation, with every action cued by a word. */
export const video = defineVideo({
  id: "conversation-test",
  format: "landscape",
  style: "cartoon",
  voice,
  voices: {
    otto: { kokoro: "bm_george", speed: 0.95 },
    juno: { kokoro: "af_bella", speed: 1.05 },
  },
  music: { src: tracks.drift, volume: 0.18 },
  scenes: [
    {
      id: "button",
      seconds: 26.4,
      component: Button,
      narration: [
        { speaker: "otto", text: "Do not press the button.", at: 1.9 },
        { speaker: "juno", text: "What does it do?", pause: 0.2 },
        { speaker: "otto", text: "Nobody knows. That is why nobody presses it.", pause: 0.15 },
        { speaker: "juno", text: "So in forty years, nobody has ever pressed it?", pause: 0.3 },
        { speaker: "otto", text: "Never. Not once.", pause: 0.1 },
        { speaker: "otto", text: "It was the lunch button?", pause: 4.3 },
        { speaker: "juno", text: "Ooh, cheese!", pause: 0.25 },
        { speaker: "otto", text: "I have been hungry for forty years.", pause: 0.6 },
        // The scene runs on after the last line, for the laugh.
      ],
    },
  ],
});
