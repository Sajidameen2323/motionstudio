import { defineVideo, tracks } from "@motionstudio/engine";
import { dave } from "../../cast/dave";
import { marcus } from "../../cast/marcus";
import { Planets } from "./scenes/Planets";
import { Street } from "./scenes/Street";
import { Test } from "./scenes/Test";
import voice from "./voice.json";

/** Acceptance video for Milestone 4: weather, parallax, 3D behind 2D characters, and physics. */
export const video = defineVideo({
  id: "night-sky-test",
  style: "cartoon",
  voice,
  voices: { dave: dave.voice ?? {}, marcus: marcus.voice ?? {} },
  music: { src: tracks.drift, volume: 0.14 },
  scenes: [
    {
      id: "street", seconds: 7.9, component: Street, transitionOut: { type: "fade", duration: 0.7 },
      narration: [
        { speaker: "dave", text: "Stargazing is cancelled. It's pouring.", at: 0.8 },
        { speaker: "marcus", text: "Nah. We just go above the clouds.", pause: 0.4 },
      ],
    },
    {
      id: "planets", seconds: 11.8, component: Planets, transitionOut: { type: "fade", duration: 0.6 },
      narration: [
        { speaker: "marcus", text: "That's our sun. A million Earths would fit inside.", at: 1 },
        { speaker: "dave", text: "And the one with the ring?", pause: 0.3 },
        { speaker: "marcus", text: "Saturn. So light, it would float in water.", pause: 0.4 },
      ],
    },
    {
      id: "test", seconds: 10.6, component: Test,
      narration: [
        { speaker: "dave", text: "Let me check.", at: 0.9 },
        { speaker: "dave", text: "Okay. It does not float.", pause: 2.7 },
        { speaker: "marcus", text: "Water, Dave. I said water.", pause: 0.4 },
      ],
    },
  ],
});
