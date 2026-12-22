import { defineVideo } from "@motionstudio/engine";
import { Climb } from "./scenes/Climb";
import { Found } from "./scenes/Found";
import { Home } from "./scenes/Home";
import voice from "./voice.json";

/** A wish, a difficulty, a change. */
export const video = defineVideo({
  id: "starter",
  format: "landscape",
  preset: "storytelling",
  voice,
  scenes: [
    { id: "found", seconds: "narration", component: Found, narration: "One night, Kit found a star that had fallen into the forest." },
    { id: "climb", seconds: "narration", component: Climb, narration: "It wanted to go home. So Kit walked up the highest hill, and reached as far as two arms can reach." },
    // Longer than its narration, so the star has time to fly home.
    { id: "home", seconds: 9, component: Home, narration: "It was not far enough. But the star had only needed somebody to let go." },
  ],
});
