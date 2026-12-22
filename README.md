# MotionStudio

A reusable animation engine, with a command-line tool for checking and rendering videos. It is
designed to be driven by AI coding agents.

Status: all seven milestones are complete. See [ROADMAP.md](ROADMAP.md) for what exists and what does not.

## See what it can do

Render a demonstration with `pnpm ms render <name>`. Each folder in `projects/` has its storyboard.

| Project | Kind | Length |
|---|---|---|
| `smart-kettle` | Character comedy | 35 s, landscape |
| `why-astronauts-float` | Science explainer | 52 s, landscape |
| `all-the-water` | Animated infographic | 39 s, vertical |
| `motionstudio-launch` | 3D motion graphics | 24 s, landscape |
| `little-lighthouse` | Short story | 55 s, landscape |

## Use it through Claude

The skill in `skill/motionstudio` teaches Claude to plan, build, check and render videos with this engine.
Make it available in every Claude Code session:

```
node skill/motionstudio/scripts/install.mjs
```

Start a new session and ask, for example: "Make a 30-second vertical video about why cats purr." Claude shows you a
storyboard first. The command adds a link, so the skill is always the version in this folder. To remove it, delete the
link `motionstudio` in `.claude/skills` in your home folder. If you move this folder, remove the link and install again.

## Requirements

- Node 24 or later, and pnpm 10
- FFmpeg and ffprobe on the PATH

Remotion downloads its own headless Chrome the first time you render.

## Make a video

```
pnpm install
pnpm ms create my-video --format reel --style cartoon
pnpm ms studio my-video
pnpm ms preview my-video
pnpm ms render my-video
```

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
| `motion-graphics` | `motion-graphics` |

Any preset works with any style. The others are `minimal-vector`, `isometric`, `infographic` and
`kinetic`. Render `projects/style-test` to see the same scene in all ten.

## Add a voice

Write `narration` on a scene in `video.ts`, then run:

```
pnpm ms voice my-video --check
pnpm ms voice my-video
```

`--check` shows what would be made, and how many paid characters it would use, without making it.

- **No setup:** Kokoro speaks on your computer. Its 92 MB model is downloaded the first time.
- **Like a recording:** `{ like: "cast/voices/isla.wav" }` speaks with the accent of that recording, also on your
  computer. Its 720 MB model is downloaded the first time, and it needs about 5 to 10 seconds per second of speech.
  The recordings in `cast/voices/` need the credit that `ms voice` prints.
- **ElevenLabs:** set the `ELEVENLABS_API_KEY` environment variable. It is then used automatically and
  spends your account's credits. Its free plan does not allow commercial use.
- **Your own recording:** put the file in `public/` and name it on the line:
  `{ text: "Hello.", recording: "hello.wav" }`.

Choose voices in `defineVideo`:
`voices: { narrator: { kokoro: "am_michael", elevenlabs: "<voice id>" } }`.

## Add a character

```tsx
<Character design="juno" x={600} y={950} speaker="juno"
  acting={[{ at: 0, expression: "happy" }, { at: 1.2, action: "wave" }]} />
```

To let them use something, give it to them and say what they do. Grip, contact, tilt, head and eyes follow the
rules of the action, on every character:

```tsx
<Character design="otto" x={700} y={980} holding={{ right: things.mug() }}
  acting={[{ at: 0, facing: "right", doing: { do: "hold" } }, { at: 1, doing: { do: "drink" } }]} />
```

`speaker` matches the `speaker` of the narration lines, and moves the mouth. Make your own with
`extendCharacter`.

### From your own images

- **Redrawn:** give Claude one clear picture of the whole character from the front, and ask for a
  design. It becomes a `CharacterDesign` that can do everything the built-in characters can.
  Finished ones live in `cast/`, so every project can use them. Give each a `manner` and a `voice`
  with an `accent`, so they also move and sound like themselves.
- **As they are:** use `PictureCharacter` with images that have a transparent background, one per
  pose. Add a version with an open mouth for talking and one with closed eyes for blinking.

Only use images you have the right to use.

## Add a place, physics and 3D

```tsx
const fall = bakePhysics({ seconds: 4, bodies: [floor, ball] });

<Stage>
  <Environment place="city" time="night" weather="rain">
    <Character design="juno" x={700} y={930} />
    <Physical bake={fall} id="ball"><circle r={60} fill="#EE4266" /></Physical>
  </Environment>
</Stage>
<Scene3D shots={[{ at: 0, position: [0, 2, 10] }]}><Text3D>HELLO</Text3D></Scene3D>
```

`projects/night-sky-test` uses all of them together.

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
| `projects/<name>` | One video: storyboard, scenes and assets |
| `skill/motionstudio` | The Claude skill: instructions, references and scripts |
| `cast` | Your own characters, shared by all projects |
| `docs` | Architecture and the reasons behind key decisions |
| `out` | Renders. Not in version control |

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
