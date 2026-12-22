import { defineVideo } from "@motionstudio/engine";
import { Doing } from "./scenes/Doing";
import { Holding } from "./scenes/Holding";
import { Turning } from "./scenes/Turning";

/** Every member of the cast from the front to the side, and hands that hold things. */
export const video = defineVideo({
  id: "turn-test",
  style: "cartoon",
  scenes: [
    { id: "turning", seconds: 4, component: Turning, transitionOut: { type: "cut" } },
    { id: "holding", seconds: 5, component: Holding },
    { id: "doing", seconds: 5, component: Doing },
  ],
});
