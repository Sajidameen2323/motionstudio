import { defineVideo } from "@motionstudio/engine";
import { Cast } from "./scenes/Cast";
import { Close } from "./scenes/Close";
import { Pair } from "./scenes/Pair";
import { Sheet } from "./scenes/Sheet";

/** Stills of the software engineer: a pose sheet and a close-up. */
export const video = defineVideo({
  id: "cast-look-test",
  style: "cartoon",
  scenes: [{ id: "sheet", seconds: 3, component: Sheet }, { id: "close", seconds: 3, component: Close }, { id: "cast", seconds: 3, component: Cast }, { id: "pair", seconds: 3, component: Pair }],
});
