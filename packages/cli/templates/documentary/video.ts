import { defineVideo } from "@motionstudio/engine";
import { Arrival } from "./scenes/Arrival";
import { Place } from "./scenes/Place";
import { Routes } from "./scenes/Routes";
import voice from "./voice.json";

/** Place and time, the people, what it meant. Check every name and date before you publish. */
export const video = defineVideo({
  id: "starter",
  format: "landscape",
  preset: "documentary",
  voice,
  scenes: [
    { id: "place", seconds: "narration", component: Place, narration: [{ text: "Antarctica, 1911. Nobody has ever stood at the South Pole.", at: 1.2 }] },
    {
      id: "routes", seconds: "narration", component: Routes,
      narration: "Two teams set out. Roald Amundsen from Norway. Robert Falcon Scott from Britain.",
    },
    { id: "arrival", seconds: "narration", component: Arrival, narration: "Amundsen arrived on the fourteenth of December. Scott came five weeks later, and found a Norwegian flag." },
  ],
});
