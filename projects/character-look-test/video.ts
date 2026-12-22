import { defineVideo, tracks } from "@motionstudio/engine";
import { Act } from "./scenes/Act";
import { Sheet } from "./scenes/Sheet";

/** Milestone 3 look test: one character, for approval before the rig is built. */
export const video = defineVideo({
  id: "character-look-test",
  style: "cartoon",
  music: { src: tracks.drift, volume: 0.2 },
  scenes: [
    { id: "act", seconds: 9, component: Act },
    { id: "sheet", seconds: 3, component: Sheet },
  ],
});
