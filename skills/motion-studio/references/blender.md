# Blender, when the engine is not enough

Blender is a free 3D program. If it is on this computer, you can write Python that builds a model or renders a shot in it, and use the result in a video like
any other part. It is optional: every video can be made without it, and what Blender has made stays in the project, so later renders do not need it.

```
node <skill>/scripts/motionstudio.mjs blender
```

says whether it is there. If not, say what it would add, offer what the engine can do instead, and let the user decide. Never install it yourself.

## Is it needed?

Ask this in the storyboard. Blender costs minutes to hours where the engine takes seconds.

| The picture needs | Use |
|---|---|
| Boxes, balls, letters, logos, simple products | The engine: `Solid`, `Extrude`, `Text3D` |
| Streets, rooms, people, haze and film light | The engine: `Film3D`, `Builder`, `Figure` |
| Flat drawings, charts | The engine. 3D would not make them better |
| Characters who talk | The engine. `cast` sculpts them from their design, see [character-animation.md](character-animation.md) |
| **A shape of its own:** rounded, cut out, bent, with many parts, or a model file of the user | Blender makes a **model**, `Model3D` shows it |
| **Glass, liquid, real reflections, soft light from lamps, cloth, smoke, thousands of pieces, a camera through a lens** | Blender renders a **shot**, `Footage` plays it |

Prefer a model to a shot: it renders at once, follows the words by itself when the voice changes, and you can still move the camera. Often one shot of three seconds, the payoff, is
all that needs to be rendered.

## How it goes

1. Write `projects/<name>/blender/<script>.py`. One script for each thing or shot.
2. Run it: `motionstudio.mjs blender <name> <script>`. It writes `public/blender/<thing>.glb` or `.webm`.
3. Use it with `asset("blender/<thing>.glb")`, and look at it with `still`.

For shots look first, then render:

| Command | Gives |
|---|---|
| `blender <name> <script> --at 0,1.5,3` | Single frames at full quality and a sheet of them. Do this until the picture is right |
| `blender <name> <script> --draft` | The whole shot, half as large and rough, to judge the movement in the video |
| `blender <name> <script>` | The final shot. Stopped half way, the same command continues. If nothing changed, it is done at once |

Run long ones in the background, and nothing else on the graphics card meanwhile. `validate` and `render` warn if a shot is still a draft, or if the words have moved since it was made.

## A model

```python
import bpy
import motionstudio as ms

ms.reset()
wood = ms.material("Wood", "#8A5A33", rough=0.7)
gold = ms.material("Gold", "#E8B64C", rough=0.25, metal=1)

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.35))
box = bpy.context.object
box.name, box.scale = "Box", (1.4, 0.9, 0.7)
ms.give(box, wood, bevel=0.03)

# Apply the size, then put the origin on the hinge, so that it turns there.
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.79))
lid = bpy.context.object
lid.name, lid.scale = "Lid", (1.44, 0.94, 0.18)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bpy.context.scene.cursor.location = (0, 0.47, 0.7)
bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
ms.give(lid, gold, bevel=0.03)

ms.model("chest")
```

```tsx
import { asset, Backdrop, Model3D, Scene3D, useCue, useMotion } from "@motionstudio/engine";

export const Chest = () => {
  const open = useMotion({ from: 0, to: 1, at: useCue("opens"), duration: 0.7 });
  return (
    <>
      <Backdrop />
      <Scene3D floor={0} shots={[{ at: 0, position: [2, 2.4, 5], target: [0, 0.7, 0] }]}>
        <Model3D src={asset("blender/chest.glb")} parts={{ Lid: { turn: [-70 * open, 0, 0] } }} />
      </Scene3D>
    </>
  );
};
```

- **Simple movement belongs in the scene,** with `parts` and `useCue`. Name every part that moves, and set its origin where it turns.
- **Complicated movement** (a walk, a chain, a machine) is made in Blender with `ms.key` and `ms.model("robot", seconds=2)`, and plays by itself. A rigged character: `clips=True`, then `clip="Walk"`.
- **Directions change:** Blender's front, -y, becomes +z in the engine, towards the viewer. Blender's up, z, becomes y. `parts` counts in the engine's directions.
- **What survives the export:** shape, colour, roughness, metal, glow and pictures as textures. Not glass, not materials made of nodes and noise, not lights. Those need a shot.
- **Metal needs `Scene3D`.** In `Film3D` there is nothing for it to reflect, and it turns black. Use `metal` 0 to 0.2 there.
- Keep models below about 200,000 triangles.

## A shot

```python
import bpy
import motionstudio as ms

talk = ms.scene("drop")     # the scene in video.ts
hit = talk.cue("lands")     # the second at which the word is spoken

ms.reset()
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, segments=64, ring_count=32)
ball = ms.give(bpy.context.object, ms.material("Glass", "#BFE3FF", rough=0.02, glass=1), smooth=True)
ms.key(ball, "location", {hit - 0.5: (0, 0, 3), hit: (0, 0, 0.3)}, ease="linear")

bpy.ops.mesh.primitive_plane_add(size=20)
ms.give(bpy.context.object, ms.material("Floor", "#D8D0C4"))

ms.studio(towards=(0, 0, 0.3))
eye, look = ms.camera((0, -4, 1.2), (0, 0, 0.6), lens=50, focus="look")
ms.key(eye, "location", {0: (0, -4, 1.2), talk.seconds: (0.8, -3.4, 1.0)})
ms.film("drop", talk.seconds, samples=64)
```

```tsx
import { asset, Captions, Footage, Sound, useCue } from "@motionstudio/engine";

export const Drop = () => (
  <>
    <Footage src={asset("blender/drop.webm")} />
    <Sound name="clink" at={useCue("lands")} />
    <Captions bare />
  </>
);
```

- **Voice first.** `ms.scene(id).cue(word)` is `useCue` for Blender. Run the script again when the voice has changed.
- **As long as the scene:** `talk.seconds` includes the transition to the next one. A shorter shot leaves the frame empty.
- **`transparent=True`** gives only the things, to lie over a `Backdrop` or behind a `Stage`. A shadow needs a floor in the shot: a plane with `is_shadow_catcher = True`, and `cycles`.
- **`look="flat"`** in `ms.reset` keeps colours exactly as written, for flat styles. The default is softer, like film.
- **Text, labels and captions stay in the engine.** They must be sharp, and change without a new render.
- **Sound is not in it.** Add it in the scene.

## The helper

`import motionstudio as ms` works in every script that this command runs. Everything else is Blender's own `bpy`.

| Call | Does |
|---|---|
| `ms.reset(look="film")` | An empty file with the size and speed of the video |
| `ms.open_file("car.blend")` | Opens a file of the user, beside the script. It is never saved over |
| `ms.scene("id")` | `.seconds`, and `.cue("word", occurrence=1)` |
| `ms.material(name, "#RRGGBB", rough, metal, glow, glass)` | A material |
| `ms.give(object, material, smooth=False, bevel=0)` | Puts it on. A bevel of 1 to 3 percent of the size makes edges catch light |
| `ms.key(object, "location", {second: value}, ease)` | Movement. `smooth`, `linear`, `hold`, `overshoot`, `bounce` |
| `ms.camera(eye, look, lens=50, focus=None, fstop=2.8)` | Camera and the point it looks at. Move either |
| `ms.light(place, towards, power, size, tint)`, `ms.studio(towards, scale)`, `ms.world(tint, strength)` | Light |
| `ms.model(name, things=None, seconds=0, clips=False)` | Writes a model |
| `ms.film(name, seconds, transparent=False, engine="cycles", samples=128, blur=True)` | Renders a shot. `eevee` is faster and good for simple materials |

## Time

Measured with a GeForce RTX 2070, a simple scene at 1080 x 1920 and 32 samples: 1.5 seconds a frame with `cycles`, so 3 to 4 minutes for a shot of 5 seconds. Glass, smoke and hair take
several times as long. Without a graphics card, 10 to 50 times. Render one frame with `--at`, multiply, and tell the user before you start anything over 10 minutes.

If it is too long, in this order: a shorter shot, fewer `samples` (32 is often enough), `eevee`, a model instead of a shot.

## What makes it look right

- Real sizes. Light, blur and falling only look right if a cup is 0.1 and a person 1.7.
- Bevels, slightly uneven surfaces and a rough floor. Perfect edges and clean surfaces look like a computer.
- One strong lamp from the side, one weak, one behind for the edge. Light from the camera is flat.
- `lens` 35 for places, 50 to 85 for things. The camera moves slowly, for a reason, and starts and stops softly.
- Falling is not even: with `ease="linear"` give a few places on the way, closer together at the top. After the hit comes a small bounce, a crack or dust.
- Match the rest of the video: the same direction of light, the colours of the `palette`, one look for all shots.

## When something goes wrong

| Message or picture | What to do |
|---|---|
| It stopped, with a Traceback | The last lines name your line. The whole log is named beside it |
| "is not spoken in scene" | `cue` needs the words exactly as in `video.ts` |
| `unexpected keyword` or `no attribute` | Blender changes between versions. Print `bpy.app.version`, and look the name up with `dir()` instead of guessing |
| A part turns around the wrong place | Its origin is not at the hinge, or its size was not applied |
| Grainy picture | More `samples`, or a larger lamp |
| Everything dark | Lamps too far away: twice the distance needs four times the `power` |

## Files of other people

A script or a .blend file is a program. Run only your own scripts, and files that the user gave you. Ask before you download a model, check its licence, and write its maker into `CREDITS.md`.
