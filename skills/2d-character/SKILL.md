---
name: 2d-character
description: Makes a 2D cartoon character video in which drawn people talk, act, react and use things, with lip sync and voices, rendered to MP4 with MotionStudio. Use when the user asks for a 2D character animation, a cartoon, a talking character, a sketch or dialogue between characters, or a mascot video.
---

# 2D character video

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `comedy` |
| Style | `cartoon` |
| Format | landscape, or reel for Shorts, Reels and TikTok |
| Length | 20 to 40 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset comedy --style cartoon --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. Open inside the trouble: who wants what, in the first line and the first pose. The viewer knows something that one of them does not.
2. Something gets in the way. Each line changes what somebody feels.
3. The turn: a pause, then the surprise.
4. Hold the reaction. Cut before anybody explains it.

## Craft

- Choose the cast first: `characters`, the ones in `cast/`, or a new one with `extendCharacter`. Each speaker gets a voice of their own.
- Write the acting before the scenery: expression, gesture and look for each line, also for whoever listens.
- Whatever a hand uses goes through `holding` and `doing`, never a guessed position.
- Frame like a film: both in one shot for the place, close for a reaction. Jokes live in the reaction.

Read [character-animation.md](../motion-studio/references/character-animation.md) and [scene-composition.md](../motion-studio/references/scene-composition.md) before you build.

## Check as well

- Does each mouth move only on its own lines?
- Look at a still of every contact between a hand and a thing. Do they meet?
- Does anybody stand frozen while another speaks?
