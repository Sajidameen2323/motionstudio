---
name: whiteboard-lesson
description: Makes a whiteboard lesson video in which drawings and words are sketched by a marker while a narrator teaches step by step, rendered to MP4 with MotionStudio. Use when the user asks for a whiteboard animation, a hand-drawn lesson, a tutorial, a course clip or step-by-step instructions.
---

# Whiteboard lesson

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `educational` |
| Style | `whiteboard` |
| Format | landscape |
| Length | 45 to 90 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset educational --style whiteboard --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. Ask the question that the lesson answers, with the wrong answer or a half finished drawing already on the board.
2. Teach in 3 to 5 steps. Each adds one drawing to the board.
3. Point at the common mistake.
4. Recap on the full board, in the order it was drawn.

## Craft

- `Sketch` and `Draw` start on the word they show, and finish before the next sentence.
- A drawing or logo of the user can be sketched by the marker: [pictures.md](../motion-studio/references/pictures.md), "Shapes from a logo or drawing".
- Build one board that fills up in a planned layout. Decide where each drawing goes before you draw the first.
- `Steps` for a list that grows. At most five words per label.
- One accent colour, only for the thing being explained now.

Read [component-catalog.md](../motion-studio/references/component-catalog.md) and [scene-composition.md](../motion-studio/references/scene-composition.md) before you build.

## Check as well

- Does the last picture alone work as a summary?
- Does any drawing cross another one, or run out of the frame?
