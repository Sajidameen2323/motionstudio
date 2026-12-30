---
name: animated-explainer
description: Makes an animated explainer video that answers one question or shows how something works, with a narrator, moving diagrams and labels, rendered to MP4 with MotionStudio. Use when the user asks for an animated explainer, a how-it-works or why-does-it video, or a science or product explanation. For hand-drawn lessons use whiteboard-lesson, for mostly numbers use infographic.
---

# Animated explainer

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `science` |
| Style | `minimal-vector` |
| Format | landscape, or reel for Shorts, Reels and TikTok |
| Length | 45 to 60 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset science --style minimal-vector --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. Open on the result, or on what most people get wrong, within 2 seconds. Ask what they nearly know.
2. Show the mechanism in 2 to 4 steps. One cause leads to the next, and the picture stays the same place while it changes.
3. Prove it with one number or one everyday example.
4. Answer the opening question in one sentence, over the opening picture as it looks now.

## Craft

- A machine, an organ or an object with real parts: take it apart, as "Taking a thing apart" in [blender.md](../motion-studio/references/blender.md) shows. Simple parts are `Solid`. Parts with shapes of their own come from Blender, if the user agreed to it.
- Draw the mechanism itself, large. `Callout` names a part at the word that names it, `Camera` goes to the part being explained.
- Something with depth, such as a planet or a machine, works better in `Scene3D` with the style `3d-motion`. Systems and cities work well in `isometric`.
- A character is a guide, not the subject: at the edge of the frame, looking at what is explained.

Read [component-catalog.md](../motion-studio/references/component-catalog.md) and [camera-system.md](../motion-studio/references/camera-system.md) before you build.

## Check as well

- With the sound off, can you still follow the mechanism?
- Is every fact checked, with its source in the storyboard?
