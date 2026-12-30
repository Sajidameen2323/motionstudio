---
name: infographic
description: Makes an animated infographic video in which charts, counters and pictograms tell the story of some data, rendered to MP4 with MotionStudio. Use when the user asks for an animated infographic, chart or data video, statistics, a report, survey results or numbers brought to life.
---

# Animated infographic

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `educational` |
| Style | `infographic` |
| Format | reel, or landscape for presentations |
| Length | 30 to 45 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset educational --style infographic --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. Open on the most surprising number, large. Let them guess for a second, then show how far off they were.
2. Give it a scale: compare it with something people know.
3. Show the pattern in one or two charts, each with one highlight.
4. Say what it means, in one sentence.

## Craft

- Get the data first. Keep the numbers and their source in the storyboard, and name the source on screen in small type.
- One message per chart. `BarChart` compares, `LineChart` shows change, `ShareBar` shows parts of a whole, `Pictogram` shows people.
- Bars start at zero. Never bend an axis for effect.
- `Counter` lands on its value exactly when the voice says it.

Read [component-catalog.md](../motion-studio/references/component-catalog.md) and [scene-composition.md](../motion-studio/references/scene-composition.md) before you build.

## Check as well

- Compare every number on screen with the data, digit by digit, unit included.
- Can each chart be read on a phone in the time it is shown?
