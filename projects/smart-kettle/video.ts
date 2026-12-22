import { defineVideo, tracks } from "@motionstudio/engine";
import { dave } from "../../cast/dave";
import { isla } from "../../cast/isla";
import { percival } from "../../cast/percival";
import { IslaArrives } from "./scenes/IslaArrives";
import { Rating } from "./scenes/Rating";
import { Tea } from "./scenes/Tea";
import { Terms } from "./scenes/Terms";
import { Update } from "./scenes/Update";
import voice from "./voice.json";

/** Percival would simply like a cup of tea. Dave has made the kettle smart. */
export const video = defineVideo({
  id: "smart-kettle",
  preset: "comedy",
  captions: true,
  music: { src: tracks.romp, volume: 0.34, duckTo: 0.42, fadeIn: 0, fadeOut: 0.6 },
  voice,
  voices: { percival: percival.voice ?? {}, dave: dave.voice ?? {}, isla: isla.voice ?? {} },
  scenes: [
    {
      id: "tea", seconds: "narration", component: Tea, transitionOut: { type: "cut" },
      narration: [
        { speaker: "percival", text: "I should simply like a cup of tea.", at: 0.35 },
        { speaker: "dave", text: "Great! I made the kettle smart.", pause: 0.2 },
      ],
    },
    {
      id: "update", seconds: "narration", component: Update, transitionOut: { type: "cut" },
      narration: [
        { speaker: "percival", text: "Is it boiling?", at: 0.25 },
        { speaker: "dave", text: "It's updating.", pause: 0.2 },
        { speaker: "percival", text: "It's a kettle.", pause: 0.75 },
      ],
    },
    {
      id: "terms", seconds: "narration", component: Terms, transitionOut: { type: "cut" },
      narration: [
        { speaker: "dave", text: "Now it wants your password.", at: 0.25 },
        { speaker: "percival", text: "I have not told my own mother my password!", pause: 0.3 },
        { speaker: "dave", text: "It also needs a hieroglyph.", pause: 0.2 },
      ],
    },
    {
      id: "isla", seconds: "narration", component: IslaArrives, transitionOut: { type: "cut" },
      narration: [
        { speaker: "isla", text: "Are you two still at it?", at: 1 },
        { speaker: "isla", text: "Here. I used a kettle.", pause: 1.1 },
      ],
    },
    {
      id: "rating", seconds: 8.2, component: Rating, hush: { from: "rate", to: "one star" },
      narration: [
        { speaker: "percival", text: "Magnificent.", at: 1.7 },
        { speaker: "dave", text: "It wants you to rate the tea.", pause: 0.45 },
        { speaker: "percival", text: "One star.", pause: 0.6 },
      ],
    },
  ],
});
