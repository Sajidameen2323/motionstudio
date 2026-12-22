# Roadmap

A capability counts as supported only when it is in `manifest.json`, tested, and its rendered frames
have been inspected.

## Milestone 1: Foundation (complete)

Workspace, clock, motion tokens, easing, seeded randomness, timeline, scene management, style
contract, command-line tool, inspection, manifest, gallery and checks.

The two styles, `minimal-vector` and `cartoon`, were foundation versions until Milestone 5.

## Milestone 2: Core motion library (complete)

Text, counters and captions, object entrances, idles and exits, path drawing, camera with parallax,
six transitions, backdrops, basic effects, sound effects, music, and narration from ElevenLabs,
Kokoro or your own recordings.

Known limits:

- ElevenLabs is tested against simulated answers only. It has not been run with a real key
- With Kokoro and with recordings, word times inside a phrase are estimated. ElevenLabs supplies
  exact times
- Kokoro is set up for English only, and the bundled fonts cover Latin text only
- One music track
- No automatic check that text stays inside the frame

## Milestone 3: Character animation (complete)

`Character`: three built-in characters and any number of your own, with twelve expressions, sixteen
gestures, eight actions, walking, blinking and lip sync. `PictureCharacter`: characters made from your
own images.

Known limits:

- Percival, Isla and Adaeze speak like real recordings. Marcus and Dave still use Kokoro voices, because no openly
  licensed recordings were found for them
- Characters turn to almost a profile. There is no view from behind
- Seventeen actions with things, such as drinking and pouring. No running or sitting, and a thing is in the hand for
  the whole scene: picking it up from a table is not built yet
- Lip sync knows English sounds. Word times are estimated with Kokoro and recordings, so the mouth can
  be slightly early or late inside a phrase
- `PictureCharacter` can only show poses it has a picture of. It does not cut an image into moving limbs
- Drawing a character after an image is done by hand, or by Claude, as a design. Nothing converts it
  automatically

## Milestone 4: Advanced animation (complete)

Baked physics, particles, advanced effects, eight environments with time of day and weather, 3D that
mixes with 2D, and rendering long videos in pieces.

Known limits:

- Physics is 2D and for solid bodies: no cloth, liquids or soft bodies. Characters are not simulated.
  A hidden fixed body can stand in for one
- 3D offers basic bodies, letters and extruded shapes. Models from other programs cannot be loaded
  yet, and characters stay 2D
- In projects with 3D, the graphics card may round a few pixels by one step of 255 between renders.
  Another card may differ slightly more
- 3D letters cover the two display fonts and Western European characters
- The sky, lamps and weather of a place are fixed. Other looks need your own `place` drawing
- `MotionBlur`, `Echo` and `Glitch` draw their contents several times, so they are slow

## Milestone 5: Visual presets (complete)

Comedy, educational, science, documentary, storytelling and motion graphics presets, each with starter
scenes, and the ten full visual styles.

Known limits:

- Characters keep their own colours and their front view in every style. In `isometric` they stand on
  the grid as thick cut-outs. `IsoScene` blocks are truly isometric
- `3d-motion` shapes flat drawings like plastic. Only `Scene3D` has real depth
- Places keep their shapes in every style. Only their colours and material change
- `IsoScene` sorts blocks by their middle. Very long blocks beside short ones may overlap wrongly
- Materials cost time: see the measurements in `docs/decisions.md`
- Charts show values from 0 up, except `LineChart`. There are no pie, scatter or map charts

## Milestone 6: Claude Skill (complete)

`skill/motionstudio/` with instructions, references and scripts. A fresh Claude session made
`projects/why-bread-rises` with it, and its feedback was worked into the skill and the engine.

Known limits:

- Tried once, on one kind of video, with the storyboard approved in advance
- Claude cannot hear. Voice, music and effects need a person to listen
- It needs this folder on the computer, with Node, FFmpeg and the packages installed
- Few built-in objects: most props and some places are drawn anew for each video
- A character cannot bring a held prop to its mouth by itself. There are seven sound effects, none comic

## Milestone 7: Demonstrations (complete)

Character comedy (`smart-kettle`), science explainer (`why-astronauts-float`), animated infographic
(`all-the-water`), 3D motion graphics (`motionstudio-launch`) and a short story (`little-lighthouse`).
The stills and the contact sheet of each were reviewed, and what they showed was fixed.

Known limits:

- `paper-cutout` is slow at full size: `little-lighthouse` took 29 minutes to render on the test laptop
- Nobody has judged the sound yet. Only its loudness was measured
- Props, places and creatures such as the kettle, the cat and the lighthouse belong to their videos. They are
  not engine parts
- The water figures were read on the USGS page. The spaceflight figures were checked in search results only
