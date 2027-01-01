# Changelog

The engine version is recorded in each project's `project.json`. `ms validate` warns when it differs.

## Unreleased

- `ms pack <name> sheet` draws only what looks or sounds different from earlier sheets of the pack, lists those pictures, and joins the film from old and new parts. Without a change it is done in two seconds. An interrupted run goes on where it stopped. The first sheet after this update is drawn as a whole
- `ms pack <name> squash` keeps only the newest saved version of a pack, and with `--yes` puts the others aside in `packs/.squashed`. Finished videos are history: nothing of them changes, and to render one again its version is moved back. Videos that are not rendered yet go to the newest version
- Arms bend as a person's do: elbows stay outside when hands are on the head or carry something there, also in three-quarter views and from behind, and hands do not cross behind a back. An arm that is too short for a place above the head goes up beside the face, not over the eyes. With the classic build, the head hides a raised arm behind it, and a hand
  goes in front of the face only if it is sent there. Videos with raised arms or people seen from behind look different when they are rendered again
- `bendOwnArm` and `bendOwnLeg`: elbows and knees for figures that a pack or a video draws itself
- `armOverCloth`: what lies on top where an arm of such a figure meets a scarf, a collar or a shawl. The cloth covers an arm that hangs, and a raised one comes out over it
- `ms motion <project> <clip>` reads how a person moves in a clip, and `motion` in `acting` lets any character do it, mirrored if they are turned the other way. It needs MediaPipe, which `ms motion --setup` installs into the workspace. The clip stays on the computer. `--climb` is for rocks, stairs and walls: every step keeps its height. From the front elbows, knees, toes, the turn of body and head and bends at the waist are read too, and drawn as the camera saw them. `--seated` is for somebody behind a table: the character keeps its own legs, and hands bend at the wrist as they did. `--marks arm.json` takes the places of an arm that the reader cannot see
- `Character` has a `table`: what it sits or stands behind, drawn over the lap and under both arms, so that a hand can lie on it. Only for the natural build
- Seen from the side, the far arm is behind the body. Before, it was drawn in front when its hand was near the belly, and both arms seemed to come from one shoulder. Videos with side views look different when they are rendered again
- `move` in `acting`: any action of the whole body from its extremes, such as a kick, a throw, a leap, a fall or a push. Wind-up, arcs, balance, knees, take-off, gravity, landing, swing-out and the answer of the free arms are worked out, for every character. `hitAt` tells when each extreme is reached
- Skirts, saris and coats lie on a raised leg and follow it. A far hand that holds something in front of the thigh shows its whole arm. `preview` and `render` warn about a hand that comes out of the body without its arm, and about a foot that does not get to its place
- Characters move as people do. New ease `natural`, now the default of `acting`: speed rises and falls like a bell. Without `duration`, a hand takes longer for a longer way (0.42 to 0.85 seconds) and a body for a larger turn. The elbow swings along and no
  longer flips from one frame to the next, and a movement that is interrupted runs on into the next. Beats without `duration` arrive up to 0.35 seconds later than before, so finished videos look different when they are rendered again
- The natural build has new hands: one hand with joints for all shapes, which opens, closes and points finger by finger
- New hand shape `palm`: flat and turned up, for what stands on it
- The far arm of a turned body comes from behind it, so that a shawl no longer cuts it in two
- `preview` and `render` warn about arms that move too fast to follow and about things that float at a hand, and write `moves-1.png`: the fastest movements, frame after frame
- Turned to a side, gestures of the natural build go to that side. Before, the near arm of `point-up`, `cheer`, `startle`, `open-arms`, `explain`, `shrug` and `peace` went through the face or stuck out behind the head. `to-self` touches the chest from every side, and a
  far hand on the chest is drawn over a shawl, with its elbow in front. Videos that use these gestures look different when they are rendered again
- `preview` and `render` write `poses-1.png` and so on: every new pose of every character, large. They also list hands that close round nothing, arms behind the own back, and hands that do not get to their place
- Skill `style-pack` leads through packs step by step: it asks for name, references and descriptions, agrees on a brief, shows the sheet and offers to save. Procedures to list, show, update and use
- `ms pack` lists packs with a number, what they are about, their characters and videos. `ms pack <name>` shows one. `ms pack <name> save` is the new name of `approve`, which still works
- Characters have a second build, `build: "natural"`, drawn like an illustrated character sheet: real proportions, a face with a true profile, arms and hands with shape, soft
  light, and cloth with folds and woven borders. New built-in
  characters `arun` and `mira` use it, and so do the templates and new style packs. Every expression, gesture, action, `doing` and the lip sync work with it
- For that build: tops `shawl`, `kurta`, `coat` and `sari`, `dhoti` and `gown`, `drape`, `sash`, `brocade`, turbans with a plume and crowns, `juttis` and bare feet, hair `braid`, `topknot`
  and `long`, flowers, bangles, beads, and `ears`, `iris`, `lashes`, `wrinkles` and `mark` of the face. In a wide step the heel comes up and the leg keeps its length
- The natural build can be seen from behind (`facing: "back"`, `"back-left"`, `"back-right"`) and sit (`sit: true`, `seatHeight`). `outfit.straps` and `outfit.bag`
- Characters made before keep the classic build and look exactly as they did
- Style `anime` and preset `lore`, for the story behind a game: ink lines, hard shadows, glowing edges. `ms create <name> --preset lore` makes a working example
- `AnimePortrait` (haircuts, moods, blinking, speech, wind), `Cel`, `AnimeSky`, `SpeedLines`, `Slash`, `ImpactFrame`, and `Plate` for finished paintings
- `AnimeFigure`: a whole person from the same design as the portrait, from the front or behind, in eight `stances`, with weapons that lie in the hand, cloak, `silhouette`, and an arm that can be lost
- Clearer anime faces: larger eyes with a point of light, thicker lines on small heads, a scarf and hair light that look drawn. `Cel` has `flat`
- Preset `lore` is told by `bm_lewis`, a deep voice, at 0.88 speed
- Tracks `dusk` (koto, flute, low strings: loss and mystery) and `clash` (war drums: battles), calculated by `sounds/build-tales.ts` without any download. Preset `lore` uses `dusk`
- **Changed:** the `riser` still peaks at the same moment, but now dies away instead of stopping dead. It is 1.6 seconds long
- Fixed: on Windows `ms voice` sometimes froze after it had written everything
- `ms audition <project> --voices a,b` speaks the longest line in several free voices, with pace and pitch. `ms voices` lists the voices of the ElevenLabs account
- **Changed:** every preset has an ElevenLabs narrator that fits it, and `ms voice` stops before it pays for a speaker without a chosen voice. Before, the stock voice spoke
- Skill: "Casting", rules for a voice and a track that fit the story, and rules for clear anime pictures
- Skill `game-lore`, with `anime-art.md`: how to look at real pictures of a game, write down what makes it recognisable, and draw it anew
- `ms sound <project>` makes music and sound effects with ElevenLabs from the project's `sounds.json`. `--check` shows what it would cost, every take is kept, and
  `ms sound` alone says whether ElevenLabs is available
- **Changed:** music without a `volume` or `duckTo` is now measured against the voice, line by line, and stays 10 dB below it (`under`), so it no longer sinks away.
  **Existing projects that use the music of their preset sound different when rendered again.** Write `volume` and `duckTo` to set the level by hand, as before
- `makeRoom` in `music` takes the range of the voice out of the music while someone speaks
- `space` on a scene or a line puts voices into a `room`, a `hall` or a `cave`
- `preview` and `render` warn about a hit so loud that music and voice are pushed down with it, and `validate` about music more than 14 dB below the voice
- Fixed: two renders started at the same moment could stop one of them with "no such file"
- Skill `product-breakdown`: a product comes apart in 3D and its parts are named. It uses engine shapes, a model of the user, or Blender, whichever is enough
- `blender.md`: "Taking a thing apart", a complete exploded view. The storyboard now says what 3D objects are made with, and why
- `ms options`, and `ms create --for youtube-shorts --quality 1080p`: destination and quality are chosen by name and kept in `project.json`. `render` follows the quality:
  `720p`, `1080p` or `4k`. `--format` still works
- `ms estimate <project>` measures short samples and says how long the render will take, and whether more tabs or a lower quality would really be faster
- **Changed:** `ms blender <project> <script>` needs a permission for each video: `ms blender <project> --allow`. Projects that already have files from Blender go on as before
- `ms art <project>` makes the pictures that `art.json` asks for: ComfyUI paints them and rembg cuts figures out, both on the user's computer. `ms art` says what is there.
  Each needs a permission for each video: `ms art <project> --allow comfyui`, `--allow rembg`, `--allow inkscape`, or `--allow` for all. Every take is kept
- Logos and flat drawings become shapes, with Inkscape: an SVG as `from`, or a picture with `trace` and a number of colours. `Artwork` shows them, `Artwork3D` makes them
  solid, and `shapesAt` hands them to `Sketch`
- **Changed:** `Sketch` draws a shape of several lines, such as an "o", line by line. It drew them all at once, with the pen on one of them
- Fixed: `Extrude` tore the face of shapes with corners closer together than their bevel is wide
- `pictures.md`: when a painted picture is worth it, how to ask, and how to write `art.json`
- `--scale` goes up to 2
- `ms pack <name> voice <who> <id>` gives a character of a pack, or its narrator, an ElevenLabs voice. It is kept in `voices.json` of the pack
- Style packs: `ms pack <name> new`, `sheet`, `approve`, `update` and `use`, and `ms create --pack <name>`. A pack holds the characters, look, moves and voices of a series, in the
  workspace only. Each video keeps the version it was made with. `definePack` in the engine, and the skill `style-pack`
- `HairSide` has `color`, for turbans and hats drawn as `hair`
- Skill: the agent asks for destination and quality unless the request says them, asks before it uses Blender, and says how long the render will take before it starts
- Skill: with the storyboard, the agent offers music and effects from ElevenLabs if it is available, and makes nothing before a yes
- **Changed:** the built-in effects are recordings of real things in the public domain, softened, with several takes each. `whoosh`, `pop`, `tick`, `thud`, `scribble`, `clink`, `step` and `pour` keep
  their names and **sound different when an existing project is rendered again.** `sounds.thud.src` is now `sounds.thud[0].src`
- New effects: `drop`, `bubble`, `splash`, `page`, `paper`, `card`, `tap`, `lid`, `click`, `typing`, `message`, `buzz`
- `Sounds`: one kind of sound at many moments, such as messages that pile up, each a little different. `take` on `Sound` picks a recording
- Skill: a way to choose natural sounds instead of general ones. `validate` warns about a video that lives on `whoosh`, `pop` and `thud`
- `ms sound --library`: the user's own set of ElevenLabs sounds, paid for once and shared by all videos through `"from"` in `sounds.json`
- **Changed:** `ms render` says how long it will take before it starts. Above a minute it stops there and goes on with `--yes`. `preview` and `render` print how much time is left

## 0.12.0 - 2026-12-23

The cast is sculpted in Blender, and every character has an ElevenLabs voice. **Existing projects that use the cast show the new models when rendered
again.** Put `look="drawn"` on a `Character` to keep the drawing.

### Engine

- A `CharacterDesign` can have a `model`. `Character` then shows the sculpted body, with the same acting, lip sync, contacts and held things
- Styles with hand-drawn lines, such as `whiteboard`, still use the drawing. `look` chooses one or the other
- Juno, Otto and Bea have a `voice`: Australian, Austrian and Southern American. They are still drawn
- Accents `southern`, `australian` and `german` for the free voices

### Cast

- Models of Dave (three outfits), Adaeze, Isla, Marcus and Percival in `cast/models/`
- An ElevenLabs voice for each, chosen by character and with their accent: Isla is Scottish, Marcus African American, Adaeze Nigerian, Percival
  upper-class English and Dave Californian. Used when `ELEVENLABS_API_KEY` is set. These are from the Voice Library, which needs a paid plan

### Command

- `ms cast [character...]` sculpts the characters of `cast/` that have a `model`, if Blender is installed

## 0.11.0 - 2026-12-23

Blender where the engine is not enough, and attention as the core of every storyboard. Nothing that existed has changed, so older projects look the same.

### Engine

- `Model3D`: a .glb model, lit and moved by the engine, with `parts` that turn on a word
- `Footage`: a rendered shot or a recording, also a transparent one

### Command

- `ms blender <project> <script>` runs a Python script of the project in Blender, if it is installed. The script knows the size of the video and the
  second of each spoken word. `--at` shows frames, `--draft` is quick, and an interrupted render continues
- `validate`, `preview` and `render` warn about a shot that is a draft or no longer fits the words

### Skill

- `attention.md`: how to stop, hold and reward a viewer, with what is measured and what is experience. The storyboard now starts from it
- Sound is planned from what the viewer should feel, with a table for each part of a video, for each moment, and for the mix
- `blender.md`: when Blender is worth it, and how to use it

## Skill 0.10.0 - 2026-12-23

The repository is now an installable skill, for Claude Code, Codex and other agents. The engine is still 0.9.0.

- Eight kinds of video as skills of their own, such as `motion-studio:2d-character` and `motion-studio:animated-explainer`
- Projects, characters, renders and models live in a workspace outside the engine, `~/motion-studio` unless `MOTIONSTUDIO_WORKSPACE` says
  otherwise. A checkout that already has a `projects/` folder goes on using it
- The skill no longer changes the engine while it makes a video
- `setup` installs what the engine needs. `check <project>` checks one video. `install.mjs codex` installs for Codex
- The example projects are no longer in the repository. The code of `two-bombs` stays as an example of a serious film
- **Fixed:** `ms still`, `preview` and `render` failed on Windows when FFmpeg could not find a font for the time labels

## 0.9.0 - 2026-12-22

Serious 3D films with people, taken from `two-bombs`.

### Engine

- `Film3D`: 3D pictures with sun, haze, beams, a lens and a colour grade. `filmLights`: seven kinds of light. `Water3D`, `smokeColumn`
- `Figure`: a sculpted person with real proportions, clothes and hands. `walkAt` and `strideAt` walk without sliding feet, `figureMoves` fall, sit up
  and get up, `posesAt`, `valuesAt` and `breathAt` for movements of your own. `Crowd`: hundreds of people
- `Builder`, `surface` and `vectors` for places and things in that look
- `Captions`: `bare` for films, and `strong` words
- **Fixed:** `ms still`, `preview` and `render` stop when a shader does not compile. Before, its shape was missing without a word
- 3D is not drawn during the pass that collects the sound, so long 3D films finish sooner. Browser warnings no longer fill the screen
- `ms still --name` keeps pictures for a comparison
- **Fixed:** the cache of the bundler grew to many gigabytes. It now stays below 2 GB

### Skill

- A look test and a moving test, both approved, before a film with a new look is built
- Rules for tragedies and real lives, and a guide for figures, film light and shaders

### Projects

- `two-bombs`: the man who survived two atomic bombs

## 0.8.0 - 2026-12-20

Answers to the review of the five videos: pauses, voices, hands, turning, sound and shadows.

### Engine

- Characters turn: `facing` in `acting`, and by themselves when they walk, look aside or work
- `doing`: seventeen actions (`drink`, `pour`, `eat`, `call`, `read`, `type`, `press` and more). Each has rules for grip, contact, tilt, order,
  eyes and face. Tests measure the contact on every character, in both hands and directions
- `things`: mug, kettle, phone, pen, spoon, snack, book, box and bag, which know how they are held. `Mug` as a drawing of its own
- Hand shapes `hold`, `grip` and `carry`, with fingers round the thing. Hands move in curves and trail, hanging things swing
- `reach` brings a hand to a place on the body or the stage
- All music is new: longer, fuller, and played on recorded instruments. New effects: `clink`, `pour`, `sip`, `step`, `sting`
- **Changed:** `hush` lowers the music and no longer stops it. Scenes end sooner after the last word
- **Fixed:** 3D letters threw a hard shadow behind them. Shadows on the floor are now soft and directly below (`shadowFrom`)
- `sounds/score.ts`: when words are spoken, players for the recorded instruments and a mix set against the voice, for a score of a film's own
- `Ambience`: sea, wind or a street that fades, loops and moves below speech by itself
- `viewAt` gives the place of the 3D camera, for your own shaders

### Voice and sound

- `like`: a voice that speaks like a recording, with its accent. Percival, Isla and Adaeze use it
- `say`: another spelling or a sound for the voice, while the caption stays
- Long pauses inside a line are shortened, and speech is cleaned and evened out
- `ms` warns about every stretch without any sound
- `ms validate` compares the music with the voice. `ms preview` and `ms render` also compare the background, and say how much to lower it
- **Changed:** sounds end naturally. An effect fades with its scene and is no longer chopped, `hush` and ducking move softly
- `sounds` on a scene: effects that begin before the cut or ring on after it. `seconds` on `Sound`: a soft end where you want it
- **Fixed:** the music of all presets was too quiet to hear. It is now about 10 dB below the voice
- The tools find music that stops dead, effects that are cut off, too loud or not heard, and pictures with almost nothing to see
- `create` accepts a folder that holds only notes, so the storyboard can come first
- They also warn about music that nobody would hear on a phone, because it is too quiet or too deep
- `expressive`: a livelier ElevenLabs voice that reads a whole scene in one take. Words are timed by when they are heard

### Projects

- `smart-kettle` made again with all of this
- `too-big-to-see`: an Ice Age flood, with a score that follows the story
- `vanished-sea`: a science Short with the real sea floor as a landscape, and captions, labels and sounds of its own

## 0.7.0 - 2026-12-20

Five demonstration videos, and what making them showed was missing.

### Engine

- `hush` on a scene stops the music for a moment, between times or spoken words
- `Text3D` letters can arrive one after another: `enter`, `at` and `gap`
- **Fixed:** many 3D letters, such as M and N, were partly filled in. All ten fonts were made again without
  crossing outlines, and a test guards them
- **Fixed:** the `rise` reveal showed the second line of a text too early
- **Fixed:** `ShareBar` gives all its shares the same number of decimals, so they add up

### Projects

- `smart-kettle`, `why-astronauts-float`, `all-the-water`, `motionstudio-launch` and `little-lighthouse`

## 0.6.0 - 2026-12-20

The Claude skill, and what its first trial showed was missing.

### Skill

- `skill/motionstudio`: instructions, ten references, and scripts that look up what the engine has, run `ms` from any
  folder and install the skill. Tests compile its code examples and check every part it names

### Engine

- `landmarksOf` gives the height of a character's eyes, mouth, chin, shoulders and hips, and its widths
- **Changed:** the ground of vertical videos is at 70% of the height, not 82%, so captions no longer cover the feet.
  `groundOf` therefore needs `width` as well. Pass `ground` to `Environment` to keep the old height

### Command line

- `ms still --at 2,4.5,9` takes several moments and joins them into `stills.png`
- The manifest explains each character, style and preset
- `ms voice` no longer warns about a preset's narrator who has no lines
- Helper scripts (`*.mjs`) inside a project pass lint

### Projects

- `why-bread-rises`: made by a fresh Claude session from one sentence, with the skill as its only guide

## 0.5.0 - 2026-12-20

Ten full visual styles and six kinds of video.

### Engine

- Styles: `motion-graphics`, `3d-motion`, `whiteboard`, `paper-cutout`, `isometric`, `cinematic`,
  `infographic` and `kinetic` join `minimal-vector` and `cartoon`, which look exactly as before
- A style now also has a `medium` (line, relief, texture, poses per second), a `scenery` colour and a
  `backdrop`. Characters, objects, charts, headlines and places follow it by themselves. Custom styles
  written out in full need these three fields. Those made with `extendStyle` do not
- `presets`: comedy, educational, science, documentary, storytelling and motion graphics.
  `defineVideo({ preset })` sets style, music, narrator, captions, transitions and pace
- `BarChart`, `LineChart`, `ShareBar` and `Pictogram`
- `IsoScene`, `Sketch`, `BigWords`, `Callout`, `LowerThird`, `Steps` and `SpeechBubble`
- `Piece` and `Treatment`, for using a style's medium by hand
- Backdrops `bands`, `isometric` and `spot`. Music `romp`, `ember` and `pulse`
- `Text3D` has letters for the headline font of every style

### Command line

- `ms create --preset <name>` starts from example scenes

### Projects

- `style-test`: acceptance video. One scene in all ten styles

## 0.4.0 - 2026-12-20

Advanced animation: physics, particles, full backgrounds, 3D and long videos.

### Engine

- `bakePhysics` and `Physical`: falling, bouncing, stacking, swinging and hinges, simulated once and
  then looked up. `impacts` gives the time and place of every collision, for sounds, dust and shake
- `Particles`: confetti, sparks, smoke, dust, bubbles, embers, sparkles and drops
- `Glow`, `Spotlight`, `Glitch`, `MotionBlur` and `Echo`
- `Environment`: eight living places, or your own drawing, by day, at sunset or at night, with rain,
  snow, leaves or fog. Characters take on the colour of the light. In a `Camera` it has depth
- `Scene3D` with `Solid`, `Text3D`, `Extrude` and `Move3D`, four lightings and five finishes. It is
  transparent, so it can lie between 2D stages. `screenPointAt` ties 2D labels to 3D objects

- Character designs: `cap`, `aviator` glasses, dark lenses, short `boxed` beard, `broad` nose, `hoodie`
  and `camo` tops, short sleeves, cropped trousers, sandals and a chest `badge`
- Gestures `thumbs-up`, `peace`, `open-arms` and `type`, the action `type`, and `glasses` in a beat: on, up or down
- A hand raised to the chin keeps its elbow lower, so the forearm covers less of the face

- `manner` on a character: energy, pace and posture, applied to everything they do. `voice` keeps
  their voice and accent with them
- Hair `waves`, `parted`, `fade`, `puff` and `locs`, tops `suit`, `print` and `varsity`, `high-tops`,
  a `goatee`, `earrings` and a `chain`

### Command line

- Videos above 45 seconds are rendered in pieces, each in a fresh browser, and joined without
  encoding the picture again. An interrupted render continues where it stopped. `--piece <seconds>`
  sets the length
- Projects that use `Scene3D` are drawn by the graphics card
- `accent` on a Kokoro voice: `scottish`, `english-upper`, `nigerian` or `african-american`. Voices
  without an accent keep their existing audio
- Finished videos stay below -1 dB also after the sound is compressed. Some reached 0.2 dB before

### Projects

- `night-sky-test`: acceptance video. Dave, Marcus, a 3D solar system and a tower of boxes
- `cast/`: your own characters, shared by all projects: `dave` (also `daveCap` and `daveCasual`), `isla`,
  `percival`, `adaeze` and `marcus`
- `cast-intro`: the five of them and a broken coffee machine
- `cast-look-test`: stills. `dave-intro`: a short acted scene

## 0.3.0 - 2026-12-19

Characters.

### Engine

- `Character`: drawn characters directed with `acting` beats. Walking feet stay planted, hair and
  hands trail behind, and eyes blink and wander without being told to
- Built-in characters `juno`, `otto` and `bea`, and `extendCharacter` for new ones: colours,
  proportions, seven kinds of hair or your own drawing, glasses, facial hair and outfits
- Twelve `expressions`, twelve `gestures` and seven `actions`, which combine freely
- Lip sync from the sounds and the loudness of a speaker's lines. Until there is audio, the mouth
  moves from the spelling
- `PictureCharacter`: the same acting and lip sync for your own images
- Narration lines accept `pause`

### Command line

- `ms voice` adds mouth movement to `voice.json`. Run it again on older projects: existing audio is
  reused

### Projects

- `character-look-test`: the approved design study for Juno
- `conversation-test`: acceptance video, a comedy scene between two characters

## 0.2.0 - 2026-12-19

Core motion library, sound and voice.

### Engine

- Typography: `Text` with four reveals and emphasis marks, `Counter` and `Captions`
- Objects: `Animate` with nine entrances, seven exits and five idles, `Draw` and `Travel`
- Camera: `Camera` with shots, shake and handheld sway, and `Layer` for parallax
- Transitions: `push`, `sweep`, `zoom` and `iris`
- Effects: `Backdrop`, `Burst`, `Ripple`, `Grain` and `Vignette`
- Audio: `Sound`, seven built-in effects, the `drift` music loop, and music that lowers under speech
- `useCue` and `useNarration` time animation from spoken words
- `defineVideo` accepts `voice`, `voices`, `music` and `captions`. A scene can take its length from
  its narration with `seconds: "narration"`

### Command line

- `ms voice` makes narration with ElevenLabs or Kokoro, uses supplied recordings, and reuses
  unchanged lines
- `preview` and `render` bring sound to about -16 LUFS and limit its peaks
- Inspection reports loudness, silent narration and possible distortion

### Changed

- Planned lines have `seconds` and `measured` in place of `estimatedSeconds`
- Narration without `at` now starts after the incoming transition

### Projects

- `motion-library-test`: nineteen-second, four-scene acceptance video with narration and music

## 0.1.0 - 2026-12-19

First foundation release.

### Engine

- Scene clock, motion tokens, eleven named easings, keyframes, stagger and seeded randomness
- Squash and stretch, follow-through, velocity and oscillation helpers
- `defineVideo`: typed storyboards with validation, scene timing, `cut` and `fade` transitions, and
  narration lines. Narration produces no audio yet
- Landscape, reel and square formats with safe areas
- Style contract with `minimal-vector` and `cartoon` foundation styles, and `extendStyle`
- Generated manifest and a six-preview gallery

### Command line

- `create`, `validate`, `preview`, `render`, `still`, `inspect`, `studio`, `gallery` and `manifest`
- Inspection of every render: file checks, empty, frozen and flashing frames, and contact sheets

### Projects

- `foundation-test`: ten-second, three-scene acceptance video
