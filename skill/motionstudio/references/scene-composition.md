# Composing a scene

## One look, one message

Squint at a still. The thing you see first must be the thing the voice is talking about. If not, make it larger, brighter, more alone or
more in focus, or remove something else.

- **Size:** the main thing takes up a third to two thirds of the frame. The most common fault is a small object in a large empty frame.
- **Contrast:** light on dark or dark on light. A character before a busy background needs a calm area behind the head.
- **Place:** put the main thing off centre and let it look or move into the free space. Centre it for symmetry, titles and jokes.
- **Depth:** something near, something in the middle, something far. Inside a `Camera`, `Environment` and `Layer` do this.
- **Air:** leave empty space on purpose on one side, not a little everywhere.

## Text

- Up to 6 words at a time, and up to two sizes in a frame. Let the narration say the rest.
- Headlines about 90 to 150 pixels, labels at least 40, on a 1080-pixel short side. Vertical video needs the larger sizes.
- With captions on, keep the bottom of the safe area free and put headlines in the upper third.
- A headline that must be there in the first frame needs `at={-1}`. Otherwise the video opens on a picture without it.
- `Text` arrives word by word. A short label that is only there for a moment needs `by="all"` and `duration="quick"`.
- Do not repeat the caption as a headline. Show the key number or word instead.
- Text over a picture needs a calm place. If it crosses clouds, trees or a face, move it.

## Formats

- `landscape`: place things side by side.
- `reel`: place things one above the other, and larger. The app covers the top 220 pixels and the bottom 400.
  Captions take the strip just above that, about 1380 to 1550, so people stand above it: `groundOf({ width, height })` does this. Below
  them still draw something calm, such as the floor: it is empty on a computer.
- `square`: like `reel`, with less height.

Write positions as shares of `width` and `height`, and branch with `const tall = height > width` where the layout really changes.
A landscape layout squeezed into a tall frame leaves half of it empty.

## Variety

Plan shot sizes as in a film: wide to show where, medium to show who, close to show what matters. Change at least one of size, side or kind
of picture from scene to scene. Come back to the opening picture at the end: it makes a short video feel complete.

## Data

One chart, one statement. Write the statement as the headline, highlight the one bar or line that proves it, and let the rest step back.
Start bars at zero. Say where the numbers come from, small, for as long as the chart is visible.

## Light and gradients

- Draw a glow as a `radialGradient` that fades to nothing. A plain see-through circle has a hard edge.
- Name every gradient, mask and clip with React's `useId().replace(/\W/g, "")`. In a fade two scenes are on screen, and equal names get mixed up.
- Over a dark picture put the transparency in the colours (`stopOpacity`), not on a group: the group's edges may show as a box.
