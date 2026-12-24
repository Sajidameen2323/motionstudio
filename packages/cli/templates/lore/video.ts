import { defineVideo } from "@motionstudio/engine";
import { Duel } from "./scenes/Duel";
import { Eyes } from "./scenes/Eyes";
import { Grave } from "./scenes/Grave";
import { Legend } from "./scenes/Legend";
import voice from "./voice.json";

/** A mystery, who it was, the blow, what it cost. The warden is invented: replace him with the character of the game, drawn from pictures of it. */
export const video = defineVideo({
  id: "starter",
  format: "landscape",
  preset: "lore",
  voice,
  scenes: [
    { id: "legend", seconds: "narration", component: Legend, narration: "Every night he walks back to the gate he failed to guard." },
    { id: "eyes", seconds: "narration", component: Eyes, narration: "They called him the Ash Warden. His own king took one of his eyes." },
    // A set length: the blow comes after the last word, and needs two seconds to be seen and to ring out.
    { id: "duel", seconds: 9.6, component: Duel, narration: "So when the king came back from the dead, only one man drew his sword." },
    { id: "grave", seconds: "narration", component: Grave, narration: "He won. And there was nobody left to open the gate." },
  ],
});
