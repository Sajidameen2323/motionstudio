import type { ComponentType } from "react";
import type { Beat } from "../characters/acting";
import type { CharacterDesign } from "../characters/design";
import { MotionStudioError } from "../core/errors";
import { resolveStyle, type StyleName } from "../styles/library";
import type { StyleDefinition } from "../styles/types";
import type { MusicInput, VoiceChoice } from "../timeline/plan";

/** A piece of acting that belongs to a character: the same beats every time, from any second on. */
export type Move = (at: number) => readonly Beat[];

/** A whole picture for the sheet, with the seconds it is shown. A component alone is shown for 3. */
export type PackPicture = ComponentType | { component: ComponentType; seconds: number };

export interface StylePackInput {
  /** The folder's name in `packs/`. */
  id: string;
  /** As the user says it, for example "Thenali Raman". */
  title: string;
  /** The look of every video: colours, type, lines, material and pace. */
  style: StyleName | StyleDefinition;
  /** Everybody who comes back, by the name that narration lines use as `speaker`. */
  characters?: Readonly<Record<string, CharacterDesign>>;
  /** Signature acting of each character, by the character's name and then the name of the move. */
  moves?: Readonly<Record<string, Readonly<Record<string, Move>>>>;
  /**
   * Voices chosen for this pack, by the character's name or "narrator", from its `voices.json`. Each is laid over the voice in the design, so that
   * `{ raman: { elevenlabs: "…" } }` changes that one thing. `ms pack <name> voice` writes them.
   */
  voices?: Readonly<Record<string, VoiceChoice>>;
  /** Who tells the stories. Default: the narrator of the preset. */
  narrator?: VoiceChoice;
  /** A theme that every video shares. `false` for no music under the story, for a pack whose opening and ending bring their own. Default: the music of the preset. */
  music?: MusicInput | false;
  /** Whole pictures for the sheet: places, things, a title card, or characters with a drawing of their own. Each is a component like a scene. */
  pictures?: Readonly<Record<string, PackPicture>>;
}

export interface StylePack extends StylePackInput {
  style: StyleDefinition;
  characters: Readonly<Record<string, CharacterDesign>>;
  moves: Readonly<Record<string, Readonly<Record<string, Move>>>>;
  pictures: Readonly<Record<string, PackPicture>>;
  /** Spread it into `defineVideo`: style, voices and, if the pack has some, music. */
  video: { style: StyleDefinition; voices: Readonly<Record<string, VoiceChoice>>; music?: MusicInput | false };
}

/**
 * A look that several videos share: style, characters, their moves and their voices. It lives in `packs/` of the workspace, made by `ms pack`.
 * Give the result to `defineVideo` with `...pack.video`, and take characters and moves from it in scenes.
 * @capability packs
 * @example const pack = definePack({ id: "village-tales", title: "Village tales", style: "cartoon", characters: { mo }, moves: { mo: { idea: (at) => [{ at, gesture: "point-up" }] } } })
 */
export const definePack = <const P extends StylePackInput>(input: P) => {
  const characters: Readonly<Record<string, CharacterDesign>> = input.characters ?? {};
  const moves: Readonly<Record<string, Readonly<Record<string, Move>>>> = input.moves ?? {};
  const fail = (message: string) => new MotionStudioError(`Pack "${input.id}": ${message}`);
  if (Object.hasOwn(characters, "narrator")) throw fail('"narrator" is the voice that tells the story. Give the character another name.');
  for (const [name, own] of Object.entries(moves)) {
    if (!Object.hasOwn(characters, name)) throw fail(`moves for "${name}", who is not one of its characters: ${Object.keys(characters).join(", ") || "none"}.`);
    for (const [move, play] of Object.entries(own)) if (play(0).length === 0) throw fail(`the move "${move}" of "${name}" has no beats.`);
  }
  const style = resolveStyle(input.style);
  const voices: Record<string, VoiceChoice> = input.narrator ? { narrator: input.narrator } : {};
  for (const [name, { voice }] of Object.entries(characters)) if (voice) voices[name] = voice;
  for (const [name, own] of Object.entries(input.voices ?? {})) {
    if (name !== "narrator" && !Object.hasOwn(characters, name)) throw fail(`a voice for "${name}", who is not one of its characters: ${Object.keys(characters).join(", ") || "none"}.`);
    voices[name] = { ...voices[name], ...own };
  }
  return {
    ...input, style,
    characters: characters as P["characters"] extends object ? P["characters"] : Record<never, CharacterDesign>,
    moves: moves as P["moves"] extends object ? P["moves"] : Record<never, Record<string, Move>>,
    pictures: input.pictures ?? {},
    video: { style, voices, ...(input.music === undefined ? {} : { music: input.music }) },
  } satisfies StylePack;
};
