import { defineVideo, extendStyle, styles, asset } from "@motionstudio/engine";
import { Ending } from "./scenes/Ending";
import { Flood } from "./scenes/Flood";
import { Gap } from "./scenes/Gap";
import { Salt } from "./scenes/Salt";
import voice from "./voice.json";

const deep = extendStyle("cinematic", {
  id: "deep-sea",
  palette: { background: "#060B10", ink: "#FFFFFF", accent: "#FFC56B" },
  type: styles.infographic.type,
  medium: { texture: "none" },
});

/** The Mediterranean was once cut off from the Atlantic. The film ends where it began, at the gap. */
export const video = defineVideo({
  id: "vanished-sea",
  format: "reel",
  preset: "documentary",
  style: deep,
  captions: false,
  music: { src: asset("score.wav"), volume: 0.41, duckTo: 0.42, fadeIn: 0, fadeOut: 0.2 },
  voice,
  voices: {
    narrator: {
      like: "projects/vanished-sea/voices/narrator.wav", kokoro: "bm_george", liveliness: 0.7,
      credit: "Voice modelled on Crowdsourced UK and Ireland English Dialect speech data by Google, openslr.org/83, CC BY-SA 4.0",
    },
  },
  scenes: [
    {
      id: "gap", seconds: 24.6, component: Gap, transitionOut: { type: "cut" },
      narration: [
        { text: "This fourteen kilometre gap.", at: 0.1 },
        { text: "Block it, and an entire sea disappears.", pause: 0.2 },
        { text: "We know, because it's happened before.", pause: 0.4 },
        { text: "The sun takes more water from the Mediterranean than its rivers give back.", pause: 0.4 },
        { text: "Only the Atlantic, pouring in here, keeps it full.", pause: 0.25 },
        { text: "Five and a half million years ago, that door shut.", pause: 0.45 },
        { text: "The sea sank.", pause: 0.7 },
        { text: "By a kilometre.", pause: 0.6 },
        { text: "In places, maybe two.", pause: 0.5 },
      ],
    },
    { id: "salt", seconds: 4.5, component: Salt, transitionOut: { type: "cut" }, narration: [{ text: "It left a desert of salt, up to three kilometres thick.", at: 0.3 }] },
    {
      id: "flood", seconds: 15.9, component: Flood, transitionOut: { type: "cut" },
      narration: [
        { text: "Then the Atlantic broke back in.", at: 0.5 },
        { text: "A thousand Amazon rivers, through one gap.", pause: 1.3 },
        { text: "The water may have climbed ten metres a day.", pause: 0.35 },
        { text: "Scientists still argue over the details. But by one estimate, most of the sea came back in under two years.", pause: 0.45 },
      ],
    },
    {
      id: "ending", seconds: 12, component: Ending,
      narration: [
        { text: "Today, that same gap is all that keeps it full.", at: 0.35 },
        { text: "But Africa is still creeping closer.", pause: 0.6 },
        { text: "And one day, that door could shut again.", pause: 0.6 },
      ],
    },
  ],
});
