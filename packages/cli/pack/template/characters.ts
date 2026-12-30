import { extendCharacter } from "@motionstudio/engine";

/** A first draft, to be replaced. Start from "arun" or "mira": they have the natural build. Shape first, then colour, then manner and voice. */
export const hero = extendCharacter("arun", {
  id: "hero",
  description: "Who this is, in one sentence.",
  voice: { kokoro: "am_puck" },
  manner: { energy: 1.1, pace: 1 },
});
