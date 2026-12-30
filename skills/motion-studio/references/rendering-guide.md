# Preview, review, render

## The loop

| Step | Command | Time |
|---|---|---|
| Are the scenes, files and voices all right? | `validate <name>` | seconds |
| How does a Blender shot look? | `blender <name> <script> --at 0,1.5` | seconds to minutes each |
| How does this moment look? | `still <name> --at 2,4.5,9` | seconds each. `stills.png` shows them all. `--name before` keeps them for a comparison |
| Are types and code rules all right? | `check <name>` | a minute |
| How does one scene move? | `preview <name> --scene <id>` | a minute or so |
| How does all of it work? | `preview <name>` | minutes |
| How long will the render take, and can it be faster? | `estimate <name>` | a minute or so, longer for heavy styles |
| The finished file | `render <name>`, then `render <name> --yes` | longest. Under a minute it starts at once. Otherwise it first says how long, and waits for the user's yes |

Times for `still` count from the start of the video. Run long renders in the background, one at a time: two at once can use up the memory. Above 45
seconds, `render` works in pieces and can be continued after an interruption: run the same command again.

## Look at it

`preview` and `render` write contact sheets and print where they are. Open them. Then pull full-size stills: the first second, every important
moment, the end of each camera move, the middle of each transition, and the last frame. Check:

1. **First three seconds:** is frame 0 already the subject? Does it make you ask something? Does it work without sound? Then find the second where you would swipe, and cut there.
2. **Focus:** in each still, is the most important thing the first thing you see?
3. **Covered or cut off:** do captions, bubbles or labels cover a face, a hand or each other? Is anything outside the frame by accident?
4. **Reading:** is all text large enough, long enough on screen, with enough contrast and without spelling mistakes?
5. **Sync:** does each picture arrive with its word? Compare a still at the time of the word.
6. **Truth:** are numbers, names, directions and labels right, and do they match the narration?
7. **Continuity:** do characters, colours and places match from scene to scene?
8. **Bodies:** on the `poses` pages, does every arm begin at a shoulder and bend like an arm? Is every hand where it can do what it does? Is each thing held by somebody, or lying on something? Does nothing go through a body?
   On the `moves` pages, frame after frame: does the arm go through every place between, with its elbow, and do the fingers open and close bit by bit? "Moves too fast to follow" and "something floats at a hand" are always faults: fix them before the user sees anything
9. **Movement:** do stills 0.1 seconds apart show sliding feet, things that pass through each other, or cloth that crawls?
10. **Life:** does a picture stand still for more than about 3 seconds without meaning to?
11. **Sameness:** does the sheet look like one picture repeated? Change the shots.
12. **Ending:** does it end on something, and can the last words finish?

Write down what is wrong, worst first, and fix it. Then look again at what you changed **and** at the scenes next to it.

## Messages

| Message | What to do |
|---|---|
| Narration has no audio yet, or changed | Run `voice <name>` |
| Narration needs more time than the scene has | Use `seconds: "narration"`, a longer scene or fewer words |
| Nothing moves for a while | Fine for a pause you planned. Otherwise add a change on a word |
| One-frame flash | Something is drawn one frame too early or late. Look at stills around it |
| A phrase is not in the narration | `useCue` must match the spoken words exactly |
| Background or music is only a few dB below the voice, or louder | Multiply its `volume` by the number it gives. Play long noises with `Ambience` |
| Music stops dead | Let the last notes ring for a second, or end on a hit that rings |
| Sound is cut off where a scene ends | Move it to the `sounds` of that scene in `video.ts` |
| Sound covers the voice, hurts, or cannot be heard | Multiply its `volume` by the number it gives, or leave it out |
| Nothing is rendered yet | Not a fault. Tell the user the time and the faster ways, ask, then run the line they chose |
| A hand closes round nothing | Give it the thing with `holding`, or use `relaxed`. Right only if it holds on to something fixed, such as a lid: look whether they meet |
| An arm sticks out behind the own back | Reach to the side the body is turned to, or turn the body |
| A hand does not get to its place | Stand closer, lean, or move the place |
| Most effects are general ones | Ask for each what the thing in the picture is made of. Take its real sound, or leave it out: "Sound effects" in audio-guidelines |
| Almost nothing can be seen | Fill the picture, or cut earlier. Smoke, water or a fade often covers everything for too long. Fine for white or dust that you planned over a cut: look at it, and tell the user |
| A shader did not compile | The line after `>` is the fault. Without this message the shape would only be missing |
| Music can hardly be heard on a phone | Raise its `volume` or `duckTo`, or choose music with more notes in the middle range |
| Sound is loud, quiet or may distort | Change the music or effect volumes, not the voice |
| A Blender file is only a draft, or no longer fits | Run the command it names, before the final `render` |
| The video was meant for another shape | Set the `format` it names, then review every scene. If the user changed their mind, change `destination` in `project.json` |
| Blender, ComfyUI, rembg or Inkscape needs the user's permission | Ask the user, then run the command it names, or the same with `--deny` |
| ComfyUI is not running | Ask the user to start it. Never install or start it yourself |
| Made with another engine version | Read `CHANGELOG.md`, check the video, then change `project.json` |

## Deliver

`out/<name>/<name>.mp4`: H.264 with AAC sound at 30 frames a second, in the quality the user chose, ready for the usual platforms. Give the user the file, its length and size, and
what they should check themselves. `render <name> --quality 4k` makes the same video in another quality, over the old file. A film from Blender, a photo or a recording does not become sharper by it. Another format is a new layout, not a crop: change `format`, then review every scene again.
