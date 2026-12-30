---
name: game-lore
description: Makes an anime-style lore video about a video game, with its characters, places and fights drawn anew as anime art from real pictures of the game and its checked lore, rendered to MP4 with MotionStudio. Use when the user asks for a game lore video, a lore explainer, the story of a game, boss or character such as Sekiro, Elden Ring or Hollow Knight, or an anime-style video about a game.
---

# Game lore in anime style

A kind of video made with MotionStudio. **First read [the main skill](../motion-studio/SKILL.md) and follow all its steps**,
approvals and sound rules included. This page only settles what it leaves open.

## Choices

| | |
|---|---|
| Preset | `lore` |
| Style | `anime` |
| Format | landscape, or reel for Shorts, Reels and TikTok |
| Length | 45 to 90 seconds |

```
node <skill>/scripts/motionstudio.mjs create <name> --preset lore --style anime --for <destination> --quality <quality>
```

`<skill>` is the folder `motion-studio` beside this one. What the user asks for goes before these choices.
With a [style pack](../style-pack/SKILL.md), write `--pack <pack>` instead of `--style`.
The format is what to recommend: the user chooses destination and quality, as step 1 of the main skill says.

## Before the storyboard: the bible

Read [anime-art.md](../motion-studio/references/anime-art.md) and follow it from the top. **Never draw a character of a game from memory.** Look at real pictures of the game
first, then write `BIBLE.md` in the project: what makes each character and place recognisable, their colours, and the source of each fact of the lore.

## Shape

Fill it with what [attention.md](../motion-studio/references/attention.md) asks for: a question, small answers that open new ones, a payoff late.

1. The strangest true thing about them, over the strongest picture. No "today we look at".
2. Who they were, and what they wanted. The name, once, large.
3. What they did, or what was done to them. The one blow of the video.
4. What it cost. Then what the player walks past without knowing it: that is the payoff.

## Craft

- Each scene is one composed picture, as from an anime film: a figure against the moon, the eyes alone, two enemies in a field, an empty place afterwards.
- `AnimePortrait` for faces, `AnimeFigure` for whole people, with the same design. `Cel` for whatever you draw, `AnimeSky` behind it. `SpeedLines`, `Slash` and `ImpactFrame` belong to the blow, and to nothing else.
- Hold a picture and let wind, embers and a slow camera live in it. Then cut hard.
- Say which facts the game states, which come from item descriptions, and what is a theory of the fans. Say "some believe" for the last kind.
- The look test of step 5 is not optional: show the hero and one place beside your list of what makes them recognisable.

## Voice and music

Cast them after the game's own mood, as "Casting" in [audio-guidelines.md](../motion-studio/references/audio-guidelines.md) says. While you look at pictures, also note how the game sounds: its instruments, its pace, who tells its story.

| Heart of the video | Voice | Music |
|---|---|---|
| Loss, a curse, a fallen land (Sekiro, Dark Souls, Hollow Knight) | Low, worn, slow | `dusk` |
| Duel, war, a boss | Low and firm, short sentences | `clash`, with `hush` on the word before the blow |
| A bright or strange world | Curious, warm | `drift` or `ember`, or music made for it |

`dusk` sounds of old Japan. For a knight, a robot or a pirate take `ember` or `clash`, or offer music made for it. Never copy the game's own music or imitate the voice of its actors.

Read [scene-composition.md](../motion-studio/references/scene-composition.md) and [audio-guidelines.md](../motion-studio/references/audio-guidelines.md) before you build.

## Check as well

- Would a player name the character from the still alone, with the title covered? And from the outline alone?
- Does each character look the same in every scene, and right for that moment of the story?
- With closed eyes: do voice and music sound like this game?
- Tell the user: this is fan art of somebody else's game. Before they earn money with it, they should read the publisher's rules for fan content.
