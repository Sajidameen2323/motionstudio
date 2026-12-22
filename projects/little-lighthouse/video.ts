import { defineVideo, tracks } from "@motionstudio/engine";
import { isla } from "../../cast/isla";
import { Afraid } from "./scenes/Afraid";
import { EyesShut } from "./scenes/EyesShut";
import { Look } from "./scenes/Look";
import { NotEmpty } from "./scenes/NotEmpty";
import { Storm } from "./scenes/Storm";
import voice from "./voice.json";

/** A lighthouse that is afraid of the dark finds out who is in it. */
export const video = defineVideo({
  id: "little-lighthouse",
  preset: "storytelling",
  captions: true,
  music: { src: tracks.ember, volume: 0.36 },
  voice,
  voices: { narrator: { ...isla.voice, speed: 0.88 } },
  scenes: [
    {
      id: "afraid", seconds: "narration", component: Afraid, transitionOut: { type: "fade", duration: 0.8 },
      narration: [
        { text: "At the very end of the land, stood a little lighthouse.", at: 1 },
        { text: "And he had a secret.", pause: 0.7 },
        { text: "He was afraid of the dark.", pause: 0.9 },
      ],
    },
    {
      id: "eyes-shut", seconds: "narration", component: EyesShut, transitionOut: { type: "fade", duration: 0.8 },
      narration: [{ text: "So every night, he shut his eyes," }, { text: "and lit his lamp,", pause: 0.35 }, { text: "and waited for morning.", pause: 0.6 }],
    },
    {
      id: "storm", seconds: "narration", component: Storm, transitionOut: { type: "cut" }, hush: { from: "out" },
      narration: [
        { text: "Then came a storm, and the wind blew his lamp out.", at: 1 },
        { text: "And in the dark, he heard a voice.", pause: 1.4 },
        { text: "Is anybody there?", pause: 0.9 },
      ],
    },
    {
      id: "look", seconds: 13.5, component: Look, transitionOut: { type: "fade", duration: 0.8 }, hush: { from: 0, to: "hard" },
      narration: [
        { text: "He was very frightened.", at: 0.6 },
        { text: "But he opened his eyes,", pause: 0.7 },
        { text: "and he shone as hard as he could.", pause: 0.5 },
        { text: "And there, in the dark, was a boat.", pause: 1 },
      ],
    },
    {
      id: "not-empty", seconds: 14, component: NotEmpty,
      narration: [{ text: "The dark had never been empty.", at: 1.4 }, { text: "It was full of people, looking for him.", pause: 1 }],
    },
  ],
});
