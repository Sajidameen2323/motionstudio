# Styles

`show styles presets` lists them. `motionstudio.mjs gallery styles` draws the same scene in all of them in one picture.

| Style | Choose it for | Works best with |
|---|---|---|
| `minimal-vector` | Calm explainers, products | Lots of space, one accent |
| `cartoon` | Comedy, characters | Thick outlines, strong poses, places |
| `motion-graphics` | Launches, adverts, openers | `BigWords`, simple shapes on the beat |
| `3d-motion` | Products, science, playful titles | `Scene3D`, `Solid`, `Callout` |
| `whiteboard` | Lessons, instructions | `Sketch`, `Draw`, `Steps` |
| `paper-cutout` | Stories, children, crafts | Places, characters, few large shapes |
| `isometric` | Systems, cities, technology | `IsoScene` with links |
| `cinematic` | History, trailers, serious stories | Places, slow camera, `LowerThird`, little text |
| `infographic` | Data, reports, news | Charts with one highlight, `Counter` |
| `kinetic` | Quotes, songs, strong opinions | `BigWords`, `Text` on every word |
| `anime` | Game lore, legends, fights | `AnimePortrait`, `Cel`, `AnimeSky`, hard cuts. See [anime-art.md](anime-art.md) |

The style shapes everything by itself: characters, charts and places get its line, material, texture and colours. Do not add paper texture or
grain on top.

## Serious films with people

No style draws grown, real people. For history, war, illness or a portrait, combine `cinematic` with `Film3D` and `Figure`:
[figures-and-film.md](figures-and-film.md). It takes longer to build and to render, and needs a look test first. For a short calm film, places without
people, objects, maps and hands of the clock in `cinematic` are often enough, and stronger than a weak figure. Never use the cartoon cast for a tragedy.

## Stay consistent, or mix on purpose

- Use one style for the whole video, unless the change means something: a memory, a dream, "in theory" against "in real life".
  A scene can have its own: `{ id, seconds, component, style: "whiteboard" }`.
- Mixing inside a scene works in layers: `Scene3D` behind, 2D labels and a character in front, all in one palette.
- Brand colours or another mood: `extendStyle("minimal-vector", { id: "acme", palette: { accent: "#0B5FFF" } })`, in a file of the project.
  Check with a still that text is still easy to read.
- One accent colour carries the meaning. If everything is accented, nothing is.

Material costs render time: `paper-cutout`, `3d-motion` and `whiteboard` take several times as long as `minimal-vector`.
