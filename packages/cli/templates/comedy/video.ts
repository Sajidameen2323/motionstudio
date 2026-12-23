import { characters, defineVideo } from "@motionstudio/engine";
import { Setup } from "./scenes/Setup";
import { Turn } from "./scenes/Turn";
import voice from "./voice.json";

/** A joke in two shots: the claim, then what it is really like. */
export const video = defineVideo({
  id: "starter",
  format: "landscape",
  preset: "comedy",
  voice,
  voices: { juno: characters.juno.voice ?? {}, otto: characters.otto.voice ?? {} },
  scenes: [
    {
      id: "setup", seconds: "narration", component: Setup,
      narration: [
        { speaker: "juno", text: "I automated my entire job.", at: 0.5 },
        { speaker: "otto", text: "So what do you do all day?", pause: 0.4 },
      ],
    },
    {
      id: "turn", seconds: 6, component: Turn,
      narration: [{ speaker: "juno", text: "I fix the automation.", at: 1.6 }],
    },
  ],
});
