# Camera, depth and 3D

## A move needs a reason

| Reason | Move |
|---|---|
| Show who or where | Start wide, hold |
| "Look at this" | Slow push in, `zoom` 1.1 to 1.4, starting on the word |
| A reaction | Cut or quick move to the face, `zoom` 1.6 to 2.2, ease `snap` for comedy |
| Show the next thing | Travel sideways while the first thing leaves the frame |
| Reveal the size of it | Pull back |
| An impact | `shake` at the moment of impact, once |
| Unease | `handheld` 6 to 12 |

```tsx
import { Camera, Environment, Stage, useCue, useFormat } from "@motionstudio/engine";

export const Push = () => {
  const { width, height } = useFormat();
  const tower = useCue("tower");
  return (
    <Camera shots={[{ at: 0 }, { at: tower, zoom: 1 }, { at: tower + 1.6, x: width * 0.7, y: height * 0.45, zoom: 1.4 }]}>
      <Stage><Environment place="city" time="sunset" /></Stage>
    </Camera>
  );
};
```

`at` is when the camera **arrives**. To hold first, repeat the shot at the moment the move should start, as above. Without that second
entry, it drifts from the first second. `x` and `y` are the point in the middle of the frame.

- Keep text and captions outside `Camera`, unless they belong to the place.
- Near the edge of the stage the camera can look past it. Check a still at the end of the move.
- Cut between scenes, not inside one. A scene change is a new shot.
- `Environment` has parallax built in. For your own layers use `Layer`: `depth` 0.3 is far, 1 stands with the characters, 1.4 is close.

## 3D

`Scene3D` fills the frame and is transparent, so it goes between 2D stages. One unit is about a metre.

```tsx
import { Callout, Move3D, Scene3D, screenPointAt, Solid, Stage, useClock, useFormat, type Shot3D } from "@motionstudio/engine";

const shots: Shot3D[] = [{ at: 0, position: [0, 2, 12] }, { at: 3, position: [3, 2, 8] }];

export const Planet = () => {
  const format = useFormat();
  const { time } = useClock();
  const top = screenPointAt(time, shots, [0, 1.5, 0], format);
  return (
    <>
      <Stage />
      <Scene3D shots={shots} lighting="soft">
        <Move3D rotation={[0, time * 20, 0]}><Solid shape="ball" size={3} color="#2F8FD8" /></Move3D>
      </Scene3D>
      <Stage background="transparent"><Callout x={top.x} y={top.y} at={1}>North pole</Callout></Stage>
    </>
  );
};
```

- A tall frame sees less to the sides. Stack things above each other there, and move the camera back.
- Check that what you say is what you show: the direction of a tilt, of light, of a rotation.
- The engine has basic solids, flat shapes with thickness and letters. `Model3D` shows any other shape, from a file or built in Blender: [blender.md](blender.md).
- At most two `Scene3D` at once. More slows the machine and may fail.
