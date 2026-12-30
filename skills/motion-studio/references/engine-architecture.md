# How a project works

## Files

```
projects/<name>/
  video.ts         scenes, narration, voices, music
  scenes/*.tsx     one component per scene
  voice.json       made by `voice`. Never edit it
  public/          your images and recordings, used through asset("file.png")
  STORYBOARD.md    the approved plan
  pack.ts          only with a style pack: which one, and which version
  *.mjs            helper scripts of your own, if you need any. They run in Node
```

Characters that several projects share are in `cast/`. `inspect-engine.mjs` lists them with their import line. Characters, style and moves of a series are in `packs/`: import them from the project's `pack.ts`.

## video.ts

```tsx
import { defineVideo, tracks } from "@motionstudio/engine";
import { Question } from "./scenes/Question";
import voice from "./voice.json";

export const video = defineVideo({
  id: "why-cats-purr", // the folder's name
  format: "reel",
  preset: "science",
  style: "paper-cutout", // optional: replaces the preset's
  captions: true, // optional, like music: the preset decides otherwise
  music: { src: tracks.romp },
  voice,
  voices: { bea: { kokoro: "af_bella" } },
  scenes: [
    { id: "question", seconds: "narration", component: Question, narration: "Why do cats purr?" },
    {
      id: "answer", seconds: 7, component: Question,
      narration: [
        { speaker: "bea", text: "Nobody is completely sure.", at: 0.6 },
        { text: "But there are good guesses.", pause: 0.4 },
      ],
      transitionOut: { type: "push", from: "right" },
    },
  ],
});
```

`seconds: "narration"` lasts as long as the words plus a pause. Give a number when something happens after the last
word. A transition overlaps two scenes, so it takes its length away from the total.
The last scene has nothing to go to: `transitionOut` on it is an error.

## A scene

```tsx
import { Animate, Camera, Character, Environment, groundOf, Sound, Stage, Text, useCue, useFormat, useStyle } from "@motionstudio/engine";

export const Question = () => {
  const { width, height } = useFormat();
  const { palette } = useStyle();
  const size = Math.min(width, height) / 1080; // so that it works in every format
  const cats = useCue("cats");
  return (
    <>
      <Camera shots={[{ at: 0 }, { at: cats + 1.5, y: height * 0.55, zoom: 1.15 }]}>
        <Stage>
          <Environment place="room" time="night">
            <Character design="bea" x={width * 0.4} y={groundOf({ width, height }) + 12 * size} scale={0.8 * size} speaker="narrator" acting={[{ at: 0, gesture: "think" }]} />
            <Animate enter="slide-up" at={cats}>
              <rect x={width * 0.64} y={height * 0.4} width={180 * size} height={240 * size} rx={6} fill={palette.accent} />
            </Animate>
          </Environment>
        </Stage>
      </Camera>
      <Text y={height * 0.2} size={90 * size} at={0.2}>Why purr?</Text>
      <Sound name="paper" at={cats} />
    </>
  );
};
```

**What goes where**

- `Stage` is an SVG the size of the frame. Inside it: SVG elements, `Character`, `Environment`, `Animate`, `Draw`,
  `Sketch`, `IsoScene`, charts, `Callout`, `Physical`.
- Beside it, never inside: `Text`, `BigWords`, `Counter`, `LowerThird`, `Steps`, `SpeechBubble`, `Scene3D`, `Film3D`, `Sound`.
- Inside `Scene3D` or `Film3D`: only 3D parts. `Scene3D` brings its own lights and bright colours, `Film3D` replaces both.
- `Camera` goes around a `Stage`. What is beside the camera stays still on screen, such as a headline.
- Later siblings are drawn on top. To put 2D over 3D, add a second `<Stage background="transparent">`.
- `show <name>` says where each part belongs.

## Time

Every frame is worked out from its time alone, because frames render in any order and at the same time.

- Time is in seconds from the start of the scene. `useCue("word")` is the second a word or phrase is spoken.
  `useCue("word", 2)` is its second occurrence. The phrase must match the narration, or the render stops with an error.
- Move one number with `useMotion`, several steps with `useKeyframes`. For motion that never stops use
  `oscillate(time, …)` with `time` from `useClock()`.
- `useCue`, `useMotion` and the other `use…` functions are React hooks: call them at the top of the component,
  never in a loop or a condition. In a loop use `motionAt` and `keyframesAt` with the time.
- Lint refuses `Math.random`, `Date.now`, timers, CSS animations and `useFrame`. Use `createRandom("seed")`: it gives `range(key, from, to)`, `int(key, from, to)` and `pick(key, list)`, and each key always has the same value.
- Name durations and easings (`"fast"`, `"enter"`) so the style's tempo applies. Use numbers only for times that come from
  the content.

## Colours and sizes

Take colours from `useStyle().palette`: `background`, `surface`, `ink`, `muted`, `accent` and four `series`. Then the
scene still works when the style changes. `show cartoon` prints the main colours of a style. Fixed colours are fine for things with a colour of their own, such as a flag.
Work in shares of `width` and `height`, and sizes times `size`. `useFormat().safe` gives the margins that apps cover: in `reel` 220 at the top, 400 at the bottom, 80 left and 120 right.

## If something fails

Errors from the engine start with `[MotionStudio]` and name the problem and the valid values. Type errors show up in `check <name>`.
Do not change the engine for a video. If the user asks for a change to it, first read `docs/architecture.md` and `docs/decisions.md` in the
MotionStudio folder. Afterwards run `manifest`, then `check` without a name, which tests the whole engine, and add a line to `CHANGELOG.md`.
