---
name: animated-story
description: Makes an animated short story with a beginning, a difficulty and a change, in paper-cutout or cartoon looks, rendered to MP4 with MotionStudio. Use when the user asks for an animated story, a tale or fable, a children's or bedtime story, or a short film with invented characters.
---

# Animated story

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `storytelling` |
| Style | `paper-cutout` |
| Format | landscape |
| Length | 45 to 75 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset storytelling --style paper-cutout --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. Somebody wants something, and it is already going wrong. Show it before the narrator says it.
2. A difficulty that a kind trick or luck cannot remove.
3. A choice that costs something, and changes them.
4. A last quiet picture that rhymes with the first.

## Craft

- Few words. Take out each sentence that the picture already tells.
- Let places carry the mood: `Environment` with its time and weather changes as the feeling changes.
- Design the hero with `extendCharacter`: one clear shape and one colour that nothing else has.
- If people talk, no music under the talking: only the opening and the ending have some, and perhaps a short phrase between two places. If a narrator carries the tale, soft music may go under it, with one moment of near silence.

Read [character-animation.md](../motion-studio/references/character-animation.md) and [audio-guidelines.md](../motion-studio/references/audio-guidelines.md) before you build.

## Check as well

- Do the pictures tell the story without the narration?
- Is the hero easy to find in every still?
