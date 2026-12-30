---
name: motion-studio
description: Makes animated videos in code with the MotionStudio engine, from idea to finished MP4. Covers cartoon characters that talk and act, explainers, whiteboard lessons, animated infographics and charts, kinetic typography, 3D and 2D motion graphics, product breakdowns, serious 3D films with sculpted human figures, isometric, paper-cutout and cinematic stories, anime-style game lore, with voice, music, captions and sound effects, in landscape, vertical or square. Use when the user asks to make, plan, storyboard, edit, fix or render an animated video, reel, short, explainer, advert, cartoon or animated story, or mentions MotionStudio or one of its projects.
---

# MotionStudio

MotionStudio is a library of animation parts (characters, places, charts, type, camera, 3D, sound) and
a command that renders them. You direct: idea, storyboard, staging, timing. The engine animates.

**What every video is for:** somebody who could leave at any second, and stays. Each decision, from the first frame to the last sound, answers one question: *why would they
keep watching now?* [attention.md](references/attention.md) is the core of this skill. Read it before every storyboard, also for a longer or a serious video.

## Tools

Run these from any folder. `<skill>` is the folder of this file.

| Command | For |
|---|---|
| `node <skill>/scripts/inspect-engine.mjs` | Everything the installed engine has, one line each |
| `node <skill>/scripts/inspect-engine.mjs show Camera bea` | Props, valid names and an example. Also explains one character, style or prop |
| `node <skill>/scripts/inspect-engine.mjs find rain` | Search. "Nothing" means the engine does not have it |
| `node <skill>/scripts/motionstudio.mjs <command>` | `setup`, `options`, `create`, `validate`, `voice`, `still`, `preview`, `estimate`, `render`, `check`, `audition`, `voices`, `art`, `blender`, `motion`, `cast`, `pack`, `sound`. `--help` lists all |

**The first time**, run `setup`. It installs the engine's packages and checks for FFmpeg. It needs Node 24, and
downloads several hundred MB, so tell the user before.

The second script prints two folders. **MotionStudio** is the engine. **Workspace** is where the user's work is: projects in
`projects/<name>/`, renders in `out/<name>/`, their characters in `cast/`, their style packs in `packs/`. `MOTIONSTUDIO_WORKSPACE` moves it.
**A finished video goes to the user's folder:** run `render` from the folder they called you in. If that is not one of MotionStudio's, the whole video is moved to `<name>/` there, and `render` prints where. Previews and stills stay in `out/`.

**Never change the engine while making a video.** Everything you write goes into `projects/<name>/`, or into `cast/` for a character
that several videos share. If the engine has a fault or lacks something, work around it in the project and tell the user. Change
the engine only when they ask for that.

**Never write a component, prop or option name from memory.** The engine changes. Look the name up
with `inspect-engine.mjs`, and if it is not there, it does not exist.

## Kinds of video

Each kind has a page that settles preset, style, format, story shape and extra checks. If the request fits one, read that page too.

| Kind | What it is |
|---|---|
| [animated-explainer](../animated-explainer/SKILL.md) | Animated explainer: `science` preset, `minimal-vector` style |
| [2d-character](../2d-character/SKILL.md) | 2D character video: `comedy` preset, `cartoon` style |
| [whiteboard-lesson](../whiteboard-lesson/SKILL.md) | Whiteboard lesson: `educational` preset, `whiteboard` style |
| [infographic](../infographic/SKILL.md) | Animated infographic: `educational` preset, `infographic` style |
| [kinetic-typography](../kinetic-typography/SKILL.md) | Kinetic typography: `motion-graphics` preset, `kinetic` style |
| [motion-graphics](../motion-graphics/SKILL.md) | Motion graphics promo: `motion-graphics` preset, `motion-graphics` style |
| [product-breakdown](../product-breakdown/SKILL.md) | A product that comes apart in 3D: `motion-graphics` preset, `3d-motion` style |
| [animated-story](../animated-story/SKILL.md) | Animated story: `storytelling` preset, `paper-cutout` style |
| [documentary-film](../documentary-film/SKILL.md) | Documentary film: `documentary` preset, `cinematic` style |
| [game-lore](../game-lore/SKILL.md) | Lore of a video game, drawn as anime: `lore` preset, `anime` style |

## Style packs: the same characters and look in every video

A pack holds characters, style, moves and voices that several videos share, for example "Thenali Raman". It works with every kind above and stays on the user's computer.
[style-pack](../style-pack/SKILL.md) has the steps to create, list, show and update them. **Run `motionstudio.mjs pack` before you plan any video,** which is free:

- **The user names a pack, or somebody who is in one:** use it. Read its `PACK.md` before the storyboard, and run `create` with `--pack <name>` and without `--style`. Preset, shape and
  craft still come from the page of the kind. Style, characters and voices are settled: do not design, cast or ask about them again. Step 5 is needed only for what is new.
- **A pack might fit, but they did not name it:** ask, together with the questions of step 1.
- **They plan a series, or want these characters again,** and there is no pack: offer to make one, first or from this video once it is approved.

Never change a pack for one video. A correction is a new version, and the user decides on it. Note what they correct while you work, and suggest at the end what the pack should learn (step 8).

## How to make a video

### 1. Understand the request

Settle subject, audience, length, tone and language. Take sensible defaults and state them. The default length is 30 to 45 seconds.

**Where it will be watched and in which quality is the user's choice.** `motionstudio.mjs options` lists what there is:

| Watched on | `--for` | Shape |
|---|---|---|
| YouTube | `youtube` | 16:9 |
| YouTube Shorts | `youtube-shorts` | 9:16 |
| Instagram Reels | `instagram-reels` | 9:16 |
| TikTok | `tiktok` | 9:16 |
| A post in a feed | `feed-post` | 1:1 |
| A presentation or website | `presentation` | 16:9 |

| Quality | For |
|---|---|
| `720p` | A first version. Smaller and quicker |
| `1080p` | Phones and most uploads. Recommend this one |
| `4k` | Large screens. Slowest, largest file |

1. **Take from the request what it says.** "A Short about cats" is `youtube-shorts`, "in 4K" is `4k`. Say what you understood, and do not ask for it again.
   "A vertical video" settles the shape, not the place: offer only the three vertical ones.
2. **Ask for what is missing before you write the storyboard,** both questions in one message, together with anything else that would change the whole video. Use your tool for
   questions with options if you have one, otherwise a short numbered list. Put your recommendation first and say why: the page of the kind names a format that suits it.
3. **Wait for the choice.** Only if the user told you not to ask, take `youtube` and `1080p`, and say so.

A video for several places needs a layout for each shape. Ask which one comes first.

### 2. Find the idea, then write the storyboard

Read [attention.md](references/attention.md), then [storyboard.md](references/storyboard.md). Settle in this order: the question the viewer carries, the picture that answers it, the
first three seconds, the way between, the sound of each part. Then choose a preset and a style, and write `STORYBOARD.md`. Check every fact you state on screen or in the narration, and say what you could not check.
A film about something real also follows "Films about real things" there.

**Cast the voice and the music,** as "Casting" in [audio-guidelines.md](references/audio-guidelines.md) says: three words for the feeling, who tells it, then a voice and a track for exactly that,
with the reason in the storyboard. The ones of the preset are only a first guess.

**Show the storyboard to the user and wait for approval before you build.** Skip this only if they
told you not to ask. Say in the same message that you will tell them how long the final render takes before it starts (step 8).

**Offer music and effects from ElevenLabs in the same message.** Run `motionstudio.mjs sound` first, which is free. If it says that ElevenLabs is available, name the music and the
effects this video needs, and ask whether to make them with it, for credits, or to use the built-in ones, for free. Make nothing before a yes. If it is not available, use the
built-in ones and do not ask. How: [audio-guidelines.md](references/audio-guidelines.md), "Music and effects from ElevenLabs".

**Ask before you use Blender or any other program outside the engine.** That it is installed is not a yes, nor is a yes for an earlier video. If a picture of this storyboard would
gain from it (step 6 says when) and `motionstudio.mjs blender` finds it, ask in the same message: which picture, what Blender would add, that it takes minutes to hours more, and what
the engine would show instead. The same holds for ComfyUI, which paints pictures, rembg, which cuts figures out, and Inkscape, which turns a logo or drawing into shapes: `motionstudio.mjs art` says whether they are there, and
[pictures.md](references/pictures.md) how to ask. Put everything into one question, and let the user say yes to some and no to others. The engine's way has to be a real choice. Then record the answer, once the project exists: `blender <name> --allow` or `--deny`,
`art <name> --allow comfyui`, `rembg` or `inkscape`. The engine runs none of them without it. Never run `--allow` before the user has said yes. If they told you not to ask, or a need comes up later and they have not answered, do without. A request that names
the program is a yes to it.

### 3. Create the project

```
node <skill>/scripts/motionstudio.mjs create <name> --preset <preset> --for <destination> --quality <quality>
```

The choices are kept in `project.json`, and `render` follows them.

This makes working example scenes. Read them: they show how the parts fit together. The examples of the other
presets are in MotionStudio's `packages/cli/templates/`. `educational` shows best how to time pictures to words. Then
replace the scenes with your own. Put the storyboard in the project folder. If the project already exists, read it
first and change only what was asked.

### 4. Voice before animation

Write the narration in `video.ts`. Run `audition <name> --voices a,b,c` and let the user choose by ear, unless they already chose. Then run `voice <name>`. From then on `useCue("word")` gives the exact second a
word is spoken. Place every picture, gesture and sound on a word, so nothing drifts when the voice changes.
With an ElevenLabs key set, this spends the user's credits: run `voice <name> --check` first and tell them the cost.

### 5. Prove the look, then the movement

For every film whose look is new: 3D people, a place of your own, your own shaders, or a serious subject. Skip it for a video in a ready style with ready parts.

1. **Look test.** Two or three stills of the hardest pictures, at full size, with the final light and text. Fix them until they hold, then show them to the user.
2. **Moving test.** Three to six seconds of the hardest movement, with `preview <name> --scene <id>`: somebody walks, falls, or handles something. Then look at
   stills 0.1 seconds apart. A still hides sliding feet, cloth that boils, stiff arms and bodies that pass through each other.
3. Show both and **wait for approval before you build the rest**. If the look does not hold, say so and offer a simpler one. Changing it now costs an hour, later the whole film.

### 6. Build scene by scene

Look in the engine first, and in the workspace's `projects/` for something similar. Then write the scene. Check it with
`still <name> --at 2,4.5,9`, which makes one sheet of all of them, before you go on to the next one: a picture takes seconds, a render takes minutes.
Read the reference for what the scene needs:

| Scene has | Read |
|---|---|
| Any scene, the first time | [engine-architecture.md](references/engine-architecture.md): files, nesting, time, rules |
| A need, and you do not know which part fits | [component-catalog.md](references/component-catalog.md) |
| Characters, and above all characters that use or touch anything | [character-animation.md](references/character-animation.md) |
| An action that a real person shows in a clip | [character-animation.md](references/character-animation.md), "An action from a clip" |
| Anime art, or characters and places of a game | [anime-art.md](references/anime-art.md) |
| Serious 3D: human figures, crowds, film light, your own shapes and shaders | [figures-and-film.md](references/figures-and-film.md) |
| A 3D shape the engine does not have, a model file, a thing that comes apart, glass, liquid, real reflections, or a shot that has to look photographed | [blender.md](references/blender.md) |
| A painted place or texture, a photo or figure without its background, a logo in 3D or drawn by a marker | [pictures.md](references/pictures.md) |
| A camera move, parallax or 3D | [camera-system.md](references/camera-system.md) |
| A style to choose, mix or change | [visual-styles.md](references/visual-styles.md) |
| Voice, music or sound effects | [audio-guidelines.md](references/audio-guidelines.md) |
| An empty, crowded or flat picture | [scene-composition.md](references/scene-composition.md) |
| Movement that feels mechanical or generic | [animation-principles.md](references/animation-principles.md) |

Write something new only if the engine cannot do it, and keep it in the project's folder. Use Blender, ComfyUI, rembg and Inkscape only where that table points to them, and
**only if the user agreed to that program for this video** (step 2). If they did not, or it is not installed, go on with what the engine can do.

### 7. Preview, look, fix

Read [rendering-guide.md](references/rendering-guide.md). Run `check <name>`, then `preview <name>`. Open the
contact sheets it names **and look at them**. Begin with `still <name> --at 0,0.5,1,2,3`: would you stop for this, without sound? Then look at full-size stills of every moment that matters. The automatic
checks find empty, faint, frozen and silent parts, sounds that are too loud, too quiet or cut off. Look at the biggest moment three times a second. `preview` also lists people who are in the same place or reach into each other, and hands that lie on the own face: look at each, and fix it unless it is meant. Somebody who stands in front and hides somebody else is natural, and is not listed. They cannot see a covered face or a weak joke.

**With characters, open every page of `poses-1.png`, `poses-2.png` and so on, and of `moves-1.png`,** which `preview` names. `poses` shows each new pose large, `moves` the fastest movements frame after frame. The contact sheets are far too small for this: an arm on backwards and a cloth that floats before a
chest look fine there. Ask of every picture: *could a person stand like this? What moves this thing?* List what is wrong with its time, fix it, and preview those scenes again. **Do not show the user a preview while a pose is wrong or a warning about a body is
unexplained.** Fix and repeat until you would not change anything.

### 8. Say how long it takes, then render and deliver

**The user hears the time before a final render begins. Every time.** Say it once with the storyboard's approval: "before the final render I will tell you how long it takes, and what would make it faster". Then, when the preview is right, run `render <name>`:

- **Under a minute** it says the time and renders.
- **Longer** it measures, prints the time and the faster ways, and stops: nothing is rendered yet. Tell the user in one message the range for the render, that you look at the result afterwards, which can mean fixing a scene and rendering again, and the
  faster ways it found: more power (other programs become slow meanwhile), or a lower quality. If it found none, say so and do not make one up. **Wait for their answer,** then run the line they chose, with `--yes`.
- If they told you not to ask, still say the time in your message before you run the line with `--yes`.

Never use more power without a yes. Close other renders first, because they make both slower. While it runs it prints how much time is left: pass that on if it takes longer than you said. `estimate <name>` measures without rendering.

After `render <name>`, look at its contact sheets once more, and give the user the MP4. A render that ended without an
error is not yet a finished video. Say plainly what you checked by eye, that you cannot hear the sound, which facts
need checking, and anything that did not turn out as planned.

**Made with a style pack?** Close the job with [what belongs in the pack](../style-pack/SKILL.md#after-a-video-suggest-what-belongs-in-the-pack): which of the corrections every later video would need too. Suggest only what is worth it, and change the pack only after a yes.

## Sound rules

These hold in every video. Sound is planned with the story, in the storyboard: what the viewer should feel, then the sound that does it. [audio-guidelines.md](references/audio-guidelines.md) says how.

- **The voice comes first.** While someone speaks, background (wind, sea, rain, a crowd) stays at least 20 dB below the voice, and music about 10 dB. The engine measures and sets the music: give it no `volume`.
- **Background goes in `Ambience`, events go in `Sound`.** `Ambience` fades and moves below speech by itself. A long noise in `Sound` does not.
- **A tale in which people talk has no music under the talking.** Music for its opening and ending, natural sounds of what happens, and at most a short soft phrase where time or place changes: `music: false`. A score that runs through
  the whole act tires the listener. Only if the user asks for it, or for a film that a narrator carries, the next two rules count.
- **Music that plays is heard,** not a rumour of it: over 16 dB below the voice nobody hears it, and phones play next to nothing below
  170 Hz. Carry it with notes in the middle range, and let it rise in every gap.
- **Voice and music fit this story.** Chosen for its feeling, with a reason, and heard by the user. Never left on what the preset brought.
- **The music tells the story.** One even tune under everything is not enough. Plan calm, tension, a stop, a climax and a rest in the storyboard.
  A dramatic film gets its own score: [audio-guidelines.md](references/audio-guidelines.md), "A score of its own".
- **Measured, not guessed.** `validate` compares the music with the voice, `preview` and `render` also the background. Fix every such warning
  before you deliver. If one is meant, such as a hit at the climax, tell the user.
- **Nothing that hurts:** no hiss, no steady noise in the range of the voice, no deep boom that lasts.
- **Every sound has an end.** Nothing begins, plays for a moment and is gone in the next frame. A hit rings out, music rests on a last note, a noise
  fades. A build-up peaks exactly on the thing it announces, and flows into it. Sound that belongs to a cut crosses it: `sounds` of the scene.
- **Natural and pleasant, never forced.** First ask whether anything in the picture would really make a sound. Then take the sound of that thing: a drop, a page, a cup, messages that pile up on a phone. Not `whoosh`, `pop` and `thud` because something
  moves. Titles, charts, camera moves and cuts make no sound. What happens more than once goes in `Sounds`, so that no two are alike. How to choose: "Sound effects" in [audio-guidelines.md](references/audio-guidelines.md).
- **Contrast before volume.** The loudest second belongs to the payoff, and the quiet before it makes it large.
- **Few effects.** Each one has a cause that is seen, and a name for thing and material in the storyboard. One big moment in a video: if everything is dramatic, nothing is.
- **No dead silence by accident.** Voice, music, a place or an action fills every moment. A short pause before a punchline is meant.

## What good looks like

- Frame 0 is already worth looking at, and the first words raise a question that the video really answers.
- At every moment there is a reason to stay: something unknown, something at risk, or something about to happen.
- The payoff is the best picture and the best sound of the video, and it is larger than the promise.
- Nothing moves by itself. A pot tips because a hand tips it, and a cloth hangs from the fingers that took it.
- Whatever a hand uses is gripped, and meets its place exactly: cup rim on the lips, spout over the cup, finger on the key.
  Use `doing` for this, never a guessed hand position, and look at a still of each contact before you go on.
- People on screen behave like people: weight on the feet, a cause before each move, no two in the same rhythm.
- People turn to whom they speak to. Nobody faces the camera all the time.
- The film ends. Its last scene answers the opening, and the music comes to rest.
- One idea per scene, and something on screen changes with each sentence.
- The picture shows what the voice says. Text on screen is a few words, never the narration again.
- An action of the whole body (kick, throw, fall, jump, push, dance) is a `move` made from its extremes, never a `gesture`, and never "not supported". See "Any action" in [character-animation.md](references/character-animation.md).
- Every move has a cause. If you cannot say why something moves, keep it still.
- Vary shot size and layout between scenes. The same centred layout three times in a row is a slide show.
- Hold still after a punchline or an important number.
