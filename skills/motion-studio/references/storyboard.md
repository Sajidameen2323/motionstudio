# From request to storyboard

## Find one idea

Finish this sentence before anything else: *"After watching, the viewer will feel or know that ___."*
Everything that does not serve it goes out. Then find the angle: the surprising fact, the contrast, the
character who wants something. Think of three angles, and take the one you would stop scrolling for.

## Plan the viewer before the pictures

A storyboard is a plan for what goes on **in the viewer's head**. The pictures serve it. Read [attention.md](attention.md), then settle these in this order:

1. **The question** the viewer will carry through the video, in their own words: "How did he survive that?"
2. **The payoff:** the picture that answers it. If you cannot see it yet, there is no video yet.
3. **The opening:** the picture, the words and the sound of the first three seconds. Write ten, keep one. It must be true, and the payoff must answer it.
4. **The way between:** scenes joined with "but" and "so". Each one gives a small answer and opens the next question, or brings the danger closer.
5. **What could be left out.** Take it out.

Only then choose preset, style, shots and sounds.

## Choose the preset by what the video does

| The video | Preset | Shape of the story |
|---|---|---|
| Makes people laugh | `comedy` | Set up, pause, surprise. Cut straight after the laugh |
| Teaches a skill or an idea | `educational` | Ask, show step by step, repeat the point |
| Explains how something works | `science` | Common belief, mechanism, evidence |
| Tells what really happened | `documentary` | Place and time, people, meaning |
| Tells an invented story | `storytelling` | A wish, a difficulty, a change |
| Tells the story behind a game | `lore` | A mystery, who they were, the blow, what it cost |
| Sells or announces | `motion-graphics` | One promise, one proof, one action |

A preset sets style, music, narrator, captions, transitions and pace. Any preset works with any style.
Captions are on in some presets and off in others: switch them on for anything watched on a phone.

## Length

Voices say about 2.5 to 3 words a second, and actions between the lines take some of the time.
Plan 65 to 75 words for 30 seconds. Write the words first,
read them aloud in your head, and cut a third. The slowest part is nearly always the explanation right after the opening: cut there first.

## STORYBOARD.md

```markdown
# <Title>

Goal: after watching, the viewer ...
The question they carry: "<in their words>"
Payoff: <the picture that answers it, and when>
Opening: <first picture> + "<first words>" + <first sound>. Not chosen: <two others, and why>
Who sends it to whom: "<what they would write with it>"
For: <audience>, on <destination the user chose>. <format>, <quality>, about <n> seconds.
Preset and style: ... Why: ...
Characters and voices: ...
Music and sound: <what the music does in each part of the story: calm, tension, stop, climax, rest>
Made by: <built-in, the user's files, or ElevenLabs if it is available and the user agreed: which music and effects>
Facts to check: <claim>: <source, or "not checked">
Painted, cut out or traced: <which pictures from ComfyUI, rembg or Inkscape, and what the engine draws instead if the user says no. Leave out if there are none>
3D objects: <engine shapes, a file of the user, or a model or shot from Blender, and why nothing simpler is enough. For Blender: what the engine shows instead if the user says no. Leave out if there are none>
Look to prove first: <the hardest picture and the hardest movement, or "ready parts only">

## 1. <scene-id>, about <n> s, from <0:00> to <0:00>
The viewer: <feels, knows, now wonders. After "but" or "so"?>
Says: "<exact narration or dialogue, with the speaker>"
Shows: <place, characters, objects, and what is largest>
Light: <time of day, where it comes from, weather or air>
Text: <every word on screen, or "captions only">
Moves: <what changes, on which word>
Camera: <shot size, and the move with its reason, or "still">
Sound: <the real thing that is heard, its material and on which contact: "one drop into still water", not "whoosh". Or "none". What rings on into the next scene>
To the next: <cut, or another transition with its reason>
```

## Transitions that tell something

A cut is the normal way from one picture to the next. The few cuts that people remember also say something. Plan one to three of them:

| Kind | How | It says |
|---|---|---|
| Same shape | The last picture and the first one share an outline in the same place and size | These two are the same thing, or this became that |
| Change of size | The camera moves until what we saw turns out to be huge, or tiny | You had it wrong |
| Through something | Water, smoke, a door or a page covers the lens, and the next place is behind it | We go there now |
| Same place, other time | The frame stays, light, season or people change | Time has passed |
| On the word | A hard cut exactly on "but" or "behind" | Listen |
| Sound first | The next place is heard before it is seen | Something is coming |

- Say in the storyboard what stays the same across the cut, and check it with a `still` of the last and the first frame, side by side.
- What covers the lens covers it for less than 0.4 seconds. Then the next picture has to be there.
- After a big cut hold the new picture for a second. Two clever cuts in a row spoil each other.
- Stay with cuts for the rest. A different effect at each change looks like a template.

## Films about real things

Science, history, news, health, and everything a viewer will believe.

- **Look it up before you write.** Two independent sources for each claim that matters: a paper, a museum, a survey, a university, not another video.
  Write source and year next to the claim in `STORYBOARD.md`. If the sources disagree, say "about", or give the range.
- **Say no more than the source.** "Helped him win" is not "proved him right". The best sentence is often one word away from being false.
- **Label what is not a record.** A reconstruction, a simulation, an exaggerated height or a squeezed scale is named on screen in small type while it is seen.
- **Never invent words for real people.** No made-up text under a real name, no quotation without its source. Fill pages with grey lines that nobody can read.
- **Real data first.** Public maps, heights and measurements beat a drawing. Check the licence, ask before you download, and keep a `CREDITS.md`.
- **A source you cannot open is not a source.** Do not cite a page from memory or from a search result alone. Write "not reached" and use another one.
- **Where sources disagree** (a time, a number, where somebody stood), choose the version most of them share, keep the picture vague at that point, and tell the user.
- **Real people** are named with respect, and no face is made up for them.

### Tragedies and real lives

- **Dignity first.** Show what a person did and what surrounded them: a coat, a road, a hand on a rail. No visible injuries, no bodies, no suffering as a thrill.
  An empty street with one shoe says more, and platforms do not hide it.
- **The event is not an effect.** No slow admiration of an explosion. One moment, seen from where the person stood, then what it did to people.
- **Name the kind of picture on screen:** "Animated reconstruction" when it begins, "Symbolic picture" for one that never happened like that.
- **Make up no documents.** No invented letters, drawings, headlines, signs or handwriting, also not in a foreign script. Turn the page away from the camera, or show grey lines.
- **Period and place are checked:** clothes, vehicles, wires, uniforms, the season, the position of the sun. List what you did not compare with photographs.
- Numbers of dead are given with "about" or as a range, with their source and year.
- Humour, a twist or a hook never comes at the cost of the victims. "The luckiest man" is a question, not a joke.
- End on the person's own meaning, taken from a source, not on a slogan. No request to subscribe over it.
- At the end tell the user which facts are solid, which are disputed, and what you simplified.

When you present it, give the idea in two sentences, the opening word for word, the question and its payoff, the scenes as a short table, and what you assumed.
For a look that has not been made before, say that a look test and a moving test come first, and that you will show both.
Mention early what the engine cannot do, with what you will do instead. Then ask for approval.

## Check it before you show it

- Read only the lines "The viewer". Do they rise, turn and pay? Where nothing new is felt, known or wondered, the scene goes.
- Is frame 0 already the subject, and would you stop for it without sound?
- Does the video answer exactly the question that the opening raises?
- Say the scenes with "but" and "so" between them. Where only "and then" fits, something is missing.
- Cover the narration. Do the pictures alone still tell something?
- Does each scene look different from the one before: size, place, or kind of picture?
- Is there one moment people will remember? Give it time, and a picture for all of that time: write down what is seen in each half second of it.
- Can you say how each sound ends?
- Does it end? The last scene answers the opening, or says what it means for today. Then one last picture, two to three seconds without
  words, and music that comes to rest. A film that only loops back to its first frame feels cut off.
- Does every object, gesture and effect exist in the engine, or have you planned to draw it?
