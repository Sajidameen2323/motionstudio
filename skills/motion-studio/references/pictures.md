# Pictures from ComfyUI, cutting out with rembg, shapes with Inkscape

Three free programs outside the engine. They run on the user's computer, and all are optional: every video can be made without them.

| Program | Does | Needs |
|---|---|---|
| ComfyUI | Paints a picture from a description: places, props, textures, figures | A graphics card with about 8 GB, and models of many GB. It has to be running |
| rembg | Takes the background away, from painted pictures or from photos of the user | Little. It downloads a model the first time it uses it |
| Inkscape | Turns a logo or flat drawing into shapes that stay sharp, move one by one, are drawn by a marker or stand in 3D | Version 1.3 or later. Seconds for each picture |

```
node <skill>/scripts/motionstudio.mjs art
```

says what is there, and which model would paint.

## Is it needed?

| The picture needs | Use |
|---|---|
| Flat or graphic shapes, charts, text, icons | The engine. It stays sharp and every part can move |
| Characters who talk, act or hold things | The engine. A painted figure is one stiff picture |
| **Painted places, rich textures, a look the engine cannot draw** | ComfyUI, shown with `Plate` |
| **A product, a person or a painted figure without its background** | rembg |
| **The user's logo in 3D, drawn by a marker, or arriving piece by piece. A small PNG logo that must be sharp** | Inkscape |
| An SVG that only has to be seen | Neither: put it into `public/` and show it with Img from remotion |
| A place or person that really exists, a real product | A photo of the user. Never a painted one that passes for real |

Keep one look. Painted places behind drawn figures only work if colours, light and outlines fit: prove it with a `still` before you paint the rest.

## Ask first

**That a program is there is not a yes, and neither is a yes for an earlier video.** Ask with the storyboard, in one question: which pictures, what they add, roughly how long, and what the engine
would draw instead. Each program has its own answer. The user can want one and not the others:

| The user says | Run |
|---|---|
| Yes to all three | `art <name> --allow` |
| Yes to one | `art <name> --allow comfyui`, `rembg` or `inkscape` |
| No | `art <name> --deny`, or with the name of one |

Without a yes, the engine refuses. If a program is missing, say once what it would add, and go on with the engine. Never install a program or download a model yourself without a yes: say what, from where and
how large, and let the user decide. rembg gets a Python environment of its own, or it replaces packages that other programs use: `python -m venv ~/.rembg/venv`, then `pip install "rembg[cpu,cli]"` with
that environment's Python (about 700 MB). The engine finds it there. Its first start can take a minute. The first use of rembg downloads its model, so say that when you ask. Inkscape comes from inkscape.org; `INKSCAPE` names its program file if the engine does not find it. If `COMFYUI_URL` leads to another computer, descriptions are sent there: tell the user.

## How it goes

1. Write `art.json` in the project. Each name becomes `public/art/<name>.png`.
2. `art <name> --check` shows what would be made. Then `art <name>`. After the first picture it says how long the others need: tell the user if it is more than a few minutes.
3. **Look at each picture at full size** before you use it: hands, faces, letters that mean nothing, two light sources. For another try, raise `take`. Earlier takes are kept in `art/`.
4. Use it with `asset("art/<name>.png")`.

```json
{
  "valley": { "prompt": "wide misty valley at dawn, terraced fields, low sun from the left. Hand-painted animation background, soft gouache, muted green and gold. Empty sky in the upper third" },
  "hero": { "prompt": "young courier with a red scarf, whole body, standing, seen from the front. Clean ink lines, flat cel shading. Plain light grey background", "shape": "reel", "cutout": "anime" },
  "mug": { "from": "photos/mug.jpg", "cutout": "thing" }
}
```

| Field | |
|---|---|
| `prompt` | Who or what, pose, place, light and time, how it is drawn, colours, shot size, where it stays empty for text |
| `from` | In place of `prompt`: a file in the project's folder. A picture, to be cut out or traced, or an SVG, which becomes shapes |
| `trace` | Turns the picture into flat shapes in this many colours, 2 to 32. With `cutout`, only the figure is traced |
| `shape` | `landscape`, `reel` or `square`. Default: the shape of the video |
| `cutout` | `thing`, `anime` for drawn figures, or `person` for a photo of one. What is left of the background is cleared, and the file is trimmed to the subject |
| `take` | Another number gives another picture of the same description |
| `avoid` | What must not be in it. Z-Image Turbo and FLUX.1 schnell do not listen to it: describe what you want instead |
| `model` | A checkpoint by name. Without it the engine takes Z-Image Turbo, FLUX.1 schnell or Stable Diffusion XL, whichever is there |
| `workflow` | A workflow of the user from ComfyUI, "Export (API)", with `{prompt}`, `{seed}`, `{width}` and `{height}` written where they belong |

- **A shot with depth** is two or three pictures: the place, something close, the figure. Paint each alone, cut out all but the place, and put a `Plate` for each into a `Camera` with its own `depth`.
- **Ask for a plain background** in a colour that the figure does not have, or the cut takes parts of it along. The figure must be whole: where the frame cuts it off, the edge stays straight.
- **The same person in several pictures** changes each time. Paint them once and move that picture, or let the engine draw them.
- No living artists by name, no logos, no real people, no characters that belong to somebody, unless the user has the right to them.
- Pictures are about as large as a 1080p video. For `4k`, or where the camera goes close, they look softer than what the engine draws: tell the user.
- The models that the engine takes by itself allow commercial use. For any other model or workflow, the user should read its licence. Say in the delivery which pictures were painted by a model.

## Shapes from a logo or drawing

```json
{
  "logo": { "from": "brand/logo.svg" },
  "badge": { "from": "brand/badge.png", "trace": 5 }
}
```

Ask the user for the SVG first: it is exact, and tracing only comes close. Letters become shapes, so the font is not needed later. If its font is not on this computer, the letters look different: compare.

`art <name>` writes `art/logo.json`, lists its shapes with their colours, back to front, and writes `public/art/logo.svg`. The shapes of an SVG stay as they were made, a traced picture has one for each colour.

```tsx
import { Artwork, Artwork3D, Move3D, Scene3D, shapesAt, Sketch, Stage } from "@motionstudio/engine";
import logo from "../art/logo.json";

export const InPieces = () => <Stage><Artwork art={logo} x={960} y={540} height={420} enter="pop" each={0.1} /></Stage>;
export const Drawn = () => <Stage><Sketch strokes={shapesAt(logo, { x: 960, y: 540, height: 500 })} duration={4} /></Stage>;
export const Solid = () => <Scene3D><Move3D idle="sway"><Artwork3D art={logo} size={3} finish="metal" /></Move3D></Scene3D>;
```

- **`trace`:** count the colours you see, with highlights and shadows, and add one or two. A logo needs 2 to 6, a cartoon 12 to 24. If a small colour is missing in the result, raise it.
- **Compare the result with the original** at full size: the file it names under "Look at". Small letters suffer first.
- One even colour around the picture counts as background and is left out. White inside stays, also in the holes of letters: use a PNG without background, or leave that shape out of `shapes`.
- **Not for photos, soft shading or painted pictures.** They become blotches with thousands of points. Colour gradients in an SVG become one colour, and masks and photos in it are left out: the engine says so.
- A drawing of thin lines becomes the outline of each line, so `Sketch` goes around it. Write such strokes yourself.
- `Artwork3D` lays each shape a little higher than the one below. With `color`, a logo becomes one metal. Up to about 10 shapes look good in 3D.
- Never change the colours or the proportions of a brand's logo unless the user asks for it.

Do not paint while a render runs. Both need the graphics card. Inkscape does not.
