# Voice, music and sound

You cannot hear the result. The tools measure loudness and silence, nothing more. Say so, and ask the user to listen.

## Narration

- Write for the ear: short sentences, plain words, contractions. One thought per line.
- Write numbers and abbreviations as they are spoken: "twenty three degrees". The captions show exactly these words.
- People in a conversation answer after 0.1 to 0.3 seconds. A `pause` of 0.5 is already long, and over 0.7 it needs something to see and hear.
  `check` and `render` report every moment without any sound.
- `say` gives the voice another spelling, or a sound such as `[sigh]` or `[laugh]` for a `like` voice, while the caption shows `text`.
- A word the voice gets wrong: spell it as it sounds, then check how the caption looks. If it looks odd, use another word.
- A line that was read too fast: write it again in `say` with "..." where the breath belongs, and run `voice` again. The same number of words keeps exact times.
- Change the text, and that line needs `voice <name>` again. Only changed lines are made anew.

## Voices

A voice with `like` speaks like a short recording, accent included. It runs on this computer, free of charge, at about 5 to 10 seconds of work per
second of speech. The cast uses recordings from `cast/voices/`. **Their licence asks for a credit:** `voice` prints it, so put it in the description
of the video and tell the user. For a new voice use only a recording that the user may use, of somebody who agreed.

Without a key, Kokoro speaks on the computer, free of charge. English voices are named `af_…` and `am_…` (American, female and male), `bf_…` and
`bm_…` (British). Reliable choices: `af_heart`, `af_bella`, `af_sarah`, `am_michael`, `am_fenrir`, `am_puck`, `bf_emma`, `bf_isabella`,
`bm_george`, `bm_lewis`, `bm_fable`. `speed` 0.9 is grave, 1.1 is brisk. `show VoiceChoice` lists the accents, which are approximations: lighter than a
native speaker's.

**Sounds stiff?** With ElevenLabs set `expressive: true` on the voice. The livelier model then reads each scene in one take, so lines flow into
each other. Before you record a whole film, let the user choose between two or three voices that read the same dramatic sentences.
On the free plan the voices of the Voice Library do not work, and commercial use is not allowed: tell the user.

With `ELEVENLABS_API_KEY` set in the environment, ElevenLabs speaks instead. It costs the user's credits and needs an `elevenlabs` voice id for each
speaker. Run `voice <name> --check` first. `--provider kokoro` stays free. Never ask for the key in chat and never write it to a file.

The user's own recording: put it in `public/` and write `{ text: "Hello.", recording: "hello.wav" }`.

Give each speaker a clearly different voice: another pitch, accent or speed.

## Sound effects

`show sounds` lists them. Give a `Sound` the same time as the action it belongs to.

- Your own effect: put the file in `public/` and write `<Sound src={asset("door.wav")} at={2} />`. The built-in ones are few and neutral. If a
  joke depends on a sound, ask the user for a recording, or make a simple one with a script and say that you could not listen to it.
- Sound the actions that matter, at most two or three in a scene. Not every entrance needs a pop.
- Heavy things are lower: `rate={0.7}`. Small ones higher: `rate={1.3}`.
- The same sound again and again gets annoying. Vary `rate` and `volume`, or leave it out.
- Before a punchline let the music drop, not the whole sound.
- `preview` and `render` print how loud each effect is against the voice. Under speech stay about 6 dB below it. Alone, a normal effect is around
  the voice or below, and only the biggest hit of the film goes above, up to 6 dB.
- The sound comes on the frame of the contact, or one frame later. Never before it.
- `whoosh` is for small, quick things in light videos. In a serious film it sounds cheap. Let the music carry a change of shot (a swelling
  chord that ends on the cut, a new harmony), or cut without any sound.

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

## Music

`show tracks` lists the built-in ones. In `video.ts`: `music: { src: tracks.ember, volume: 0.38 }`. The music becomes quieter under speech by itself. With narration start
at a `volume` of 0.38, then follow what `validate` says. It warns if the music covers the voice, and if nobody would hear it. Use `music: false` if the mood needs silence. The user's own music goes through `asset("song.mp3")`, if they may use it.

`pulse` has a beat every 0.5 seconds. Place hits on it, and count from the start of the **video**: a scene starts at the sum of the earlier
scenes minus their transitions. `validate <name>` prints each start.

To drop the music for a moment, give the scene a `hush`: `hush: { from: "out" }` lowers it on that spoken word until the scene ends, and
`hush: { from: 0, to: "hard" }` brings it back on another word. Use it once in a video, before the line that matters.

### How short videos use music

For Reels, Shorts, TikTok and other videos on a phone:

- **The first second has sound.** Start on a note, a hit or the first word, never with a fade from silence. The idea is clear within three seconds.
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

The built-in tracks are even: good for a calm explainer, too flat for a disaster, a discovery or a twist. For those write a `score.ts` in the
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
