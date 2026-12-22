import { defineVideo } from "@motionstudio/engine";
import { Action } from "./scenes/Action";
import { Promise } from "./scenes/Promise";
import { Proof } from "./scenes/Proof";
import voice from "./voice.json";

/** One promise, one proof, one thing to do. The music has a beat every 0.5 seconds: place every hit on one.
 * The first two scenes are 4 seconds plus their transition, so each scene starts on a beat. */
export const video = defineVideo({
  id: "starter",
  format: "landscape",
  preset: "motion-graphics",
  voice,
  scenes: [
    { id: "promise", seconds: 4.467, component: Promise },
    { id: "proof", seconds: 4.467, component: Proof },
    { id: "action", seconds: 4, component: Action },
  ],
});
