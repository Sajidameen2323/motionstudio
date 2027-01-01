<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/logo-on-dark.svg">
  <img src="brand/logo.svg" alt="MotionStudio logo" width="420">
</picture>

# MotionStudio

A skill that lets a coding agent make animated videos, from idea to finished MP4. It works in Claude Code, Codex and other agents that
read [Agent Skills](https://agentskills.io). The animation engine and the command that renders are part of it.

## Requirements

- Node 24 or later
- FFmpeg and ffprobe on the PATH

Remotion downloads its own headless Chrome the first time you render.

## Tools it can use

Every kind of video can be made without them. If one is installed and would improve your video, the agent says what it would add and what the engine would draw
instead, and you choose.

| Tool | What it adds | What it needs |
|---|---|---|
| [Blender](https://www.blender.org) | 3D models with their own shape, realistic glass and metal, exploded views | Version 4.2 or later. Free. Minutes to hours more for each video |
| [ComfyUI](https://www.comfy.org) | Painted places, textures and figures, from a description | A graphics card with about 8 GB, and a model of many GB. Free. It has to be running |
| [rembg](https://github.com/danielgatis/rembg) | Cuts people, products and drawn figures out of their background | About 700 MB, and a model that it downloads the first time. Free |
| [MediaPipe](https://ai.google.dev/edge/mediapipe) | Reads how a person moves in a clip, so that a character can do the same | Python 3.10 or later, about 450 MB. Free. `pnpm ms motion --setup` installs it |
| [Inkscape](https://inkscape.org) | Turns a logo or flat drawing into shapes that stay sharp, arrive in pieces, are drawn by a marker or stand in 3D | Version 1.3 or later. Free |
| [ElevenLabs](https://elevenlabs.io) | Voices with accents, music and sound effects | An account and its key in `ELEVENLABS_API_KEY`. It spends your credits |

- **They ask first.** Blender, ComfyUI, rembg and Inkscape run only after your yes, which counts for one video. Music and effects from ElevenLabs are made only after a yes too.
  Its voices are different: once the key is set, they are used without asking.
- **They run on your computer,** except ElevenLabs, which is an online service. If you point `COMFYUI_URL` at another computer, descriptions are sent there.
- **Nothing is installed for you** unless you agree. Without ElevenLabs, voices are made on your computer, and music and effects are built in.
- **See what is there:** `pnpm ms blender`, `pnpm ms art`, `pnpm ms motion` and `pnpm ms sound`, from a checkout. If a program is not found, set `BLENDER`, `REMBG` or `INKSCAPE` to its program file, or `MEDIAPIPE_PYTHON` to the Python that has MediaPipe.

## Install

**Claude Code**, as a plugin:

```
/plugin marketplace add Sajidameen2323/motionstudio
/plugin install motion-studio@motionstudio
```

**Codex**, or Claude Code from a checkout:

```
git clone https://github.com/Sajidameen2323/motionstudio
cd motionstudio
node skills/motion-studio/scripts/motionstudio.mjs setup
node skills/motion-studio/scripts/install.mjs codex
```

Leave out `codex` for Claude Code, or give the skills folder of another agent instead. This adds links, so do not move the checkout
afterwards. Start a new session of your agent.

## Use

Ask, for example: "Make a 30-second vertical video about why cats purr." The agent asks where it will be watched and in which quality,
unless you said so, then shows you a storyboard. Before the final render it says how long that will take, and what would make it faster. Or choose the kind of video:

| Claude Code | Codex | Makes |
|---|---|---|
| `/motion-studio:animated-explainer` | `$animated-explainer` | One question answered with moving diagrams |
| `/motion-studio:2d-character` | `$2d-character` | Cartoon characters who talk and act |
| `/motion-studio:whiteboard-lesson` | `$whiteboard-lesson` | A lesson drawn step by step |
| `/motion-studio:infographic` | `$infographic` | Charts and numbers that tell a story |
| `/motion-studio:kinetic-typography` | `$kinetic-typography` | Words that move with voice or music |
| `/motion-studio:motion-graphics` | `$motion-graphics` | Launches, adverts, logos and openers |
| `/motion-studio:product-breakdown` | `$product-breakdown` | A product that comes apart, part by part |
| `/motion-studio:animated-story` | `$animated-story` | An invented short story |
| `/motion-studio:documentary-film` | `$documentary-film` | A serious film about something real |
| `/motion-studio:game-lore` | `$game-lore` | The lore of a video game, drawn as anime |
| `/motion-studio:motion-studio` | `$motion-studio` | Anything else |

## Keep a series consistent

A style pack holds the characters, look, signature moves and voices that your videos share. `/motion-studio:style-pack` (Codex: `$style-pack`) leads you through it:

| You say | What happens |
|---|---|
| `/motion-studio:style-pack create` | Claude asks for the name, what it is about, the characters, reference pictures and what must never change, then for look, movement and voices. You agree on a short brief, see every character on a sheet, and Claude offers to save |
| `/motion-studio:style-pack list` | A numbered list of your packs: what they are about, who is in them, versions, and the videos that use them |
| `/motion-studio:style-pack show Village Tales` | Everything in one pack: characters, moves, voices, changes |
| `/motion-studio:style-pack update` | You choose a pack from the list and say what changes. You see before and after, and Claude offers to save it as the next version |
| `/motion-studio:style-pack squash` | Only the newest version stays. Finished videos are not touched. Claude shows what would go, and puts it aside after your yes |
| `/motion-studio:animated-story The cracked pot, with the Village Tales pack` | A video with it. This works with every kind of video |

Each character can have your own ElevenLabs voice: "In the Village Tales pack, give Mo the voice ID …".

- **It stays on your computer,** in `packs/` of your workspace. Git ignores it.
- **You see it before it counts.** `sheet` draws every character from all sides, with every face and move, and nothing is saved before your yes. After an update, only what looks different is drawn again.
- **It learns from your corrections.** When a video is finished, Claude suggests which of the changes you asked for belong in the pack. You decide.
- **Corrections never change old videos.** An update is a new version. New videos use it, finished ones keep theirs until you move them.

```
pnpm ms pack thenali-raman new --title "Thenali Raman" --style cartoon
pnpm ms pack thenali-raman sheet
pnpm ms pack thenali-raman save
pnpm ms pack
pnpm ms pack thenali-raman
pnpm ms create the-kings-cat --pack thenali-raman --preset storytelling --for youtube-shorts
pnpm ms pack thenali-raman update --note "a darker turban"
pnpm ms pack thenali-raman use the-kings-cat
pnpm ms pack thenali-raman squash
```

## Copy a movement from a clip

Film somebody doing something, and a character does the same: a kick, a dance step, a climb down some rocks. Give the agent the clip and say who should do it:

> Here is a clip of me climbing down some rocks: `C:\Videos\climb.mp4`. Make Arun do the same.

The agent reads the movement, checks it against the clip, and draws the scene around it. If several people are in the clip, it shows them with numbers and asks which one you mean.
This needs [MediaPipe](#tools-it-can-use), which is free. The agent asks before it installs it.

| A good clip | Difficult |
|---|---|
| One person, the whole body with the feet | Feet or hands outside the picture |
| From the side or from the front | From behind, or somebody who turns round in the middle |
| The phone still, good light | Dark or blurred pictures, others walking in front |
| One action, at most 30 seconds | Lying down or upside down |

- **It copies** feet, hips, trunk and arms. From the front it also copies knees, bends towards the camera, and which way body and head are turned.
- **It does not copy** the face, the fingers or things in the hand. Say what you want there, such as "worried, with a stick in the right hand".
- **A hidden arm is guessed.** You are told when that is so for much of the clip.
- **Your clip stays on your computer.** It is not sent anywhere. Ask the person in it first.
- **Compare the result with the clip,** and say at which second something is different.

By hand, from a checkout:

```
pnpm ms motion --setup
pnpm ms motion my-video climb.mp4 --name climb --from 1 --to 9 --climb
```

`--climb` is for rocks, stairs and walls, where every step has its own height. Leave it out on level ground. `--seated` is for somebody behind a table or a desk, whose legs are not seen. `--who 2` chooses a person. The command writes `motions/climb.json` into the project,
and a sheet of the clip with the limbs drawn over it. Look at that first, then give the movement to a character:

```tsx
import climb from "./motions/climb.json";

<Character design="arun" x={860} y={900} acting={[{ at: 0 }, { at: 0.5, motion: climb }]} />
```

[character-animation.md](skills/motion-studio/references/character-animation.md#an-action-from-a-clip-motion) explains parts of a clip, slow motion, and the ground under a climb.

## Where your videos are

In a workspace apart from the skill, so that updates never touch them: `motion-studio` in your home folder, with `projects/`, `out/` for renders
`cast/` for your characters and `packs/` for your style packs. Set `MOTIONSTUDIO_WORKSPACE` to use another folder. A checkout that has a `projects/` folder of its own uses that,
and git ignores it.

A finished video goes to the folder you called from, in a folder with its name. Only previews and working files stay in `out/`.

The rest of this page is for using the engine by hand, from a checkout.

## Make a video

```
pnpm install
pnpm ms options
pnpm ms create my-video --for youtube-shorts --quality 1080p --style cartoon
pnpm ms studio my-video
pnpm ms preview my-video
pnpm ms render my-video
```

`render` first says how long it will take, measured on this computer, and whether more power (`--concurrency`) or a lower `--quality` would shorten it. Under a minute it goes on by itself. Otherwise it waits: run it again with `--yes`. `estimate` only measures.

Or start from a kind of video. It comes with scenes that already work, to be rewritten:

```
pnpm ms create my-video --preset comedy
```

| Preset | Style it uses |
|---|---|
| `comedy` | `cartoon` |
| `educational` | `whiteboard` |
| `science` | `3d-motion` |
| `documentary` | `cinematic` |
| `storytelling` | `paper-cutout` |
| `lore` | `anime` |
| `motion-graphics` | `motion-graphics` |

Any preset works with any style. The others are `minimal-vector`, `isometric`, `infographic` and
`kinetic`. `pnpm ms gallery styles` draws the same scene in all eleven.

## Add a voice

Write `narration` on a scene in `video.ts`, then run:

```
pnpm ms audition my-video --voices bm_george,bm_lewis
pnpm ms voice my-video --check
pnpm ms voice my-video
```

`--check` shows what would be made, and how many paid characters it would use, without making it.

- **No setup:** Kokoro speaks on your computer. Its 92 MB model is downloaded the first time.
- **Like a recording:** `{ like: "cast/voices/isla.wav" }` speaks with the accent of that recording, also on your
  computer. Its 720 MB model is downloaded the first time, and it needs about 5 to 10 seconds per second of speech.
  The recordings in `cast/voices/` need the credit that `ms voice` prints.
- **ElevenLabs:** set the `ELEVENLABS_API_KEY` environment variable. It is then used automatically and
  spends your account's credits. Its free plan does not allow commercial use. Every character of the cast
  and every built-in one already has a fitting voice with an accent, from the Voice Library, which needs a paid plan: `voices: { dave: dave.voice ?? {} }`.
- **Music and effects:** with the same key, the agent offers to make music and sound effects for the video, and asks before it
  spends credits. By hand: describe them in the project's `sounds.json`, then `pnpm ms sound my-video --check` and
  `pnpm ms sound my-video`. `pnpm ms sound` says what is available.
- **Your own recording:** put the file in `public/` and name it on the line:
  `{ text: "Hello.", recording: "hello.wav" }`.

Choose voices in `defineVideo`:
`voices: { narrator: { kokoro: "am_michael", elevenlabs: "<voice id>" } }`.

## Use Blender

Put a script into `projects/my-video/blender/`, then:

```
pnpm ms blender my-video --allow
pnpm ms blender my-video chest --at 0,1.5
pnpm ms blender my-video chest
```

[blender.md](skills/motion-studio/references/blender.md) has three complete examples. `--allow` says once that you want Blender for this video, so no agent uses it unasked. `--deny` takes it back. Set `BLENDER` to its program file if it is not found.

## Use pictures, cut-outs and logos

Say what you want in `projects/my-video/art.json`:

```json
{
  "valley": { "prompt": "a misty valley at dawn, hand-painted animation background" },
  "mug": { "from": "photos/mug.jpg", "cutout": "thing" },
  "logo": { "from": "brand/logo.svg" },
  "badge": { "from": "brand/badge.png", "trace": 5 }
}
```

ComfyUI paints the first and has to be running. rembg cuts out the second, and Inkscape makes shapes of the last two. Then:

```
pnpm ms art
pnpm ms art my-video --allow
pnpm ms art my-video
```

`--allow` permits all three. To permit only one, name it: `--allow inkscape`. `Plate` shows the pictures from `public/art/`. `Artwork`, `Artwork3D` and `Sketch` show the shapes from `art/<name>.json`.
[pictures.md](skills/motion-studio/references/pictures.md) explains the file. `COMFYUI_URL` sets another address for ComfyUI. It needs a model: Z-Image Turbo, FLUX.1 schnell and Stable Diffusion XL work without further
settings, any other as a named checkpoint or your own workflow.

## Add a character

```tsx
<Character design="arun" x={600} y={950} speaker="arun"
  acting={[{ at: 0, expression: "happy" }, { at: 1.2, action: "wave" }]} />
```

To let them use something, give it to them and say what they do. Grip, contact, tilt, head and eyes follow the
rules of the action, on every character:

```tsx
<Character design="arun" x={700} y={980} holding={{ right: things.mug() }}
  acting={[{ at: 0, facing: "right", doing: { do: "hold" } }, { at: 1, doing: { do: "drink" } }]} />
```

`speaker` matches the `speaker` of the narration lines, and moves the mouth. Make your own with
`extendCharacter`.

### From your own images

- **Redrawn:** give Claude one clear picture of the whole character from the front, and ask for a
  design. It becomes a `CharacterDesign` that can do everything the built-in characters can.
  Finished ones live in `cast/`, so every project can use them. Give each a `manner` and a `voice`
  with an `accent`, so they also move and sound like themselves.
- **Sculpted:** add `model: { src: new URL("./models/<id>.glb", import.meta.url).href }` to a design in `cast/`
  and run `pnpm ms cast <id>`. Blender builds a 3D body from the design in about 15 seconds. The cast is made this
  way. Blender is not needed to render it. `look="drawn"` on a `Character` shows the drawing instead.
- **As they are:** use `PictureCharacter` with images that have a transparent background, one per
  pose. Add a version with an open mouth for talking and one with closed eyes for blinking.

Only use images you have the right to use.

## Add a place, physics and 3D

```tsx
const fall = bakePhysics({ seconds: 4, bodies: [floor, ball] });

<Stage>
  <Environment place="city" time="night" weather="rain">
    <Character design="arun" x={700} y={930} />
    <Physical bake={fall} id="ball"><circle r={60} fill="#EE4266" /></Physical>
  </Environment>
</Stage>
<Scene3D shots={[{ at: 0, position: [0, 2, 10] }]}><Text3D>HELLO</Text3D></Scene3D>
```

## Add charts and labels

```tsx
<Stage>
  <BarChart items={[{ label: "June", value: 16.6 }, { label: "December", value: 7.8 }]}
    highlight="June" decimals={1} suffix=" h" x={500} y={300} width={900} height={600} />
</Stage>
```

`LineChart`, `ShareBar`, `Pictogram`, `Callout`, `LowerThird`, `Steps`, `SpeechBubble`, `Sketch`,
`IsoScene` and `BigWords` follow the style too. Start them on a spoken word with `useCue("June")`.

## Long videos

Above 45 seconds, `render` works in pieces to keep memory low. If it is interrupted, run the same
command again: finished pieces are kept.

## Inspect a video

`preview` and `render` both inspect the finished file and write a contact sheet to
`out/<project>/`. Automatic checks catch empty, frozen and flashing frames, silent narration and
unsafe sound levels. They cannot judge design, so always look at the sheet and listen to the sound.

Run `pnpm ms --help` for every command.

## Find what the engine offers

`packages/engine/manifest.json` lists every export with its description, props, valid options and an
example. It is generated from the source, and `pnpm check` fails if it is out of date. Run
`pnpm ms gallery` to render a picture of each preview.

## Layout

| Path | Contents |
|---|---|
| `packages/engine` | Reusable animation code, gallery and manifest |
| `packages/cli` | The `ms` command |
| `skills/motion-studio` | The main skill: instructions, references, scripts and an example film |
| `skills/<kind>` | One kind of video each |
| `skills/style-pack` | Characters and looks that videos share |
| `.claude-plugin` | Makes the repository a plugin for Claude Code |
| `cast` | Characters that every new workspace starts with |
| `docs` | Architecture and the reasons behind key decisions |

## Check changes

```
pnpm check
pnpm test:render
```

`check` runs types, lint, unit tests and the manifest check. `test:render` renders real frames and
takes longer.

## Licences

Remotion is free for individuals and organisations of up to three people. Larger organisations need
a [company licence](https://www.remotion.dev/docs/license). The bundled fonts use the SIL Open Font
License.
