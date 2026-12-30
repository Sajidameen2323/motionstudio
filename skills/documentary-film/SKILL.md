---
name: documentary-film
description: Makes a serious documentary film about something that really happened, with cinematic light, sculpted 3D figures, maps and its own score, rendered to MP4 with MotionStudio. Use when the user asks for a documentary, a history or true-story video, a cinematic 3D film, or a portrait of a real person.
---

# Documentary film

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `documentary` |
| Style | `cinematic` |
| Format | landscape, or reel for Shorts, Reels and TikTok |
| Length | 45 to 90 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset documentary --style cinematic --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. One person or one object, and a true sentence with one piece missing. Then place and date.
2. What they knew, and what they did not.
3. The event, seen once, from where somebody stood.
4. What it did to people, and what it means now, from a source.

## Craft

- An object that has to look real, such as a ship, a tool or a building: a model or a shot from Blender, if the user agreed to it.
- Follow "Films about real things" in the storyboard reference, and "Tragedies and real lives" where it applies. Sources come before the script.
- `Film3D` with `Figure` and `Crowd` for people. Maps, objects and empty places are often stronger, and much faster to make.
- The look test and the moving test of step 5 are not optional here.
- Write a score of its own. The built-in tracks are too even.

Read [figures-and-film.md](../motion-studio/references/figures-and-film.md) and [audio-guidelines.md](../motion-studio/references/audio-guidelines.md) before you build.

## Check as well

- Is each reconstruction named as one on screen?
- Tell the user which facts are solid, which are disputed and what you simplified.
