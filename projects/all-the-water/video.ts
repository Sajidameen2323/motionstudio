import { defineVideo, tracks } from "@motionstudio/engine";
import { adaeze } from "../../cast/adaeze";
import { Drops } from "./scenes/Drops";
import { Ground } from "./scenes/Ground";
import { Ice } from "./scenes/Ice";
import { Salt } from "./scenes/Salt";
import { Tub } from "./scenes/Tub";
import voice from "./voice.json";

/** All the water on Earth in one bathtub, getting smaller and smaller. Every size is to scale. */
export const video = defineVideo({
  id: "all-the-water",
  format: "reel",
  preset: "educational",
  style: "infographic",
  captions: true,
  music: { src: tracks.drift, volume: 0.2 },
  voice,
  voices: { narrator: adaeze.voice ?? {} },
  scenes: [
    { id: "tub", seconds: "narration", component: Tub, narration: [{ text: "Imagine all the water on Earth fits in one bathtub.", at: 0.2 }], transitionOut: { type: "cut" } },
    {
      id: "salt", seconds: "narration", component: Salt, transitionOut: { type: "cut" },
      narration: [{ text: "Almost all of it is salty.", at: 0.3 }, { text: "The fresh water?", pause: 0.7 }, { text: "One small bucket.", pause: 0.7 }],
    },
    {
      id: "ice", seconds: 7.6, component: Ice, transitionOut: { type: "cut" },
      narration: [{ text: "And most of that is frozen.", at: 0.4 }, { text: "Take away the ice, and one bottle is left.", pause: 0.9 }],
    },
    { id: "ground", seconds: 6.6, component: Ground, narration: [{ text: "Most of the bottle is hidden deep underground.", at: 0.5 }], transitionOut: { type: "cut" } },
    {
      id: "drops", seconds: 14.4, component: Drops, hush: { from: "all of them" },
      narration: [
        { text: "So every river in the world, the Nile, the Amazon, all of them?", at: 0.3 },
        { text: "About four drops.", pause: 1.3 },
      ],
    },
  ],
});
