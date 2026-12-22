import { defineVideo } from "@motionstudio/engine";
import { Question } from "./scenes/Question";
import { Recap } from "./scenes/Recap";
import { Show } from "./scenes/Show";
import voice from "./voice.json";

/** Ask, show, repeat. Every picture starts on the word that names it. */
export const video = defineVideo({
  id: "starter",
  format: "landscape",
  preset: "educational",
  voice,
  scenes: [
    { id: "question", seconds: "narration", component: Question, narration: "How does a seed know which way is up?" },
    {
      id: "show", seconds: "narration", component: Show,
      narration: "It feels gravity. Inside its cells, heavy grains sink to the bottom. So the root grows down, and the shoot grows up.",
    },
    { id: "recap", seconds: "narration", component: Recap, narration: "Grains sink. Root goes down. Shoot goes up. Even in the dark." },
  ],
});
