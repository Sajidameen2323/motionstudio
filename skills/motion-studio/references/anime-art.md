# Anime art of a game

How to turn a real game into drawn anime pictures that its players recognise at once. The engine draws them, so they cost nothing. Pictures from an image generator or from an
artist work too, see "Finished paintings".

## 1. Look before you draw

1. **Find pictures.** Search for official key art, screenshots, the character's page in a wiki, and an anime or comic of the game if there is one. Open them and look. Three for
   each character: whole figure, face, and from behind. Two for each place.
2. **Looking is enough.** You need no file. If the user should have some, ask before you download. Never put a screenshot, a logo or an official drawing into the video, unless the
   user has the right to it and asks for that.
3. **Draw anew.** Take what somebody looks like: shapes, colours, things they carry. Never trace a picture, or rebuild its composition.
4. **Check the lore** in two places: the game's own words (dialogue, item descriptions) weigh most, then wikis. Mark what is a theory.

Then write `BIBLE.md`, before the storyboard:

```markdown
# <Game>: what makes it recognisable
Looked at: <pages, and when>

| Who or where | Always there (3 to 6 things) | Outline | Colours |
|---|---|---|---|
| <character> | <hair, mark, cloth, weapon> | <what you see if all is black> | <4 hex values> |

Order of events: <what they wear, carry and have lost at each point of the story>
Lore: <claim>: <source>. <stated, implied or theory>
```

The order of events matters: players see at once if somebody has a scar, a weapon or an iron arm before the scene in which they get it.

## 2. What makes it look like anime

| Rule | How |
|---|---|
| Flat colour, one shadow with a hard edge | Plain fills inside `Cel`. No gradients on figures |
| Shadows are cold, never grey or black | `shadeColor`: violet or blue |
| Thin dark lines that end in a point | `ink` 4 to 6 on a figure that fills the frame, less on a small one |
| An edge of light lifts the figure off the background | `rim`, in the colour of the moon, fire or sun behind it |
| Few colours: two for the place, one for the hero that nothing else has | Take them from the game's pictures |
| Painted, soft background behind hard figures | `AnimeSky`: `wash` up for mist and ink, down for a clear sky |
| Held poses, moving cloth | The figure stands still. Hair, scarf and hem are drawn twelve times a second |
| A low horizon and one huge moon or sun | `orb` exactly behind the head or the blade |

**Keep it clear.** A picture is clear if somebody gets it in one second, at the size of a phone:

- **The face or the outline stands on the plainest and lightest part** of the background. If hair and night are both dark, put the moon, mist or a `rim` between them.
- **Three steps of light:** background light, middle in between, figure dark, or the other way round. Look at the still with your eyes half shut. If it turns into one patch, change it.
- **Lines get thinner with distance:** near things have the thickest line, the background has none.
- **Detail only where people look:** face, hands, weapon. Cloth is large and quiet.
- **Nothing touches by accident:** no blade that ends exactly on an edge, no horizon through a neck.
- **Look at a full-size still, never only at a small sheet:** eyes, hands and thin lines go wrong there first. In a wide shot the face needs at least 60 pixels, or show the back or the outline.

## 3. The shots

Take a different one for each scene. Most lore videos need only these:

| Shot | Says | Made with |
|---|---|---|
| Small figure from behind, before something vast | The journey, the burden | `AnimeFigure` with `view="back"`, `AnimeSky`, a slow way out |
| Eyes alone | A decision, a secret | `AnimePortrait` with `Camera` zoom 2.5 to 3 on the eyes. Change `moods` on the word |
| Face beside the name | Who it is | `AnimePortrait` on one third, `Text` on the other |
| Two enemies, one of them only an outline | What is at stake | Two figures and the light between them |
| The blow | The turn of the story | See below |
| A thing left behind | What it cost | A sword, a mask, an empty chair. Almost no movement |
| The place without people | Time has passed | `AnimeSky` with another light than before |

## 4. Faces

`AnimePortrait` takes a design. `show PortraitDesign haircuts moods` lists what it can have. Start from the nearest haircut, then add what only this character has:

```tsx
import { AnimePortrait, AnimeSky, Camera, Cel, Stage, useCue, useFormat, type PortraitDesign } from "@motionstudio/engine";

const ronin: PortraitDesign = {
  skin: "#DDB28C",
  hair: { cut: "topknot", color: "#1C1A20", locks: [[-60, -140, -96, 40, 24, -20]] },
  eyes: { color: "#6E5338" },
  outfit: { main: "#30445E", trim: "#C9B98E" },
  scarf: "#A33A2C",
  marks: <path d="M 70 -40 L 84 10 L 78 76" fill="none" stroke="#A8604E" strokeWidth={7} strokeLinecap="round" />,
  behind: <Cel><path d="M -190 200 L -330 -180 L -300 -192 L -150 190 Z" fill="#5E1E24" /></Cel>,
};

export const Oath = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const swore = useCue("swore");
  const [x, y] = [width * 0.6, height * 0.46];
  return (
    <Camera shots={[{ at: 0 }, { at: swore - 0.05, zoom: 1.05 }, { at: swore + 0.12, x, y: y + 28 * size, zoom: 2.8, ease: "snap" }]}>
      <Stage>
        <AnimeSky top="#0F1730" bottom="#5B7FA0" orb={{ x: 0.6, y: 0.4, r: 0.34, color: "#EAF1F4" }} />
        <AnimePortrait design={ronin} x={x} y={y} scale={1.1 * size} rim="#CFE0F2" moods={[{ at: 0, mood: "closed" }, { at: swore, mood: "stern" }]} />
      </Stage>
    </Camera>
  );
};
```

- `marks` lie on the skin and below the hair, `behind` is behind the head, `body` on the coat, `over` on top of everything: a helmet, a mask, a patch over an eye.
- Left and right: the character's left is on the right side of the picture. The wrong side is the first thing that players notice.
- Someone who never shows their face needs no portrait. Draw the helmet, as large shapes, with one light in the slit.
- Creatures are drawn as an outline with eyes. What is not shown is larger.

## 5. Figures, weapons, places

`AnimeFigure` draws a whole person from the same design as the portrait, from the front or from behind, in the pose you name: `show AnimeFigure stances`. Start with it, because its
proportions, joints and grip are right. Then add what only this character has:

```tsx
import { AnimeFigure, AnimeSky, Stage, useFormat, type PortraitDesign } from "@motionstudio/engine";

const ronin: PortraitDesign = {
  hair: { cut: "topknot" }, scarf: "#A33A2C",
  outfit: { main: "#30445E", trim: "#C9B98E", sash: "#3A2A24", legs: "#2A2A34", leftArm: "#CDBB97", coat: "long" },
};

export const Standoff = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  return (
    <Stage>
      <AnimeSky orb={{ x: 0.5, y: 0.4, r: 0.3 }} />
      <AnimeFigure design={ronin} view="back" pose="lowered" weapon="katana" x={width * 0.3} y={height * 0.9} scale={0.8 * size} rim="#CFE0F2" />
      <AnimeFigure design={{ ...ronin, cape: "#111111" }} pose="guard" flip weapon="greatsword" x={width * 0.72} y={height * 0.86} scale={0.8 * size} silhouette="#131326" rim="#CFE0F2" />
    </Stage>
  );
};
```

- `chest` holds armour and straps, `weapon` also takes your own drawing with its grip at 0, 0, and `outfit.leftArm: "none"` is an arm that is lost.
- Change `pose` on a cut or in the four frames of an `ImpactFrame`, never in plain sight: it does not move from one to the next.
- Light from the same side on everybody: give `light` and `rim` to all, or to nobody.

Creatures, heavy armour, and anybody whose outline is not that of a person: draw your own. `warden.tsx` in the example of the `lore` preset is one from behind. Its way:

1. All colours of a character in one object, used by every shot of them.
2. **Outline first.** Draw it in one dark colour and look at a `still`. If it could be anybody, change it now: details do not save it. `silhouette` shows the same for an `AnimeFigure`.
3. Then 6 to 10 large shapes from back to front: legs, weapon, arms, coat, scarf, hair. Each form in a `Cel` of its own, all with the same `light` and `rim`.
4. A grown figure is seven heads high. A smaller head makes it heroic, a larger one a child.
5. Hem and scarf follow a wave that runs along the cloth, later and stronger towards its end. Step the time: `Math.floor(time * 12 + 1e-6) / 12`.
6. A weapon has its grip in the hand. Turn it around the grip, and let a sleeve or cloak cover what is hard to draw.
7. A place needs one thing that names it (a castle in tiers, a great tree, a ruined gate), one plant or weather, and mist between them. Put them on `Layer`s.

## 6. The blow

One in the video. On one time, `strike`, in a gap of the narration:

| Second | What |
|---|---|
| `strike` - 1.2 | The music thins out (`hush` of the scene), nobody moves, a `riser` or near silence |
| `strike` | `ImpactFrame` around the `Camera`, `Slash`, the hit in the sound, `shake` |
| + 0.08 | The camera is suddenly closer: `ease: "snap"` |
| + 0.4 | `SpeedLines` end, sparks fall |
| + 1 | The next picture, quiet, or the result |

Give the scene a number for `seconds`, about 2.5 more than the last word needs: with `"narration"` it ends before the blow has rung out.

`ImpactFrame` turns the picture into two colours for four frames. Never several in a row: quick flashes can harm people with epilepsy. Show a wound as light and a cut of the picture, not as blood.

## Finished paintings

Painted art has more detail than drawn shapes. If the user has an image generator, an artist or pictures of their own, `Plate` moves them. Ask which way they want in the storyboard,
and before anything is paid for. Do not send anything to a service that the user did not agree to.

With ComfyUI on this computer the engine can order the pictures itself, and rembg cuts the figures out: [pictures.md](pictures.md).

Give the user, or the generator, one prompt for each picture, all built alike so that they belong together:

> [who, with their 3 to 6 things from the bible], [pose], [place], [light and time]. Hand-drawn anime film still, clean ink lines, flat cel shading with one hard shadow, painted
> background, [4 colours]. [Shot size and angle], empty space on the [side] for text. No text, no logo, no watermark, no border.

- Ask for the place and the figure as separate pictures, the figure on a transparent background. Then they can move apart: `Plate` with `depth` 0.3 for the place, `figure` for the hero.
- Give the first good picture of a character as a reference for all later ones. Then the face stays the same.
- At least as large as the video, a third larger where the camera goes close. Files go to `public/art/`.
- Look at each at full size: hands, weapons, the side of a scar, letters that mean nothing. One wrong picture is worse than one less.
- Do not mix painted and drawn figures in a video.
