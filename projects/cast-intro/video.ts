import { defineVideo, tracks, type VoiceChoice } from "@motionstudio/engine";
import { adaeze } from "../../cast/adaeze";
import { dave } from "../../cast/dave";
import { isla } from "../../cast/isla";
import { marcus } from "../../cast/marcus";
import { percival } from "../../cast/percival";
import { Coffee } from "./scenes/Coffee";
import voice from "./voice.json";

const voices = Object.fromEntries(
  [adaeze, dave, isla, marcus, percival].map(({ id, voice: choice = {} }): [string, VoiceChoice] => [id, choice]),
);

/** Introduces the cast: five temperaments and five accents, one broken coffee machine. */
export const video = defineVideo({
  id: "cast-intro",
  style: "cartoon",
  voice,
  voices,
  music: { src: tracks.drift, volume: 0.14 },
  scenes: [
    {
      id: "coffee",
      seconds: 22.4,
      component: Coffee,
      narration: [
        { speaker: "dave", text: "The coffee machine is broken.", at: 1 },
        { speaker: "isla", text: "Och, it just needs a wee thump.", pause: 0.4 },
        { speaker: "percival", text: "Might one suggest... tea?", pause: 1.7 },
        { speaker: "adaeze", text: "No wahala! By Friday, I will build a better one.", pause: 0.4 },
        { speaker: "marcus", text: "Y'all... chill. It ain't even plugged in.", pause: 0.6 },
        { speaker: "percival", text: "Splendid. I shall still have tea.", pause: 2.6 },
      ],
    },
  ],
});
