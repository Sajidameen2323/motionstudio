# Which part for which need

A map, not documentation. Confirm every name and its props with `inspect-engine.mjs show <name>`. To see one, run
`motionstudio.mjs gallery <preview>` with the preview that `show` names, and open the picture.

| Need | Part |
|---|---|
| A person who talks and acts | `Character`, `extendCharacter`, or your images with `PictureCharacter` |
| A place with weather and time of day | `Environment` |
| Anything that appears, rests and leaves | `Animate` |
| A line, arrow or route | `Draw` |
| Something that follows a path | `Travel` |
| A drawing that appears stroke by stroke | `Sketch` |
| Falling, bouncing, stacking, swinging | `bakePhysics` with `Physical`. Its `impacts()` give the times for sounds and shakes |
| A city, system or machine made of blocks | `IsoScene` |
| Real depth: products, planets, solid letters | `Scene3D` with `Solid`, `Extrude`, `Text3D` (letters can arrive one by one), `Move3D` |
| A logo or flat drawing as shapes: arriving in pieces, drawn by a marker, solid | `Artwork`, `Sketch` with `shapesAt`, `Artwork3D`. See [pictures.md](pictures.md) |
| A painted picture, a photo, or a figure without its background | `Plate`. See [pictures.md](pictures.md) |
| A 3D model from a file, or one built in Blender | `Model3D`. See [blender.md](blender.md) |
| A thing that comes apart, with names on its parts | `Solid` in `Move3D`, or `Model3D` with `parts`. `Callout` with `screenPointAt`. See "Taking a thing apart" in [blender.md](blender.md) |
| A rendered shot, or a recording of the user | `Footage` |
| A serious 3D picture with film light, haze and a lens | `Film3D` with `filmLights` |
| A real-looking person who walks, sits or falls | `Figure` with `walkAt`, `posesAt` or `figureMoves` |
| Many people | `Crowd` |
| Streets, rooms and things in that picture | `Builder` with `surface` |
| Smoke, steam, dust, still water in it | `smokeColumn`, `Water3D` |
| Captions for a film, without a box | `Captions` with `bare` and `strong` |
| A headline or sentence | `Text` |
| Words as the picture | `BigWords` |
| A number that counts | `Counter` |
| Compare amounts | `BarChart` |
| Change over time | `LineChart` |
| Parts of a whole | `ShareBar` |
| "Three in ten people" | `Pictogram` |
| Name a part of a picture | `Callout`, with `screenPointAt` for a 3D object |
| Introduce a person, place or date | `LowerThird` |
| Steps in order | `Steps` |
| A silent joke or thought | `SpeechBubble` |
| Guide the eye | `Spotlight`, `Ripple`, `Burst`, or a `Camera` move |
| Light, smoke, sparks, confetti | `Glow`, `Particles` |
| An anime face with moods and hair in the wind | `AnimePortrait`. See [anime-art.md](anime-art.md) |
| Ink line, hard shadow and edge of light on your own drawing | `Cel` |
| A whole anime person in a pose, with a weapon | `AnimeFigure` |
| A painted sky with moon, clouds and mountains | `AnimeSky` |
| A blow, a cut, sudden speed | `ImpactFrame`, `Slash`, `SpeedLines` |
| A finished painting that should live | `Plate` |
| Speed | `MotionBlur`, `Echo`. They draw their content several times, so use them for a moment only |
| Surface and mood | `Backdrop`, `Vignette`, `Grain`. Most styles bring their own already |
| Your own drawing in the style's material | `Piece` |

## Drawing something the engine does not have

Most objects (a kettle, a rocket, a phone) are not in the engine. Draw them as SVG in the project:

1. Draw around 0, 0 at a fixed size, as a small component in the project folder. Place it with
   `<g transform="translate(x y) scale(s)">`.
2. Build it from a few large, clear shapes. A recognisable outline matters more than detail.
3. Use the style: fills from `palette`, outlines with `shape.outline` and `palette.line ?? palette.ink`, round joins.
4. Wrap it in `Animate` or `Piece`, so that it gets the style's paper, plastic or thickness.
5. Look at it in a `still` alone, at full size, before you build the scene around it.

## A place the engine does not have

A kitchen, a lab, a street market: for one scene, draw it as SVG directly in the `Stage`: wall, floor line, two or three large
things that say where we are. For a place with depth, light and weather, write a `PlaceDrawing` and give it to `Environment`. You can
reuse parts of a built-in place:

```tsx
import { Environment, places, Stage, type PlaceDrawing } from "@motionstudio/engine";

const desert: PlaceDrawing = (setting) => {
  const { width, height, ground, unit, tone } = setting;
  return [
    ...places.mountains(setting).filter(({ depth }) => depth < 0.2), // the sky and the far peaks
    { depth: 1, art: <path d={`M ${-width} ${ground - 20 * unit} Q ${width / 2} ${ground - 90 * unit} ${width * 2} ${ground} V ${height * 1.6} H ${-width} Z`} fill={tone("#E8B86D")} /> },
  ];
};

export const Desert = () => <Stage><Environment place={desert} time="sunset" /></Stage>;
```

`tone` gives a colour as it looks at that time of day. Draw wider and lower than the frame, so the camera can move.

## Files

Real photos, logos and screenshots go into `public/`. Use only what the user may use. Do not invent a company's logo.
