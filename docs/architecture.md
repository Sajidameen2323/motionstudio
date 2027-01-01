# Architecture

```
Claude Skill                 reads manifest.json, runs the ms command
Video project                storyboard, scenes, its own assets
Engine                       styles and timeline, built on core
Remotion, Chrome, FFmpeg     frames and encoding
```

Dependencies point downwards only. The engine never imports a project. The CLI reads each
video's plan through the rendered bundle. From the engine it uses types and one file without imports,
`timeline/speech.ts`.

## The one rule

A frame is a pure function of its frame number. Remotion renders frames in parallel and out of
order, so nothing may depend on real time or on an earlier frame. Lint rejects `Math.random`,
`Date.now`, timers, CSS transitions and React Three Fiber's `useFrame`. A render test draws the same
frame twice with another in between and compares the files. Projects with 3D are drawn by the graphics
card, where a pixel may differ by one step of 255, so their test compares pixels.

## Core

- `useClock` gives the time in the current scene. All motion derives from it.
- Tokens (`durations`, `gaps`, `eases`) are named by intent. Times are in seconds, so a video can
  change frame rate.
- `motionAt` and `keyframesAt` are plain functions of time. `useMotion` and `useKeyframes` apply
  them to the current frame and take defaults from the style.
- Because motion is a function of time, it can be sampled at any moment. `velocityAt` derives
  stretch from real movement, and `followThrough` makes a part trail by sampling the past.
- Springs are closed-form curves, so they need no simulation.

A style's tempo scales duration and gap tokens. It does not scale explicit seconds or keyframe
times, because those usually follow content such as narration.

## Timeline

`defineVideo` takes typed scenes and returns a plan: exact frames for every scene, transitions,
narration lines and warnings. Invalid input throws an error that lists the valid choices. The plan is
plain data, stored as the composition's props, which is how the CLI reads it.

Transitions overlap two scenes, so they shorten the total. A scene's `seconds` includes its overlaps.

### Narration and voice

A scene's `narration` is a string, or lines with `text`, `speaker`, `at`, `pause` and `recording`. Each line
gets an id such as `hook-1`.

1. `ms voice` reads the plan and makes audio for every line. A provider turns text into samples and
   word times. A line's own recording always comes first
2. Silence is trimmed, the level is evened out, and the file goes to `public/voice`. Its name is a hash of the
   text, voice and settings, so a line that moves, repeats or returns is not made again
3. `voice.json` maps line ids to files, lengths and word times. `defineVideo` uses them in place of
   estimates
4. If the text or speaker no longer matches, the old audio is not played and a warning says so

`useCue("word")` gives the moment a word is spoken. Animations that start from it stay in sync when
the voice changes.

To add a provider, implement `VoiceProvider` in `packages/cli/src/voice/providers.ts`.

## Characters

Four layers, each knowing only the one before it:

1. `pose.ts`: `Pose` is every control as plain numbers. Expressions set the face, gestures set the hands
2. `acting.ts`: `performanceAt(time, ...)` turns beats, walking and speech into a pose. It is pure, so
   hair trails by asking for the pose a moment ago
3. `design.ts`: a character as data. Poses are written for Juno's body, and `placeHand` carries hands
   over to the same part of any other body
4. `rig.tsx`, `head.tsx` and `hair.tsx`: draw one pose of one design

In a walk each foot gets a list of places to stand, and holds one until its next step. A test checks
that a standing foot never moves.

For lip sync, `ms voice` turns each word into sounds with eSpeak NG, groups them into nine mouth shapes
and takes the opening from the loudness of the audio. This works the same for every voice provider.

A design with `build: "natural"` is drawn by `natural/rig.tsx` instead. `bodyOf` and `limbs.ts` give its joints: there the middle of an arm is a real elbow, and
a foot tips over instead of the leg getting longer. `natural/head.tsx` has the face as points from the front, from 40 degrees and from the side, and `viewOf` blends them for any turn.
Past the profile, `natural/away.tsx` draws the same body from behind: `seenFrom` splits the turn into a side and whether we see the back.
`trunkOf` in `natural/body.tsx` is a solid form: clothes ask it where an angle round the body and a height are seen. `hands.tsx` places every hand of both builds, so contacts are the same.

A design with a `model` is shown by `SculptedRig` instead of `Rig`. `ms cast` runs `packages/cli/blender/character.py`, which sculpts the design in the units of the drawing
and saves each part around its own joint. `limbs.ts` decides how arms and legs bend for both, so a hand is at the same place in either look.
It also keeps poses possible for a person: elbows stay outside under a load on the head, hands do not cross behind a back, and a raised arm is hidden by the head unless it goes to the face. `bendOwnArm` and `bendOwnLeg` give the same joints to figures that packs draw themselves, and `armOverCloth` tells them where an arm comes out from under a scarf.
`sculpt-actor.ts` poses the parts and draws them with one shared WebGL renderer into a canvas inside the SVG. A held thing is still SVG: it lies between a canvas
with the body and one with the fingers.

`PictureCharacter` uses the same acting, but applies only the parts that make sense for a flat image.

## Sound

Every sound plays at half volume in the engine, so several can overlap without distorting. After
rendering, the mix is raised to about -16 LUFS and limited. Studio plays the version before this
step, so it is quieter.

While rendering, `Sound` and `Ambience` report what they play in every frame (`audio/heard.tsx`). `balance.ts` in the CLI
reads those files and compares background and music with the voice, line by line. Music needs no render, because the plan knows it.

Before a render, the CLI settles the sound (`mix` in `renderer.ts`). `settleMusic` in `balance.ts` measures the music against each spoken line and hands the level to `Soundtrack` as input props.
`mixing.ts` makes the files for `makeRoom` and `space` with FFmpeg, in the temporary bundle and never in the project. Studio plays the plan without either.

Built-in sounds of everyday things come from `packages/engine/sounds/natural.ts`, which cuts, softens and levels public domain recordings into several takes each. `Sound` picks a take by the moment, `Sounds` goes through them.
Music comes from `build.ts` and `build-tales.ts` next to it. A user's own set made with ElevenLabs stays in `sound-library/` of the workspace, because its terms forbid sharing the files.

A final render never starts before its time was said (`agreedTime` in `index.ts`). What was said is kept in `out/<name>/render-time.json`, and `--yes` counts only for that.

## Camera

`Camera` moves everything inside it. `Layer` undoes that move and applies its own, scaled by `depth`:
0 is fixed to the screen, 1 moves with the stage, above 1 is nearer to the viewer.

## Physics and particles

A simulation depends on every moment before it, and frames render in any order. So `bakePhysics` runs
the whole simulation once, at 120 steps a second, the first time a tab needs it, and frames look up
positions. Each tab gets the same result. Particles need no simulation: each one's place follows from
its number and the time.

## Environments

A place is a function that returns drawings with a depth. It uses daylight colours only, and
`light.ts` changes them for the time of day, the weather and the distance. Pass your own function as
`place` to add one. To add a built-in one, put it in `places.tsx`.

## 3D

`Scene3D` uses React Three Fiber through Remotion's `ThreeCanvas`, which draws exactly one picture per
frame. The camera is set in the same commit as the objects. Letter outlines are baked into
`packages/engine/fonts` by `build.py`, because the usual loader downloads code while rendering.

## Anime

`anime/` draws figures from flat shapes. `Cel` works out line, shadow and edge of light from the outline with one SVG filter, so a drawing
needs only plain colours. `AnimePortrait` is a face as data (`PortraitDesign`), with places for own drawings behind, on and over it.
`AnimeFigure` puts the same head (`AnimeHead`) on a body: a stance says where hands and feet are, and elbows and knees follow from that.
There is no whole figure: its outline is what players recognise, so a project draws it. Hair and cloth step twelve times a second by
themselves, while the camera stays smooth, so the style's `medium.rate` is 0.

## Styles

A style sets palette, type, shape, motion, default transition, medium, scenery and backdrop. Components
read it with `useStyle` and never hardcode colours. `extendStyle` derives one style from another, and a
scene can override the video's style. The contract holds only fields that code reads today.

The medium is applied in two places, both in `styles/material.tsx`, so a new component needs no code for it:

- `Piece` gives one object its relief: a paper shadow, plastic shading or thickness. `Animate`,
  `Character` and the charts use it. A piece inside a piece is not treated twice.
- `Treatment` covers a whole scene: hand-drawn lines and the texture. `defineVideo` adds it.

`medium.rate` is applied in `useClock`, so everything that uses the clock moves in steps together.

## Presets

A preset in `presets/library.ts` is a set of defaults for `defineVideo`. Anything the video states wins.
Example scenes for each are in `packages/cli/templates`, where they are type-checked like other code.
`ms create --preset` copies them.

## Style packs

`definePack` in `packs/pack.ts` joins a style, characters, their moves and voices, and `pack.video` goes into `defineVideo`. `packages/cli/src/packs.ts` does the rest. A pack is
`packs/<id>/v<n>/` in the workspace, and a project names one version in its `pack.ts`. A saved version is not changed again: `pack.json` holds a hash of its files, and `validate`
warns if they differ. So a finished video can be rendered again as it was, and an update is a copy with the next number. `ms pack <id> sheet` writes a project for one run into `.cache`, which
shows the pack with `packages/cli/pack/sheet.tsx`. `save` refuses a state of which no sheet was made.

A sheet is drawn in parts (`packages/cli/src/sheet.ts`). A first pass goes through every fifth frame without taking a picture: `Marks` in `sheet.tsx` reports a fingerprint of the page, and the sounds that play are
added. A part whose fingerprint is on any earlier sheet of the pack is taken from there, the others are rendered, and the film is joined from the clips. Identical files share their space on the disk. If neither
the pack nor the engine has changed, nothing is started at all. 3D and video cannot be compared on the page, so such a part is drawn again whenever any code changes.

`ms pack <id> squash` (`packages/cli/src/squash.ts`) keeps the newest saved version, a draft after it, and what other packs, kept versions or unfinished videos cannot do without. A video with `out/<id>/<id>.mp4` or its record is finished: it holds on to no version, and its files are not touched. Unfinished ones are pointed to the newest version. The rest is moved to `packs/.squashed`, never deleted, and `validate` and `render` say how to bring a version back.

## Rendering and inspection

Each run makes its own bundle folder and removes it afterwards. Inspection decodes the whole file and
checks size, frame count, frame rate and encoding against the plan. It then looks for empty scenes,
stretches of a second or more with no movement, single-frame flashes, silent narration and unsafe
sound levels.

Long videos are rendered in pieces, and each piece starts with a new browser, which returns all memory.
Pieces wait in `.cache/pieces` under a fingerprint of the code, assets and settings, so a changed video
never picks up old ones. Sound is made in one go and added at the end.

## Adding to the engine

1. Write the component in its system's folder and export it from `src/index.ts`.
2. Document it with a description, `@capability`, `@example` and, for components, `@preview`.
3. Add the preview to `gallery/index.ts`.
4. Run `pnpm manifest`, then `pnpm check`.
5. Render the preview and look at it.

## The skill

The repository is a plugin: `.claude-plugin` names it, and `skills/` holds the main skill, `motion-studio`, and one small skill
for each kind of video, and `style-pack`, which makes what videos share. Those of a kind only settle preset, style and shape, and send the reader to the main skill for everything else.

The user's work is kept apart in the workspace: projects, characters, renders and downloaded models. An update of the plugin replaces
its folder, so nothing of the user's may be in there. `prepareWorkspace` in `packages/cli/src/paths.ts` makes the workspace and links its
`node_modules` to the engine's, so that projects find the engine and there is a single React.

`skills/motion-studio` knows how to make a video, not what the engine contains. For that it reads
`packages/engine/manifest.json` through `inspect-engine.mjs`, and it works through the `ms` command. These two are its only
links to the engine, so either side can change alone. Its scripts are plain JavaScript without dependencies.

`packages/cli/tests/skill.test.ts` compiles every code example in the skill, checks every part it names against the
manifest, and runs its scripts. A renamed component therefore fails `pnpm check` until the skill is corrected.

## Motion from a clip

Optional, and never needed to render a finished project. `ms motion` (`packages/cli/src/motion.ts`) runs `packages/cli/motion/track.py` with the Python in `.cache/mediapipe`, or `MEDIAPIPE_PYTHON`. It follows one person,
takes the movement of the camera out, puts left and right in order, and keeps standing feet at one place. `motions/<name>.json` holds feet, hips and trunk in leg lengths and hands in arm lengths, so it fits every
design. `characters/motion.ts` lays it over the acting in `performanceAt`: feet and trunk after `moveBody`, hands after `moveHands`.

## Blender

Optional, and never needed to render a finished project. It runs only if `tools.blender` in `project.json` is true, which `ms blender <project> --allow` writes after the user has agreed.
A project that already has `blender/made.json` counts as agreed. `ms blender` runs a Python script of the project without a window (`packages/cli/src/blender.ts`), with the helper
`packages/cli/blender/motionstudio.py`. The script gets the size, frame rate and word times of the video as a job file. It leaves `.glb` models and VP9 `.webm` shots in
`public/blender/`, which `Model3D` and `Footage` show. `blender/made.json` records what each file was made for, so `validate` can tell when it no longer fits.

## Pictures

Also optional, with the same permission for each video. `ms art` (`packages/cli/src/art.ts`) reads `art.json`. `comfy.ts` talks to a ComfyUI that is already running, through its HTTP interface, and
`cutout.ts` runs rembg. Pictures are named after a hash of what they were made from and kept in `art/`, so none is made twice, and the chosen one is copied to `public/art/`.
`vector.ts` runs Inkscape without a window and reads its SVG into `ShapeArt`: a list of paths and colours at a common size, so scenes need no SVG parser. The colours of a traced picture are chosen by
`colours.ts`, not by Inkscape, which merges small ones: it gets a picture in stand-in colours that are far apart, and exactly as many scans as there are colours. With one more it leaves colours out without a word.
rembg is always given a model: its default one needs a paid licence for commercial use.
