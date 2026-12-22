import { defineVideo } from "@motionstudio/engine";
import { hallowmere } from "./parts";
import { Bargain } from "./scenes/Bargain";
import { Menu } from "./scenes/Menu";
import { OneDoor } from "./scenes/OneDoor";
import voice from "./voice.json";

/** Look test: the three hardest pictures. No voice or movement yet. */
export const video = defineVideo({
  id: "fortieth-lamp",
  format: "reel",
  preset: "storytelling",
  style: hallowmere,
  captions: false,
  voice,
  scenes: [
    { id: "one-door", seconds: 3, component: OneDoor, transitionOut: { type: "cut" } },
    { id: "menu", seconds: 3, component: Menu, transitionOut: { type: "cut" } },
    { id: "bargain", seconds: 3, component: Bargain },
  ],
});
