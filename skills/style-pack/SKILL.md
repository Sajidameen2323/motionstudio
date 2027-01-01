---
name: style-pack
description: Creates, lists, shows, updates and uses style packs for MotionStudio, reusable sets of characters, look, signature moves and voices that stay on the user's computer, so that every video of a series looks and moves the same. Asks step by step for the name, reference pictures and descriptions, then offers to save. Use when the user asks to create a character or style pack, to list or show their packs, to update, correct or extend one, to save characters or an animation style for later videos, or to keep a series consistent.
---

# Style pack

Not a video, but what many videos share: who is in them, how they look, move and sound. Make it once, then every kind of video can use it:
"an animated story with the Thenali Raman pack". It is made with MotionStudio: **[the main skill](../motion-studio/SKILL.md) has the tools and rules**,
and `<skill>` is the folder `motion-studio` beside this one.

Packs are in `packs/<name>/` of the user's workspace. They are never part of the skill or its repository, and nothing uploads them.

## Which procedure

| The user says | Follow |
|---|---|
| "new", "create", "make a pack", "save these characters" | [Create](#create) |
| "list", "which packs do I have" | [List](#list) |
| "show", "read", "what is in …" | [Show](#show) |
| "update", "change", "correct", "add … to" | [Update](#update) |
| "squash", "clean up", "too many versions" | [Squash](#squash) |
| "use", or a video "with the … pack" | [Use](#use) |
| Nothing but the name of this skill | [List](#list), then ask which of the others they want |

Follow the steps in their order. **How to ask:** what has choices goes into the client's question tool, if there is one, with your recommendation first, otherwise into a numbered list. What the user
has to write themselves, such as names, folders and descriptions, is asked in one plain message. Never ask what they have said already, and never ask one thing at a time.

| Command of `motionstudio.mjs` | For |
|---|---|
| `pack` | **List:** all packs, numbered, with what they are about, who is in them, their versions and the videos that use them |
| `pack <name>` | **Show:** one pack, its changes, voices, last sheet and folder |
| `pack <name> new --title "Its Name" --style cartoon` | Start one, from the style that comes closest |
| `check packs/<name>` | Types and code rules |
| `pack <name> sheet` | A picture of everybody, each from all sides and with every face, each move, and a film of it all. Draws only what looks different from earlier sheets, and lists those pictures |
| `pack <name> voice <who> <id>` | Give a character, or `narrator`, an ElevenLabs voice id. `none` takes it back. Without `<who>`: list them |
| `pack <name> save` | The user has seen the sheet and said yes. `approve` is the same |
| `pack <name> update --note "what changes"` | A new version to change. Videos keep the one they have |
| `pack <name> squash` | Keeps only the newest version. Finished videos are not touched. `--yes` puts the others aside |
| `pack <name> use <project>` | Give a video the newest version, or `<name>@2` |
| `create <video> --pack <name> --preset <preset>` | A new video with it, without `--style` |

## Create

### 1. Ask what the pack is

Run `pack` first, to know which names are taken. If one of them is about the same thing, ask whether they mean an update. Then ask in one message:

> 1. **Name:** what should the pack be called?
> 2. **What is it about?** Which stories, for whom, and how they should feel.
> 3. **Characters:** who comes back? For each a name, who they are, how they look and dress, and how they behave.
> 4. **References:** a folder or files with pictures, sketches, a video, or a finished project of yours whose look you want. "None" is fine.
> 5. **Anything that must always, or never, happen?** For example how episodes open and end, or words and colours to avoid.

An answer may be short. Fill gaps yourself and say in step 3 what you made up.

### 2. Ask how it looks, moves and sounds

These have choices. Leave out what the references or the first answers settle:

- **How characters are drawn,** from the table below. Show `gallery characters` if they are unsure
- **Look:** the two or three styles that fit best, each with a word on why
- **Movement:** calm and storybook, lively, or snappy and comic. It becomes `motion` in `style.ts` and the `manner` of each character
- **Voices:** ElevenLabs voice ids that they have, free voices that you choose, or decide later

| Drawn as | Good for | Cost |
|---|---|---|
| The natural build, `extendCharacter("arun" or "mira")`. Take this unless something speaks against it | People with real elbows, hands and clothes, as in a television cartoon. Talking, acting, walking, handling things: all of it works at once | The least |
| The classic build, from `juno`, `otto` or `bea` | Round, funny figures with large heads and soft arms. Can be sculpted in 3D | The least |
| The user's own pictures, `PictureCharacter` | A look of their own, from an artist or their own hand | One picture for each pose. Simpler acting |
| Anime, `AnimeFigure` and `AnimePortrait` | Serious or dramatic tales | Set stances, less everyday acting |
| A drawing of your own in code | Animals, and a build that nothing else has | The most. Each pose, turn and mouth has to be drawn and moved |

The last three rows go into the pack as components, and into `pictures` for the sheet.

### 3. Look at the references, and agree on a brief

Open every picture they gave. The files are theirs: only read them. Note build, face, hair, clothes, colours and line. Ask whether they have the right to use pictures that look like somebody else's work, and design your own version then,
never a copy of an existing film, comic or series. For figures from tradition or history, look up how they are described and dressed, and say what is known and what is made up. Draw them as individuals with dignity, never as a stereotype.

Then show a short brief and wait for a yes, because drawing takes the longest: name, one sentence on what it is about, a table with each character's look, manner, voice and **what must never change**, the style, the moves
you plan, how videos open and end, and what you made up.

### 4. Build it

Run `pack <name> new`, then fill the files:

| File | Holds |
|---|---|
| `PACK.md` | The rules in words: who they are, how they speak, what must never change, how each video opens and ends |
| `style.ts` | `extendStyle`: colours, type, lines. `motion` and `medium.rate` are the animation style |
| `characters.ts` | `extendCharacter` for each, with `manner` and `voice` |
| `moves.ts` | Signature acting: functions of the second they start at. Two to four for each character |
| `voices.json` | The ElevenLabs voice id of each character and the narrator. `pack <name> voice` writes it |
| `index.ts` | `definePack` puts it together. `show definePack StylePackInput` explains the fields |

Write the references into `PACK.md` under "References", each with its path and what you took from it, so that an update can go back to them.
Add files for places, things and a title card, as components, and name whole scenes of them in `pictures`, so that the sheet shows them (`{ component, seconds }` for a longer one). Export them from `index.ts`: scenes then take them from `../pack`.
So does a character that is a drawing of its own. **Its elbows and knees come from `bendOwnArm` and `bendOwnLeg`**, with the lengths of its bones and where its hands and feet are: they bend only as a person's do. Do not work out a joint yourself. **Scarves, collars and shawls get their place from `armOverCloth`**: they lie over an arm that hangs, and under one that is raised. Only what returns belongs in a pack. What one story needs stays in that video.

### 5. Check it yourself

Run `check packs/<name>` and `pack <name> sheet`, and look at every picture it lists. Can you tell them apart as black shapes? Does each side view hold, hats and hair included? Is every face readable? Could a person hold each pose: elbows outside when the hands are on the head or carry something there, no arm across the own face, knees forwards? Is what is nearer on top: a raised near arm over a scarf, shawl or beard, never under it, and the far arm behind the body? Put the sheet next to the references and
correct what differs. Fix all of it before the user sees it.

### 6. Show it, and offer to save

Show the pictures and the film `sheet.mp4`. Say what you made up and what is still missing. Then ask:

| Choice | What you do |
|---|---|
| **Save it** | `pack <name> save`. New videos use it from now on |
| **Change something first** | Ask what, change it, then steps 5 and 6 again |
| **Keep it as a draft** | Nothing. It stays on their computer, and Update goes on with it later |

**Never save without their yes to this sheet.** After saving, say that the pack is only on this computer and where, give one sentence they can use for a first video, and offer to make it.

## List

Run `pack` and show the result as a numbered table: name, what it is about, characters, newest version and whether it is saved or a draft, videos that use it. If there is none, say so and offer to create one.
Close with what they can do: show, update or use one by its number or name, or create another.

## Show

Without a name, list the packs and let them choose. Then run `pack <name>` and read its `PACK.md`. Tell the user what it is about, who is in it and what must never change, the moves and other parts, how videos open and end, the voices, and what changed in each version.
Show `cast.png` of its last sheet, and offer the film. Nothing is changed.

## Update

1. **Let the user choose the pack.** Run `pack` and show the list, also when there is only one. With a question tool, each pack is a choice, with its version and characters. If they named a pack that exists, take that one.
2. **Show what they have:** `cast.png` of the last sheet, and one line on each character. For a draft, say what it was waiting for.
3. **Ask what changes,** in one message: what to correct, what to add (characters, animals, places, things, moves, voices, opening and ending), what must stay exactly as it is, and new references if they have some.
4. **Say the plan back** in a few lines, and what stays untouched. For anything bigger than a colour or a voice, wait for a yes.
5. **Open a version.** A saved pack: `update --note "…"`, which copies it to the next version and writes your note under "Changes" in `PACK.md`. A draft is changed directly.
6. **Change only what was asked,** then check it as in Create, step 5. `sheet` lists the pictures that look different now. If one is among them that should not have changed, find out why. The sheet of the version before stays in `out/packs/<name>/v<n>/`, to compare. Make all changes first and then one sheet, not one after each.
7. **Show before and after,** say what changed and what did not, and offer to save as in Create, step 6.
8. **After saving:** the next videos use the new version. Finished videos are history: leave them as they are, and do not offer to move or render them again. If an unfinished video uses an older version, ask whether to move it with `use`.
   With three versions or more, say once that [Squash](#squash) leaves only the newest.

## Squash

1. Run `pack <name> squash`. It changes nothing, and says what would happen. Only the newest saved version stays, with a draft after it. An older one stays only if another pack draws with it, if it was changed after it was saved, or if an unfinished video would break without it. Numbers never change.
2. Show that to the user and ask. Only after their yes: `pack <name> squash --yes`. Versions and their sheets go to `packs/.squashed/<name>/`. Deleting that folder frees the space, and is for the user to decide.
3. **Finished videos are history.** Squash does not touch them. Do not move, check, draw or render them again, and do not offer it. Only if the user wants one of them rendered again, move its version back to `packs/<name>/`.
4. Videos that are not rendered yet go to the newest version. Look at stills of one when work on it goes on. Their files as they were are in `packs/.squashed/<name>/videos/`.

## After a video: suggest what belongs in the pack

What the user corrects in one video would have to be corrected again in the next, unless the pack learns it. So a job with a pack ends with this step, also when they do not ask.

1. **Collect while you work.** Write each change the user asks for, and each flaw you had to fix yourself, as one line under "Corrections" in the `STORYBOARD.md` of the video. A long job is forgotten otherwise.
2. **When the video is delivered, sort them.** Would the next video with this pack need it too?

| It is about | Where it goes |
|---|---|
| A character's look, manner, move or voice, the style, the opening and ending, music and sound, how people stand, a word or gesture to avoid | **The pack.** Suggest it |
| A new friend, place, animal, thing or gesture that worked and can come back | **The pack.** Suggest it |
| This story: its lines, jokes, timing, one camera, one prop | Only this video. Do not suggest it |
| How MotionStudio itself draws, sounds or saves, whatever the pack | Not the pack. Tell the user that it is a matter of the tool |

3. **Look into the pack first.** Leave out what its newest version, saved or draft, has already. If nothing is left, do not invent something: say nothing about it, or one line.
4. **Suggest at most five, the most useful first,** numbered, in the message that delivers the video: what changes in the pack, which correction it comes from, and what it does to later videos. Say which you recommend. Ask once
   whether to add all, some or none.
5. **Only after their yes,** go on with [Update](#update), step 5. They still see the sheet before it is saved, and finished videos stay as they are. After a no, change nothing and do not ask again for this video.

## Use

1. **Which pack:** the one they named. If they named none, list them and let the user choose.
2. **Which video:** the kind (story, explainer, 2D character …), the topic and where it will be watched, asked together with the questions of that kind. Style, characters and voices are settled.
3. Go on with the page of that kind and the main skill. Read `PACK.md` before the storyboard, then `create <video> --pack <name> --preset <preset>`, without `--style`.

`pack.ts` in the project names the version, and scenes import from it:

```
import { pack } from "../pack";
const { raman } = pack.characters;
<Character design={raman} speaker="raman" acting={[...pack.moves.raman.idea(cue), { at: cue + 3, look: "right" }]} … />
```

- `...pack.video` in `video.ts` brings style, voices and music. `music: false` in a pack means that its opening and ending bring their own. What stands after it wins: `style: "whiteboard"` keeps the characters and changes the look.
- `create --preset` brings example scenes with other characters. Replace those, and the voices of their speakers.
- Without `@2`, a new video gets the newest saved version, never a draft while there is a saved one.
- Do not change designs, colours or voices inside a video. That is how a series falls apart. If something is wrong, update the pack.
- At the end, [suggest what belongs in the pack](#after-a-video-suggest-what-belongs-in-the-pack).

## Voices from ElevenLabs

**Ask the user whether they have ElevenLabs voices for the characters.** They copy the id there with "Copy voice ID", or choose from `voices`, which lists their account. Then:

```
pack thenali-raman voice raman <voice id>
pack thenali-raman voice narrator <voice id>
```

- The id is laid over the `voice` in the design. It speaks when `ELEVENLABS_API_KEY` is set. Without the key, the free voice in the design does, so keep a `kokoro` or `like` there.
- The key is never written into a pack, and never typed into the chat: the user sets it on their computer.
- `speed` and `expressive: true`, the livelier model, may stand beside the id in `voices.json`.
- A pack that is saved needs `update` first, so that finished videos keep the voices they have.
- Speaking with these voices costs credits. `voice <project> --check` says how many characters before you ask for a yes.

## Rules of the files

- A pack stands alone: import from `@motionstudio/engine` and its own files, never from a project.
- A picture or recording lies in the pack and is used with `new URL("./art/palace.png", import.meta.url).href`. `asset()` looks in the project and finds nothing.
  A voice to imitate is a path from the workspace: `like: "packs/<name>/v1/voices/raman.wav"`.
- A hat, turban or crown is a drawing of your own as `hair`. Give its `side` a `color` and a `nape` above the ear, or the head has hair there when it turns. `show HairSide` explains it.
- **An opening and an ending belong into the pack whole:** pictures, length, natural sounds and music, with the audio file in the pack (`import music from "./music/opening.wav"`). Export one function that puts them around the scenes of a tale, so that no video builds
  its own. PACK.md also says what music, if any, is under the tale, and how near people may stand.
- Work in shares of the frame, so that everything fits landscape, vertical and square.

Read [character-animation.md](../motion-studio/references/character-animation.md) and [visual-styles.md](../motion-studio/references/visual-styles.md) before you design.
