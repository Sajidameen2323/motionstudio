---
name: motion-graphics
description: Makes a motion graphics promo with bold shapes, type and 3D objects on the beat, rendered to MP4 with MotionStudio. Use when the user asks for motion graphics, a product launch, advert, promo, app or brand video, logo animation, intro or opener.
---

# Motion graphics promo

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `motion-graphics` |
| Style | `motion-graphics` |
| Format | landscape for sites and YouTube, reel for ads on phones, square for feeds |
| Length | 15 to 30 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset motion-graphics --style motion-graphics --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. One promise, in the first 2 seconds, shown as the result or as the problem it ends.
2. One proof: the product doing the thing, or one number.
3. One action, with the name and where to go. Hold it for 2 seconds.

## Craft

- A product with its own shape, glass or metal: a model or one hero shot from Blender, if the user agreed to it. Ask the user for a model file first.
- If the inside of the product is the story, use [product-breakdown](../product-breakdown/SKILL.md).
- A logo in 3D or in pieces: ask for its SVG. Inkscape makes its shapes ready if the user agrees: [pictures.md](../motion-studio/references/pictures.md). Never redraw it from memory.
- Ask for the logo, the brand colours and the exact claim. Put colours into the style with `extendStyle`, once.
- The music sets the grid: cuts and hits fall on a beat.
- `Scene3D`, `Solid`, `Extrude` and `Text3D` for objects and logos, with the style `3d-motion`. One hero object, lit well.
- Never invent customers, ratings, prices or results.

Read [visual-styles.md](../motion-studio/references/visual-styles.md) and [camera-system.md](../motion-studio/references/camera-system.md) before you build.

## Check as well

- Does the first second work without sound?
- Is each claim one that the user gave you?
