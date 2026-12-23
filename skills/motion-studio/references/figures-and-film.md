# Serious 3D: figures, crowds and film light

For history, tragedy, portraits of real lives, anything where a cartoon would be wrong. `Film3D` gives light, haze, a lens and a colour grade,
`Figure` a sculpted person, `Crowd` many. [examples/two-bombs/](../examples/two-bombs/) is the code of a whole film made this way, without its sounds: read a scene there before you write your first.

## A scene

```tsx
import { Builder, Captions, Figure, Film3D, filmLights, surface, useClock, walkAt } from "@motionstudio/engine";
import { useMemo } from "react";

export const Road = () => {
  const { time } = useClock();
  // Shapes are made once. Everything that does not move goes into one mesh.
  const road = useMemo(() => new Builder().box([0, -0.05, -6], [5, 0.1, 30], "#8E8168").box([-3, 1, -6], [0.2, 2, 30], "#A79B82").build(), []);
  return (
    <>
      <Film3D time={time} light={filmLights.morning} lens={{ eye: [0.4, 1.4, 4 - 0.6 * time], look: [0, 1.2, -6], fov: 40, focus: 5, blur: 0.2 }}>
        <mesh geometry={road} material={surface("road", { painted: true })} castShadow receiveShadow />
        <Figure {...walkAt(time, { from: [0, 0, -1], turn: Math.PI, step: 0.62, speed: 1.2 })} dress={{ bag: true, cap: true }} />
      </Film3D>
      <Captions bare strong={["home"]} />
    </>
  );
};
```

One unit is a metre, +y is up, and a figure with `turn` 0 looks towards +z, which is the viewer. `Captions` here replaces `captions: true` in `video.ts`: use one of them.

## What a figure can carry, and what not

| It holds | It does not hold |
|---|---|
| Back, side and silhouette, walking, sitting, kneeling, bent over work | A face higher than a third of the frame. It has no expressions, and the mouth does not speak |
| Hands that rest, carry, hold on, seen from two metres | Close-ups of hands, handshakes, writing, fingers round small things |
| Feeling through a bowed head, a stop, a hand on a wall, a slower step | Crying, shouting, dialogue |
| People at a distance, out of focus or in haze | Rows of the same figure near the camera |

So stage it like a film with a masked actor: the camera follows from behind, waits at the side, or sees the person small in a large place. Show the thing
the hand is about (the bag, the paper, the door), not the hand. If the story needs a speaking face, this is the wrong look: choose `Character`, or tell the user.

## Movement

- **Everybody who moves needs `rest`:** a pose near to what they do, always the same object. The body is sculpted once in it. Without `rest` it is sculpted for every
  frame, and the cloth boils. `standing` is right for walking and standing. For sitting or kneeling use that pose itself.
- **Walk with `walkAt`,** or `strideAt` with your own path. Place and pose must have the same speed, or the feet slide. Calm: step 0.62, speed 1.2. Old or tired:
  0.42, 0.7, `lean: 0.2`, `arms: 0.5`. In a hurry: 0.75, 1.7. Give each person a different step and `start`.
- **Uneven ground:** `ground` gives the height under each foot. On a slope lower the figure as well.
- **Whole movements** (`fall`, `sitUp`, `getUp`) are in `figureMoves`. Write your own with `posesAt`: five to eight poses, each with the weight over the feet, hands
  that arrive before the body leans on them, and the head last. Every pose of one row names the same parts.
- **Nobody stands still.** Add `breathAt(time, seed)` in hundredths to chest and head, with another seed for each person.
- **Something carries, holds, presses:** give the hand its place with `leftHand` and `rightHand`, and draw the object from the same numbers. Then they cannot drift apart.
- Look at stills 0.1 seconds apart through every step, turn and contact, and check: feet, elbows and cloth, hands and what they touch, one body through another.

## Light

Start from one of `filmLights` and change single values. `gallery film-lights` shows them.

- `sun` is the direction the light comes from. Behind the subject and to the side gives shape, shadow and edges. From behind the camera everything is flat.
- `thick` and `thin` are the haze, `beams` the light in it. Indoors set `air` to the depth of the room, or it fills with fog.
- `area` is half the width of the ground that gets shadows, round `middle`. Move `middle` with a long walk. Small is sharp.
- `focus` is a distance in metres from the eye. Keep it on the person who matters.
- The light stays the same through one place. Another light means another time or another world.
- `flash`, `dust` and `rush` are for one moment. White or dust may hide everything for up to 0.4 seconds, or longer over a cut that is meant.

## Shapes, shaders and time

- `Builder` collects boxes, beams, tubes and tiles into one mesh. Make it in `useMemo`. Vary place, size and shade with `createRandom` or `vectors.noise`: equal rows look like a model.
- Pieces that only just touch or lie in the same plane flicker. Let them overlap by a centimetre, or keep them apart.
- `surface("#A79B82")` is the material for everything, so that people and houses belong to one world. Things that move need `hold: "self"`.
- Your own shader takes every value that changes as a uniform worked out from the time, set while drawing. `still`, `preview` and `render` stop with the message of the
  compiler if it is broken. No `useFrame`, no `Clock`.
- Far figures are cheaper with `cell={0.02}`. Crowds: four to six kinds, up to a few hundred people.
- Count on one to several seconds for each frame. A smaller preview is hardly faster, because the shapes cost the time, not the pixels: preview single scenes.
  Render long films in the background, alone, and change nothing until it is done, or the finished pieces are made again.
