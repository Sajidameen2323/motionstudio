---
name: kinetic-typography
description: Makes a kinetic typography video in which the words themselves are the picture and move in time with voice or music, rendered to MP4 with MotionStudio. Use when the user asks for kinetic typography, animated text, a quote, lyric or speech video, or a word-driven opener.
---

# Kinetic typography

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `motion-graphics` |
| Style | `kinetic` |
| Format | reel, or landscape |
| Length | 15 to 30 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset motion-graphics --style kinetic --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. Start on the strongest word, not on the first one. It is there in frame 0.
2. Group the text into phrases of one to four words.
3. Build: size, pace or colour grows towards the key word.
4. Hold the key word still and large at the end.

## Craft

- With a voice, each phrase arrives with `useCue`. Without one, on the beat of the music.
- `BigWords` for posters, `Text` for single phrases. Movement shows the meaning: "fall" falls, "wait" waits.
- Two sizes and one accent colour are enough. At most three kinds of movement in the whole video.
- Use only words the user wrote or may use. Lyrics belong to somebody.

Read [animation-principles.md](../motion-studio/references/animation-principles.md) and [scene-composition.md](../motion-studio/references/scene-composition.md) before you build.

## Check as well

- Is each phrase long enough on screen to read twice?
- Is every word spelled right?
