# Decisions

Versions and licences were checked on 19 December 2026.

| Decision | Reason | Revisit when |
|---|---|---|
| Remotion 4.0.550, exact versions | All Remotion packages must match. Version 5 changes the licence terms | Remotion 5 is released and its terms are reviewed |
| TypeScript 6.0.3, not 7 | `typescript-eslint` 8.76 supports versions below 6.1 | It supports TypeScript 7 |
| React 19.3.1 | React Three Fiber 9.8 needs a version below 19.4 | React Three Fiber supports it |
| GSAP is optional and outside the core | Its licence restricts some tools, and does not mention rendered video | A project needs a GSAP-only feature |
| pnpm with a flat `node_modules` | Guarantees one copy of React and Remotion, and projects need no install | Never, unless projects move out of this repository |
| The CLI runs TypeScript directly in Node 24 | No build step | Node changes type stripping |
| Fonts ship as local files | Renders work offline and never fall back to another font | |
| Default concurrency is one tab per four threads | See the measurements below | Rendering on different hardware |
| Each project calls `registerRoot` itself | Remotion looks for that exact call in the entry file | |
| Kokoro is the voice without a key | Runs offline, its model is Apache-2.0, and the same text gives the same audio. Piper is GPL and each of its voices has its own licence | A clearly better local voice appears |
| Chatterbox Turbo speaks like a recording (`like`) | Respelling sounds for an American or British voice gave weak accents. This model takes the accent from a real speaker. MIT licence, about 720 MB, runs offline. It marks its audio with an inaudible watermark | A lighter or better model appears |
| Reference voices come from openslr.org/83 and /70 | Real Scottish, southern English and Nigerian speakers who recorded for public use. CC BY-SA 4.0, so a credit is needed. No recordings with an open licence were found for an African American voice | |
| ElevenLabs only with `ELEVENLABS_API_KEY` | It is paid. The key is read from the environment and sent only to ElevenLabs | |
| Our own tunes, played on VSCO 2 Community Edition recordings | Sine waves sounded thin. These are real instruments and public domain (CC0), so no credit is needed. Only finished music is in the engine: the 145 MB of recordings stay in `.cache` | A project needs songs or singing |
| A `hush` leaves a tenth of the music | Full silence sounded like a fault | |
| Characters are drawn in code, not images | Any design takes any pose, at any size, with no files to license | |
| One drawing is bent round the head and body to turn | Every design, hair style and outfit turns without a second drawing. It stops before a full profile | A video needs a back view |
| Two builds, `classic` and `natural`, on the same joints and poses | Round bodies with soft arms did not suit every story, and users asked for the quality of an illustrated character sheet. Old videos keep their look, and every pose, contact and mouth works for both | |
| Actions are rules in `doings`, not poses | A pose fits one body. A rule says which point must meet which, so it holds on every character, and tests measure it | |
| 3D shadows on the floor come from straight above | From the main light, floating letters threw a hard slab behind them | |
| Lip sync from phonemes and loudness, not Rhubarb | `phonemizer` is already installed for Kokoro, the words are known, and it needs no extra program | Recordings without a script |
| Planck, a port of Box2D, for physics | Stable stacks and hinges, MIT licence, and no separate download while rendering | 3D physics is needed |
| Three, React Three Fiber and `@remotion/three` only | The larger helper library, Drei, and a post-processing library were planned, but nothing needed them | A scene needs bloom or loaded models |
| 3D on the graphics card, 2D in software | See the measurements below | Rendering on different hardware |
| Styles change the material with SVG filters | Every existing drawing gets paper, plastic or marker without being drawn again | A style needs different shapes |
| Presets are defaults plus starter scenes, not scene generators | Finished scenes made from a form all look alike. Starters are meant to be rewritten | |
| Versions of a style pack are whole copies, named in the project | A link to the newest one would change finished videos, and a copy in each project would drift apart | |
| The sheet of a pack compares the page, not files or pixels | Files change without changing a picture, and pixels need the render that should be saved. Measured on a pack with 60 parts: 35 seconds to compare, 7.6 minutes to draw all | |
| Squashing a pack moves versions away and keeps the numbers | Videos name a number, and a version that is deleted cannot be brought back: packs are not under version control | |
| Charts name every mark and highlight one | Colours alone fail for colour-blind viewers, and a video has no time for a legend | |
| 3D letter outlines are cleaned when they are made | Variable fonts draw strokes across each other. With depth, the overlaps filled in the letter | |
| Light is see-through in its colours, not in a group | A see-through group over a dark picture showed its edges as a box | |
| Sound is levelled after rendering | Loudness can only be measured on the finished mix | |

Kokoro's `phonemizer` package contains eSpeak NG, which is GPL software. It runs only on this computer
while making audio and is not part of any video. Review this before distributing MotionStudio itself.

## Voice measurements

Kokoro (q8 model) on the same laptop: about 1.3 seconds of work per second of speech, and 0.4 GB of
memory.

## Render measurements

Test video, 300 frames at 1920x1080, on an i7-10510U with 8 threads and 7.8 GB of RAM. One run each,
so treat small differences as noise.

| Tabs | Seconds | Frames per second |
|---|---|---|
| 1 | 43.0 | 7.0 |
| 2 | 36.1 | 8.3 |
| 4 | 43.8 | 6.9 |

Milestone 2 test video, 578 frames with sound, 2 tabs: 42.6 seconds, 13.6 frames per second.

Milestone 3 test video, 792 frames with two characters and sound, 1 tab: 83.2 seconds, 9.5 frames per
second. Memory use rose by 0.9 GB.

Graphics card against software, 2 tabs, frames per second including start-up:

| Content | Software | Graphics card |
|---|---|---|
| 3D, 60 frames | 2.8 | 6.9 |
| Characters, 120 frames | 9.9 | 7.3 |
| Environments, 60 frames | 6.7 | 5.7 |

Milestone 4 test video, 870 frames of 2D and 3D with sound, 2 tabs on the graphics card: 100.5 seconds in
one go with 0.9 GB more memory in use, and 128.5 seconds in three pieces with 0.6 GB.

Milestone 5, half-size previews of the same kind of scene in each style, 2 tabs. Materials are what costs time:

| Style | Frames per second |
|---|---|
| `minimal-vector` | 14.2 |
| `cinematic` | 7.9 |
| `isometric` | 6.9 |
| `whiteboard` | 4.7 |
| `3d-motion` | 3.6 |
| `paper-cutout` | 3.3 |

At full size, `little-lighthouse` (1663 frames in `paper-cutout`, with rain and dozens of boats) ran at 1.0 frame per second: 29
minutes for 55 seconds. `motionstudio-launch` (735 frames, 3D) ran at 11.5.

System memory use rose by 0.2 to 0.4 GB, and by 0.9 GB for the Milestone 2 video. That figure includes other programs.
