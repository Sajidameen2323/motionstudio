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
node <skill>/scripts/motionstudio.mjs create <name> --preset documentary --style cinematic --format <format>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.

## Shape

1. Place, date and one person, or one object that stood there.
2. What they knew, and what they did not.
3. The event, seen once, from where somebody stood.
4. What it did to people, and what it means now, from a source.

## Craft

- Follow "Films about real things" in the storyboard reference, and "Tragedies and real lives" where it applies. Sources come before the script.
- `Film3D` with `Figure` and `Crowd` for people. Maps, objects and empty places are often stronger, and much faster to make.
- The look test and the moving test of step 5 are not optional here.
- Write a score of its own. The built-in tracks are too even.

Read [figures-and-film.md](../motion-studio/references/figures-and-film.md) and [audio-guidelines.md](../motion-studio/references/audio-guidelines.md) before you build.

## Check as well

- Is each reconstruction named as one on screen?
- Tell the user which facts are solid, which are disputed and what you simplified.
