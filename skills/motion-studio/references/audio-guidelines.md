# Voice, music and sound

You cannot hear the result. The tools measure loudness and silence, nothing more. Say so, and ask the user to listen.

## Plan the sound with the story

Sound tells the viewer **how to feel about** a picture, often before they understand it. Decide it in the storyboard, scene by scene, not at the end.
[attention.md](attention.md) says what each part of the video has to do. This is what sound does for it:

| Part | What the viewer should feel | Sound |
|---|---|---|
| The first half second | Something is happening | The first word together with one clear sound that belongs to the picture: a crack, a lid, a match. No fade in |
| Foothold | I know where I am | The place, very low, and a simple pulse |
| A new question | Hm? | The music stops moving: a held note, or the tune breaks off before its last note |
| Rising | It comes closer | One layer more, a shorter gap between the beats, a sound that repeats and grows (a drip, a tick, steps) |
| A turn, on "but" | Oh | The drums or the bass drop out on that word. Contrast, not a louder effect |
| Held breath | Now | Up to a second with almost nothing: the smallest sound in the scene, close: cloth, breath, a grain of sand |
| Payoff | Yes | The one big sound of the video, on the frame, with the tune whole for the first time |
| Last look | So that is what it means | The same first sound or tune again, small. Then a note that ends |

- **Growing sounds pull.** People turn to a sound that gets louder, as if something came nearer, sooner and for longer than to one that stays or fades. So a rise belongs before
  what they must not miss, and ends exactly there. Used for every cut, it means nothing.
- **Contrast is what is loud.** A hit after a quiet second is bigger than a louder hit after noise. Make the space before it.
- **One sound that is only this story's:** the drip, the bell, the tram. First small and in passing, then as a warning, at last as the answer. Three times is enough.
- **Hear it first, see it then.** What sounds from outside the frame makes people ask what it is. Let the picture answer within two seconds.
- **Real before designed.** A drop, a page, a cup, a phone on a table: sounds people know from their own day are pleasant and are believed. A designed "whoosh", "boom" or "glitch" sounds like a machine. See "Sound effects".
- **Nothing for things that nobody looks at.** Each sound says "look here". Two at once say nothing.

## Narration

- Write for the ear: short sentences, plain words, contractions. One thought per line.
- Write numbers and abbreviations as they are spoken: "twenty three degrees". The captions show exactly these words.
- People in a conversation answer after 0.1 to 0.3 seconds. A `pause` of 0.5 is already long, and over 0.7 it needs something to see and hear.
  `check` and `render` report every moment without any sound.
- `say` gives the voice another spelling, or a sound such as `[sigh]` or `[laugh]` for a `like` voice, while the caption shows `text`.
- A word the voice gets wrong: spell it as it sounds, then check how the caption looks. If it looks odd, use another word.
- A line that was read too fast: write it again in `say` with "..." where the breath belongs, and run `voice` again. The same number of words keeps exact times.
- Change the text, and that line needs `voice <name>` again. Only changed lines are made anew.

## Casting: a voice and a track that fit

**The preset's voice and music are a first guess, not a choice.** Choose both for this story, write them with the reason into the storyboard, and let the user hear them. In this order:

1. **Three words for the feeling** the video leaves behind, such as "loss, honour, cold". Not the topic: a game about samurai can be sad, furious or funny.
2. **Who is telling this?** Somebody who was there, a chronicler, a friend, a teacher. That gives age, sex, accent and pace.
3. **Find two or three voices** in the table below, or with `motionstudio.mjs voices`, which lists those of the user's ElevenLabs account with what each is made for, for free.
4. **Hear them on the real script:** `audition <name> --voices bm_george,bm_lewis,am_onyx` speaks the longest line of the project in each free voice and prints pace and pitch. You cannot hear, so give the user the files and ask.
   For ElevenLabs name the candidates with their descriptions, and make one line in each only after a yes, because it costs credits.
5. **Then the music,** for the same three words, slower or faster than the voice but never against it.

| The story is | Voice | Pace: `speed` | Music |
|---|---|---|---|
| Dark lore, loss, old Japan, a mystery | Low or worn, calm: `bm_george`, `bm_lewis`. ElevenLabs: George, Bill, Brian | 0.88 to 0.95 | `dusk` |
| A battle, a rivalry, a boss | Low and firm, short sentences: `bm_lewis`, `am_onyx`. ElevenLabs: Harry, Adam, Daniel | 0.95 to 1.02 | `clash` for the fight, silence around the blow |
| Sad or true, people of our time | Warm, near: `bm_george`, `af_heart`, `bf_emma`. ElevenLabs: Daniel, Lily | 0.9 to 0.95 | `ember` |
| A tale for children | Bright and warm: `bf_emma`, `af_heart`. ElevenLabs: Lily, Matilda | 0.92 to 1 | `ember`, or `romp` if it is funny |
| How something works | Clear, awake: `af_heart`, `am_michael`. ElevenLabs: Matilda, Eric, Alice | 1 | `drift` |
| A joke, a sketch | Quick, with character: `am_puck`, `bm_fable`. ElevenLabs: Liam, Callum | 1.05 | `romp` |
| A launch, an advert | Sure of itself: `af_bella`, `am_fenrir`. ElevenLabs: Bella, Adam | 1.05 to 1.1 | `pulse` |

Measured on one English line, at speed 1. Lower is graver:

| Pitch | Voices |
|---|---|
| Very low, 85 to 90 Hz | `bm_lewis`, `am_onyx` |
| Middle, 120 to 130 Hz | `am_michael`, `am_puck`, `bm_daniel`, `am_adam`, `bm_fable` |
| Higher men's voices, 145 to 160 Hz | `bm_george` (slow, 164 words a minute), `am_fenrir` |
| Women, 190 to 215 Hz | `bf_emma`, `af_bella`, `af_heart`, `af_sarah`, `bf_isabella`. `af_nicole` whispers and is the slowest |

Kokoro's makers rate `af_heart` and `af_bella` best, and `bm_lewis`, `am_onyx`, `am_adam` low: they are deeper, but less clean. Pitch says nothing about beauty, so an audition decides.

**Rules**

- One narrator for the whole film. A second voice only for somebody who speaks in the story, and clearly different in pitch or accent.
- The accent belongs to the teller, not to the topic: no put-on Japanese or Russian accent for a story from there.
- Names are the test. Let the audition line contain the hardest name, and correct it with `say`.
- Music has no singer under a voice, and no happy key under a death. If the feeling changes in the middle, the music has to change too: `hush`, a track of another kind, or a score.
- `video.ts` takes one track for the whole film. For a story with a quiet part and a fight, take the one for its heart and leave the other feeling to `hush` and effects, or make music in `parts`, or a score.
- If no built-in track fits, say so and offer one from ElevenLabs. Never take the nearest one in silence. And never the same track as in the user's last video without a reason.
- With an ElevenLabs key, every speaker needs an `elevenlabs` id. `voice` stops if one is missing, because a stock voice fits only by accident.
- After recording, check that the pace is right: 130 to 160 words a minute for grave stories, up to 180 for lively ones. Slow down with `speed`, and with fewer words.

**Before you go on, answer in the storyboard:** Would somebody who hears only the voice and the music, and sees nothing, guess what kind of story this is? If not, choose again.

## Voices

A voice with `like` speaks like a short recording, accent included. It runs on this computer, free of charge, at about 5 to 10 seconds of work per
second of speech. The cast uses recordings from `cast/voices/`. **Their licence asks for a credit:** `voice` prints it, so put it in the description
of the video and tell the user. For a new voice use only a recording that the user may use, of somebody who agreed.

Without a key, Kokoro speaks on the computer, free of charge. English voices are named `af_…` and `am_…` (American, female and male), `bf_…` and
`bm_…` (British). Reliable choices: `af_heart`, `af_bella`, `af_sarah`, `am_michael`, `am_fenrir`, `am_puck`, `bf_emma`, `bf_isabella`,
`bm_george`, `bm_lewis`, `bm_fable`. Which one: "Casting" above. `speed` 0.9 is grave, 1.1 is brisk. `show VoiceChoice` lists the accents, which are approximations: lighter than a
native speaker's.

**Sounds stiff?** With ElevenLabs set `expressive: true` on the voice. The livelier model then reads each scene in one take, so lines flow into
each other. Before you record a whole film, let the user choose between two or three voices that read the same dramatic sentences.
On the free plan the voices of the Voice Library do not work, and commercial use is not allowed: tell the user.

With `ELEVENLABS_API_KEY` set in the environment, ElevenLabs speaks instead. It costs the user's credits and needs an `elevenlabs` voice id for each
speaker. The cast and the built-in characters have one that fits them, so pass on their `voice`. With ElevenLabs the accent comes from the voice
itself, and `accent` changes nothing. These voices are from the Voice Library: on a free plan ElevenLabs answers 402. Then use `--provider kokoro`, which has the
same accents, or a standard voice: bIHbv24MWmeRgasZH58o (relaxed American man), CwhRBWXzGAHq8TQ4Fs17 (laid-back American man),
onwK4e9ZLuTAKqWW03F9 (formal British man), Xb7hH8MSUJpSbSDYk0k2 (clear British woman), hpp4J3VqNfWAUOO0d1Us (warm American woman). Run `voice <name> --check` first. `--provider kokoro` stays free. Never ask for the key in chat and never write it to a file.

The user's own recording: put it in `public/` and write `{ text: "Hello.", recording: "hello.wav" }`.

Give each speaker a clearly different voice: another pitch, accent or speed.

## Music and effects from ElevenLabs

ElevenLabs can also make music and effects from a description. **Offer it whenever it is available, and let the user decide,** because it costs their credits.

1. **Is it there?** `motionstudio.mjs sound` says so, with the plan and the credits left. It costs nothing. If it is not available, do not offer it: use the built-in sounds and tracks,
   and mention once, at the end, that a key would allow sounds made for the video.
2. **Offer it with the storyboard,** as one question: what you would make, what for, about how many credits, and that the built-in ones are free. For example:
   *"ElevenLabs is set up (31,000 credits left). I would make a 40-second score that grows until the lid opens (about 250 credits), its creak and 20 seconds of rain (880). Or I use the
   built-in sounds for free. Which do you prefer?"* The user may want only the music, or only the effects. If they already asked for it or refused it, do not ask again.
3. **After a yes** write `sounds.json` in the project, and show the cost with `sound <name> --check`. If it is clearly more than you said, ask again. Then run `sound <name>`.
4. **Use the files** as any other: `asset("sound/<name>.wav")` in `Sound`, `Ambience`, `music` and the `sounds` of a scene. All rules on this page hold for them.

```json
{
  "lid": { "effect": "small wooden chest lid creaks open slowly, close, dry room", "seconds": 2 },
  "rain": { "effect": "soft steady rain on leaves, distant, no thunder", "seconds": 20, "loop": true },
  "score": {
    "music": "warm orchestral score, 90 BPM, plucked strings, felt piano, clarinet",
    "parts": [
      { "name": "Calm", "seconds": 14, "styles": ["sparse", "curious"] },
      { "name": "Tension", "seconds": 16, "styles": ["low pulsing strings", "growing"] },
      { "name": "Payoff", "seconds": 10, "styles": ["full orchestra", "bright", "ends on a last chord that rings out"] }
    ]
  }
}
```

- **What to make:** the music, the one sound that is only this story's, places, and things a joke or a turn depends on. For a drop, a page, a tap, a cup or a phone tone listen to the built-in recordings first: they are real, and free.
- **An effect** is described like something a microphone could have been next to: **what happens, once or how often, what it is made of, where, how near, how gently.**
  *"One single drop of water falls into a still bowl in a quiet kitchen, close, soft and round."* *"Phone messages arrive on one phone on a wooden table, first one, then more and faster until they overlap, quiet room."*
  Never by its use or its size: "UI sound", "transition", "cinematic", "epic", "huge", "impact", "digital", "glitch" and "sci-fi" bring exactly the sound of a machine. For a pile write the whole pile as one sound, because then it grows like a real one.
- **Length and price:** 0.5 to 30 seconds, about 40 credits a second, so ask for no more than you need.
  Effects and loops come at one level, so set `volume` in the scene as for the built-in ones.
  It starts at once, so give it the time of the contact. `loop` is for `Ambience` and has no seam.
- **The user's own library.** `sound --library --check` lists everyday sounds that every video of this user can share: a drop, tea, a phone, a door, a match, a coat. Write `"ping": { "from": "phone-message" }` in `sounds.json`, and it is made
  the first time and free from then on. It costs credits like any other, so it needs the same yes. Add good new ones to `sound-library/sounds.json` in the workspace.
  Never put files from ElevenLabs into a public repository, a template or a sound pack: its [terms](https://elevenlabs.io/creative-terms) allow them only as part of something bigger, such as a video.
- **Music** says kind, mood, instruments, tempo and room. Three or four instruments that leave the range of the voice free. Ask for notes that ring in a room with a
  little reverb: with "dry" and "staccato" they stop dead, and `validate` warns. No names of artists or songs. It has no singer unless you write
  `"vocals": true`. Do this last, when the voice is recorded: `validate` prints the length of the video and the start of each scene, and the `parts` follow those. A part has at least 3 seconds.
  Make it as long as the video, because shorter music starts again. Set `fadeOut: 0` in `music` if it ends on its own last chord.
- **It lands near a word, not on it.** Put the exact hits in `Sound`, and stops in `hush`. A film whose music has to follow single words needs "A score of its own".
- **Something not right?** Change the description, or add `"take": 2` for another try. Each new take costs again (music took about 350 credits a minute in a small test in December 2026). Earlier ones stay in the project's `sounds/`, and going back to one is free.
- **You cannot hear any of it.** Give the user the files to listen to before the final render, and say which moments matter. Check the measured levels as always.
- **Rights:** a free plan does not allow commercial use, and has no music. For paid plans the [music terms](https://elevenlabs.io/music-terms) say what is allowed: tell the user if the video is an
  advertisement, or for film or television.

## Sound effects

**The aim: natural and pleasant, never forced.** A viewer should not notice "a sound effect". They should feel that the thing in the picture is really there. If a sound is only there because something moves on screen, it is forced: leave it out.

**Choose in this order, for each moment, and write the answer into the storyboard:**

1. **Would anything here make a sound?** Something touches, falls, opens, pours, is used, or arrives. A title that fades in, a chart that grows, a camera move and a cut make none: music and voice carry them. Silence is a good answer, and the most common one.
2. **What is it, in real life?** Name thing, material, place and how gently: "a ceramic cup, on wood, in a quiet kitchen, set down softly". An abstract thing gets the sound of what it stands for: too much to do is a phone whose messages pile up,
   money leaking away is a dripping tap, an idea that settles is one drop in still water, a decision is a stamp on paper, relief is a breath out.
3. **Which everyday sound says it best?** Think of three, take the most specific one, not the first. If all your answers are `whoosh`, `pop` and `thud`, you have thought of the animation and not of the thing.
4. **Where is it from?** Built in (`show sounds`), made by ElevenLabs for this video or from the user's library, or a recording of the user. If none is right, leave it out. A wrong sound is worse than none.

| The picture | Not | But |
|---|---|---|
| Messages, mail, too much at once | Beeps in a steady beat | `<Sounds name="message" at={[1, 2.1, 2.8, 3.2, 3.45, 3.6]} growTo={1.4} />` with a `buzz` between them, then all of it stops |
| A drop, a tap, time that leaks away | A synthetic blip | `<Sounds name="drop" at={[0.6, 1.9, 3.1]} />`, with long, uneven gaps |
| Cards, photos, notes, a list | A `pop` for each line | `card` or `paper` for things that look like paper and are laid down. Nothing for plain text |
| Something is written or drawn | A `whoosh` | `scribble`, as long as the line is drawn |
| A chapter, a memory, a book | A `riser` | One `page` |
| An app or a website is used | "UI sounds" | `click`, `typing`, a `tap` of the finger, where a hand really does it |
| A number lands | A tick for each step and a boom | Nothing while it counts. One soft `tap` or `thud` at the end, if it matters |
| Something heavy is set down | A cinematic impact | `thud`, `rate` 0.8, and its material on the same frame |
| Tea, coffee, a break | Music alone | In their order: `pour`, `clink`, `sip`. Two of the three are enough |
| It is understood | A chime each time | The breath after it. `chime` at most once in a video |
| A big reveal | `riser` and boom | Half a second of near silence with one close, small sound. `riser` only in adverts and battles |

**Make it sound like a hand and not like a machine:**

- **Nothing repeats exactly.** For anything that happens more than once use `Sounds`: each time another take, pitch and strength. Give it uneven moments. Things that pile up come closer together, things that calm down come further apart.
- **On the contact.** The sound belongs to the frame where things touch or come to rest, not to the start of the movement. Same frame or one later, never before.
- **Soft edges, no sharpness.** Loud highs above 5000 Hz are what makes a sound unpleasant. The built-in ones are softened. A file from elsewhere that hisses or stings gets less `volume`, or a slower `rate` such as 0.85, or goes.
- **Quiet.** `volume` 0.2 to 0.5 for small things. They should be missed when they are gone, not noticed when they are there. `preview` and `render` print how loud each effect is against the voice: under speech about 6 dB below it, alone around it or
  below. Only the biggest moment of the film goes above, up to 6 dB.
- **Few.** One or two kinds in a scene, and one of them may be this story's own that comes back. `validate` warns when a video lives on `whoosh`, `pop`, `thud`, `tick`, `chime` and `riser`.
- **One room.** Sounds that belong together come from one place. Close, dry crockery and a hall of thunder do not share a kitchen. `Ambience` of the place, very low, glues them.
- **Size is pitch.** Bigger things are lower: `rate={0.8}`. Smaller ones higher: `rate={1.2}`. Beyond 0.7 to 1.4 a recording sounds false.
- **Changes of shot** need no sound. Let the music carry them, or let the next place be heard first. `whoosh` is soft air here, for something soft that really passes close by.
- Before a punchline let the music drop, not the whole sound.

Your own file goes in `public/`: `<Sound src={asset("door.wav")} at={2} />`. Do not make sounds with a script out of tones and noise: they are the reason why videos sound like machines.
You cannot hear any of this. Say so, name the two or three moments that depend on their sound, and ask the user to listen to exactly those.

### Nothing stops dead

A sound that plays for a moment and is gone in the next frame is the most common fault of automatic videos. It feels like a broken file.

| Moment | Do this |
|---|---|
| An effect rings longer than its scene | Put it in the scene's `sounds` in `video.ts`: `sounds: [{ src: asset("hit.wav"), at: "broke" }]`. It rings on over the cut. A `Sound` inside a scene ends with the scene, softly |
| The next place is heard before it is seen | `sounds: [{ src: asset("train.wav"), at: -0.5 }]`: 0.3 to 1 second ahead pulls the viewer over the cut |
| You need only the start of a long file | `seconds={1.5}` on `Sound`. It ends with a fade |
| The music makes room for the voice | The engine does it: down in about 0.35 seconds before the first word, back in about 0.7 after the last |
| The music has to go for a moment | `hush`. It takes 0.6 seconds to go and 0.8 to return. End it on the word that matters |
| The mood changes | Change the harmony or the instruments on the beat nearest to the cut. The old notes ring for about a second under the new ones |
| A build-up | 1 to 3 seconds, growing all the way, with its peak on the frame of the hit. No gap between the two, unless the gap is the point |
| A gap before the hit | At most half a second, once in a film, and the room still sounds: reverb, a low note, a breath of wind |
| A big hit | Three layers: a sharp start, a body between 150 and 1000 Hz, depth below. Then 1.5 to 3 seconds to die away |
| The end of the film | A last chord on the last picture, 1.5 to 3 seconds to ring. Never a fade in the middle of a phrase |

`validate` warns about music that stops dead. `preview` and `render` also find effects that are cut off, and files with an abrupt end. Fix all of them.

### Ambience

Sea, wind, rain or a street goes in `Ambience`, never in `Sound`: `<Ambience src={asset("sea.wav")} seconds={6} />`. It fades and moves below speech
by itself. Keep it felt, not noticed:

- While someone speaks it is at least 20 dB below the voice, and music 8 to 12 dB. The tools measure it: `validate` for music, `preview` and
  `render` for everything. They print how close each one comes, and warn below 14 dB for background and 6 dB for music.
- A `Sound` that goes on for two seconds or more while someone speaks counts as background too.
- Noise between 300 and 4000 Hz covers the voice and tires the ear. Made ambience stays mostly below 400 Hz, without hiss.
- Bring it in only where the place matters, and let it go again. Two noises at once, or noise from start to end, is too much.
- A rumble that is mostly below 60 Hz hurts on headphones and is missing on a phone. Keep most of a hit between 60 and 300 Hz.

## The mix

Three jobs, one place for each. When two sounds want the same place at the same time, one of them has to wait, move or go.

| Layer | Loudness | Where it lives | In charge |
|---|---|---|---|
| Voice | The reference. Everything is set against it | 150 to 5000 Hz, clearest at 2000 to 4000 | Whenever somebody speaks |
| Effects | About 6 dB below under speech, equal alone, up to 6 dB above for the one big hit | Short, in the gaps between words | On the action |
| Music | About 10 dB below under speech, 5 dB more without. Always there | Moving part at 200 to 2000 Hz, away from the clearest range of the voice | Between the lines |
| Place | 20 dB or more below | Mostly below 400 Hz | Never |

- **At most two or three things at a time.** The film editor Walter Murch worked by a rule of two and a half: with more layers of one kind, the ear hears a mass and no parts.
  If a scene has voice, music, place and an effect, the place goes silent for the effect.
- **Mix in this order:** voice alone until each word is clear. Then the big moment, as loud as it may be. Then the effects. Music last, up until it is felt and still not in
  the way. Then take one thing out.
- **Move before you turn up.** An effect that cannot be heard under a word belongs in the gap 0.2 seconds later, with its picture, not 6 dB louder.
- **Music never disappears.** A tune that sinks to nothing at each sentence and jumps back sounds like a fault, and the film loses its pulse. Leave the level to the engine:
  it measures each line and keeps the music 10 dB below the voice, and holds it steady in short pauses. For a calm lesson or older listeners `under: 13`, for a fast reel `under: 8`.
- **An effect does not push the music away.** It gets its place by timing and pitch: in a gap, on a beat, where the music is thin. `preview` and `render` warn when a hit is so loud
  that everything else dips with it. Only one moment of the film may stop the music, and that is a `hush`, on purpose.
- **Loud is a budget.** The loudest second belongs to the payoff. Write down which second it is. `preview` and `render` print the loudest effects: is it at the top?
- **Music with much in the range of the voice** (guitars, singing, bright pads) covers words even when it is quiet. Choose something without a singer, or
  write `makeRoom: 6` in `music`: it takes 6 dB out of exactly that range, only while someone speaks. Better than turning the whole track down. Not needed for `ember` or `dusk`.
- **A voice belongs to its place.** `space: "hall"` on a scene gives its characters the echo of a `room`, a `hall` or a `cave`. The narrator stays outside. Use it where the place matters:
  a church, a tunnel, an empty house. Never under fast talk, and not in every scene. One line can differ: `space: "none"`, or `"cave"` for a thought or a memory.
- **Everything has to pass three listeners:** a phone on a table (are the hits still there without bass?), earphones (does anything hurt?), and no sound at all (do captions and
  pictures carry it?). You can only plan for them. Ask the user to try the first two.

## Music

`show tracks` lists the built-in ones, and "Casting" says which story each is for. In `video.ts`: `music: { src: tracks.dusk }`, without a `volume`. `validate`, `preview` and `render` then measure track and voice and set the level, see "The mix".
Studio plays a guess. Write `volume` and `duckTo` only for a score that has its own loud and quiet parts: that turns the measuring off, and `validate` warns if the music covers the voice, or if nobody would hear it. Use `music: false` if the mood needs silence. The user's own music goes through `asset("song.mp3")`, if they may use it.

`pulse` has a beat every 0.5 seconds. Place hits on it, and count from the start of the **video**: a scene starts at the sum of the earlier
scenes minus their transitions. `validate <name>` prints each start.

To drop the music for a moment, give the scene a `hush`: `hush: { from: "out" }` lowers it on that spoken word until the scene ends, and
`hush: { from: 0, to: "hard" }` brings it back on another word. Use it once in a video, before the line that matters.

### How short videos use music

For Reels, Shorts, TikTok and other videos on a phone:

- **The first second has sound.** Start on a note, a hit or the first word, never with a fade from silence. The idea is clear within three seconds.
- **Start the tune where it is interesting,** not with its introduction. In a song of the user, find the bar before the change and put the change on the payoff.
- **Music fits the mood of the story, not the format.** Sound design supports what is told. Fast cuts with loud effects suit a joke or an advert,
  not a film that wants to be believed.
- **Cut on the music where nobody speaks,** and on words where somebody does. Every second or fourth beat is enough.
- **Something changes every 8 to 15 seconds** in the music too: an instrument joins or leaves, the harmony moves, the drums stop.
- **It also works without sound.** Part of the audience watches muted: captions on, and the pictures tell the story.
- **It works on a phone speaker.** Everything important lives between about 200 and 4000 Hz. Deep notes are an extra for headphones.
- **Loudness:** YouTube plays at about -14 LUFS and turns louder videos down. TikTok and Instagram publish no number. `render` levels the video to about -16, with peaks below -1 dB. Leave that alone.
- **A loop is optional.** If the end leads back into the start, the last note has to fit the first one. A real ending is better than half a loop.
- **Rights:** only the built-in music, music made for this video, or what the user may use. Popular songs are added in the app of the platform.

### A score of its own

The built-in tracks are even: good for a calm explainer, too flat for a disaster, a discovery or a twist. If ElevenLabs is available, offer music in `parts` for those. Without it, or if
the music has to meet single words, write a `score.ts` in the
project. [examples/two-bombs/score.ts](../examples/two-bombs/score.ts) is the pattern. It uses `@motionstudio/engine/sounds/score.ts`: `readFilm` gives the second of each spoken word, `createBand` the recorded
instruments and the level of each part against the voice, and `finish` writes the file. With such a score use `music: { src: asset("score.wav"), volume: 1, duckTo: 1, fadeIn: 0, fadeOut: 0 }`.

- **Plan it as a table first:** for each part of the story what the music does, and how loud it is under the voice and alone.
- **Always something that moves** in the middle range (between about 200 and 2000 Hz): a plucked or bowed pulse. Pads and bass alone disappear.
- **Tension grows** in several ways at once: faster notes, higher chords, more instruments, louder.
- **A stop is the strongest effect,** if it is played and not switched off. The last notes land on a word and ring out, and under them one low note or a
  heartbeat goes on for one to two seconds. It may be very quiet, never dead.
- **Notes ring over the border of two parts.** Give each part its own level, and every note the level of the part it begins in, as the table of parts
  does in that score. Never turn the finished mix down at a border: it chops everything that still sounds. Add the reverb after all volumes, for the same reason.
- **A climax is many layers, not one loud note:** drums in several sizes, low brass and strings, fast bows, cymbals, the tune in three octaves,
  and effects. Build up to it, give it two seconds without a word, 4 to 6 dB above the voice, and let it go on under the next line.
- **Bring the tune back.** Small at the start, huge in the climax, whole at the end.
- The engine keeps music low in gaps shorter than 1.4 seconds. A score that sets its own levels, with `duckTo: 1`, can rise in every gap.
- Do not level a finished score to one loudness. That takes the drama out again.

## How sure is this

Checked in December 2026. That sharp sounds are unpleasant is well measured: in a study of 129 everyday sounds, sharpness added most to annoyance after loudness ([ZAUD, 2025](https://journals.publisso.de/de/journals/zaud/volume7/zaud000073)), and water and wind are among
the sounds people like most ([thesis, Sheffield](https://etheses.whiterose.ac.uk/6468)). That real material and contact sound more natural than designed effects is what sound designers advise ([Sound Grail](https://soundgrail.com/blog/shape-movement-and-flow-in-modern-sound-design)), not a measurement.
Describing the action and the place instead of a category follows [ElevenLabs' own guide](https://elevenlabs.io/docs/overview/capabilities/sound-effects). Growing sounds draw and hold attention: [experiment with looming sounds](https://pmc.ncbi.nlm.nih.gov/articles/PMC6345893), with simple tones, not films. TikTok reports that 88% of
its users call sound essential ([its own study with Kantar](https://ads.tiktok.com/business/id/blog/kantar-report-how-brands-are-making-noise-and-driving-impact-with-sound-on-tiktok)), and in a survey of 2019 most people in the
United States watched videos on phones without sound ([summary](https://www.3playmedia.com/blog/verizon-media-and-publicis-media-find-viewers-want-captions/)). Both are true of somebody, so plan for both. How far below the voice: in a listening test with 22 people,
commentary needed at least 10 dB over music and 15 dB over ambience, tastes differed widely, and people who are not sound engineers wanted about 4 dB more ([Torcoli and others, 2019](https://salford-repository.worktribe.com/OutputFile/1489990)).
Slow returns against pumping are common advice of sound engineers ([Sound on Sound](https://www.soundonsound.com/techniques/duck-tales)). No study was found for `makeRoom`: it is craft. Murch's rule is a working habit
([on his rules](https://wrightonfilm.com/2010/10/28/rules-and-anarchy/)). Levels and tables here are craft and what the tools of this skill measure.
