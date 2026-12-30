---
name: product-breakdown
description: Makes a product breakdown video in which an object comes apart in 3D, its parts float in order and each gets a label, rendered to MP4 with MotionStudio. Use when the user asks for a product breakdown, an exploded view, a teardown, a look inside a device, or what something is made of.
---

# Product breakdown

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `motion-graphics` |
| Style | `3d-motion` |
| Format | reel, or landscape for sites and YouTube |
| Length | 15 to 30 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset motion-graphics --style 3d-motion --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## What the object is made with

Settle this in the storyboard. Take the first line that is enough. Blender is a tool for some objects, not a step of every breakdown.

| The object | Use |
|---|---|
| The user has a `.glb` file with separate parts | `Model3D`, as it is |
| Boxes, cylinders, plates: a phone, a battery pack, a sandwich | The engine: one `Move3D` with `Solid` or `Extrude` for each part |
| Its shape is what people recognise: curved, hollow, cut out, many small parts. Or the user has a `.blend` file | A **model** from Blender, if the user agrees, taken apart with `parts` |
| Glass, liquid or true reflections are the point of one moment | That one moment as a **shot** from Blender, the rest as above |

`motionstudio.mjs blender` says whether Blender is there. If it is, ask the user before you plan with it, as step 2 of the main skill says. If it is not, or they say no, build a simpler object with the engine, say what is simplified, and go on.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. The whole object, large, with a question about its inside. It is recognised within 1 second.
2. It comes apart on one word, from the outside in, in 1 to 2 seconds. Then it holds still.
3. Three to five parts, one after another: name, and what it does for the person who uses it. The most surprising one last.
4. It closes again, and now the viewer knows what is inside. End on the whole object, with the name.

## Craft

- Follow "Taking a thing apart" in [blender.md](../motion-studio/references/blender.md). Its scene works in the same way with parts made of `Solid`.
- Parts leave along one line, in the order in which they are really stacked, and never through each other. In a tall frame that line is upright.
- `Callout` with `screenPointAt` names a part at the word that names it. Labels change sides, so that they never meet.
- One part at a time: go closer with `shots`, or move the part a little out of the line.
- Look for how the real object is built before you model it. Never invent a part, a material or a number. If the inside is simplified, tell the user.

Read [blender.md](../motion-studio/references/blender.md) and [camera-system.md](../motion-studio/references/camera-system.md) before you build.

## Check as well

- Is the object recognised in frame 0, with all labels off?
- Look at stills 0.1 seconds apart while it opens and closes. Does any part pass through another?
- Does each label point at its part, and stay inside the frame, in every still?
