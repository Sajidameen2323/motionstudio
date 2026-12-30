import { definePack } from "@motionstudio/engine";
import { hero } from "./characters";
import { heroMoves } from "./moves";
import { style } from "./style";
import voices from "./voices.json";

/** The names in `characters` are the ones that narration lines use as `speaker`. */
export const pack = definePack({
  id: "pack-id",
  title: "Pack title",
  style,
  characters: { hero },
  moves: { hero: heroMoves },
  // ElevenLabs voice ids, set with: ms pack pack-name voice hero <voice id>
  voices,
});
