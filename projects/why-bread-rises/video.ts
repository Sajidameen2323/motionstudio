import { defineVideo, tracks } from "@motionstudio/engine";
import { Claim } from "./scenes/Claim";
import { Gluten } from "./scenes/Gluten";
import { Oven } from "./scenes/Oven";
import { Slice } from "./scenes/Slice";
import { Yeast } from "./scenes/Yeast";
import voice from "./voice.json";

/** A baker explains, with a straight face, that bread is full of burps. */
export const video = defineVideo({
  id: "why-bread-rises",
  format: "reel",
  preset: "comedy",
  captions: true,
  music: { src: tracks.romp, volume: 0.16 },
  voice,
  voices: { bea: { kokoro: "bf_emma" } },
  scenes: [
    {
      id: "claim", seconds: 4.4, component: Claim, transitionOut: { type: "zoom" },
      narration: [
        { speaker: "bea", text: "Why does bread dough rise?", at: 0.15 },
        { speaker: "bea", text: "Because it's full of burps.", pause: 0.3 },
      ],
    },
    {
      id: "yeast", seconds: "narration", component: Yeast,
      narration: [
        { speaker: "bea", text: "Dough has yeast: tiny, living, very hungry fungi.", at: 0.35 },
        { speaker: "bea", text: "They eat sugar, and burp out carbon dioxide.", pause: 0.2 },
      ],
    },
    {
      id: "gluten", seconds: "narration", component: Gluten,
      narration: [
        { speaker: "bea", text: "Stretchy gluten traps the gas.", at: 0.2 },
        { speaker: "bea", text: "More burps, bigger bubbles, bigger dough.", pause: 0.25 },
      ],
    },
    {
      id: "oven", seconds: 5.4, component: Oven,
      narration: [
        { speaker: "bea", text: "In the oven, the gas expands.", at: 0.2 },
        { speaker: "bea", text: "The yeast does not make it.", pause: 0.4 },
      ],
    },
    {
      id: "slice", seconds: 6.9, component: Slice,
      narration: [
        { speaker: "bea", text: "So, those holes in your bread?", at: 0.2 },
        { speaker: "bea", text: "Old burps.", pause: 0.35 },
        { speaker: "bea", text: "Excuse me.", pause: 1.8 },
      ],
    },
  ],
});
