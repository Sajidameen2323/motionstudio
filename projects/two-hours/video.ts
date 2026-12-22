import { asset, defineVideo, extendStyle, styles } from "@motionstudio/engine";
import { Crossing } from "./scenes/Crossing";
import { Landfall } from "./scenes/Landfall";
import { Today } from "./scenes/Today";
import { Loss } from "./scenes/Loss";
import { Quake } from "./scenes/Quake";
import { Rising } from "./scenes/Rising";
import { Shore } from "./scenes/Shore";
import voice from "./voice.json";

const sober = extendStyle("cinematic", {
  id: "two-hours",
  palette: { background: "#0A1118", ink: "#FFFFFF", accent: "#FFC56B" },
  type: styles.infographic.type,
  medium: { texture: "none" },
});

/** The 2004 tsunami took two hours to reach Sri Lanka. Nobody there could be told. */
export const video = defineVideo({
  id: "two-hours",
  format: "reel",
  preset: "documentary",
  style: sober,
  captions: false,
  music: { src: asset("score.wav"), volume: 0.41, duckTo: 0.42, fadeIn: 0, fadeOut: 0.2 },
  voice,
  voices: {
    // Daniel, a premade voice of ElevenLabs. Free plan: not for commercial use, and ElevenLabs has to be named.
    narrator: { elevenlabs: "onwK4e9ZLuTAKqWW03F9", kokoro: "bm_george", credit: "Voice: ElevenLabs (elevenlabs.io)" },
  },
  scenes: [
    {
      id: "shore", seconds: 7, component: Shore, transitionOut: { type: "cut" },
      narration: [{ text: "The wave was two hours away.", at: 0.5 }, { text: "And there was no system to warn anyone.", pause: 0.5 }],
    },
    {
      id: "quake", seconds: 10.6, component: Quake, sounds: [{ src: asset("quake.wav"), at: "lifts", volume: 0.1 }], transitionOut: { type: "cut" },
      narration: [{ text: "Just before seven in the morning, off Sumatra, a magnitude nine point one earthquake lifts the sea floor by several metres.", at: 0.4 }],
    },
    {
      id: "crossing", seconds: 13.2, component: Crossing, transitionOut: { type: "cut" },
      narration: [
        { text: "The whole ocean above it is pushed up, and a wave races out, as fast as a jet plane.", at: 0.3 },
        { text: "In deep water it is less than a metre high.", pause: 0.4 },
        { text: "A ship would hardly notice.", pause: 0.3 },
      ],
    },
    {
      id: "rising", seconds: 9.4, component: Rising, transitionOut: { type: "cut" },
      narration: [{ text: "But near the coast the water slows down. And it piles up.", at: 0.3 }, { text: "In places, to as much as ten metres.", pause: 0.4 }],
    },
    {
      id: "landfall", seconds: 10.4, component: Landfall, transitionOut: { type: "cut" },
      narration: [{ text: "Around nine, it reached Sri Lanka.", at: 0.5 }, { text: "At Peraliya, it swept a crowded train off its tracks.", pause: 2.6 }],
    },
    {
      id: "loss", seconds: 7.6, component: Loss, transitionOut: { type: "cut" },
      narration: [{ text: "More than thirty five thousand people in Sri Lanka were killed or never found.", at: 0.6 }],
    },
    {
      id: "today", seconds: 19.5, component: Today,
      narration: [
        { text: "Today there are warning towers on the coast. But the sea can warn you too.", at: 0.5 },
        { text: "A strong earthquake.", pause: 0.4 },
        { text: "Water that suddenly drains away.", pause: 0.3 },
        { text: "A roar.", pause: 0.3 },
        { text: "Don't wait. Go to high ground.", pause: 0.5 },
        { text: "This time, two hours can be enough.", pause: 0.5 },
      ],
    },
  ],
});
