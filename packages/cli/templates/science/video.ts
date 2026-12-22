import { defineVideo } from "@motionstudio/engine";
import { Belief } from "./scenes/Belief";
import { Evidence } from "./scenes/Evidence";
import { Mechanism } from "./scenes/Mechanism";
import voice from "./voice.json";

/** A common belief, the mechanism, the evidence. Check every number before you publish. */
export const video = defineVideo({
  id: "starter",
  format: "landscape",
  preset: "science",
  voice,
  scenes: [
    { id: "belief", seconds: "narration", component: Belief, narration: "Summer is not when Earth is closest to the sun. We are closest in January." },
    {
      id: "mechanism", seconds: "narration", component: Mechanism,
      narration: "The reason is the tilt. Earth leans by twenty three degrees. In June, the north leans towards the sun.",
    },
    { id: "evidence", seconds: "narration", component: Evidence, narration: "So London gets more than sixteen hours of daylight in June, and less than eight in December." },
  ],
});
