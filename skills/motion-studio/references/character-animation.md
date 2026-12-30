# Characters

`inspect-engine.mjs show characters` describes the built-in characters, and the overview lists those of the user in `cast/`. To see the built-in ones, run `motionstudio.mjs gallery characters` and open the picture. Use the user's characters
when the video is about them, and keep their design, voice and manner. Run `show Character Beat` before you write acting.

```tsx
import { Character, groundOf, Stage, useCue, useFormat } from "@motionstudio/engine";
import { marcus } from "../../../cast/marcus";

export const Reveal = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const star = useCue("star");
  return (
    <Stage>
      <Character
        design={marcus} x={width * 0.35} y={groundOf({ width, height }) + 12 * size} scale={0.7 * size} speaker="marcus"
        acting={[
          { at: 0, expression: "neutral", gesture: "relaxed", look: "ahead" },
          { at: star - 0.3, look: "up-right" },
          { at: star, expression: "inspired", gesture: "point-up" },
          { at: star + 2, expression: "smug", gesture: "hips", look: "ahead" },
        ]}
      />
    </Stage>
  );
};
```

In `video.ts`, give them their own voice: `voices: { marcus: marcus.voice ?? {} }`. Do this wherever they appear, also as narrator.

## Acting

- Think first, then act: the eyes move, about 0.3 seconds later the face, then the hands.
- One clear pose per sentence. Between poses do nothing: blinking and breathing go on by themselves.
- What they leave unsaid is the better joke. Let the voice stay calm while the face reacts, or the other way round.
- A listener acts too. Let them look at the speaker and react **after** the important word, not during it.
- Actions such as `nod`, `take` and `wave` play once on top of a pose. Use one or two in a scene.
- Let them look at what matters. The audience looks where the character looks.

## Staging

- Feet at `groundOf({ width, height })`. `scale` 1 is about 740 pixels for Juno. Tall designs are taller, so check the head room.
- Ask for exact places instead of guessing: `landmarksOf("bea", { y, scale })` gives the height of her eyes, mouth, chin, shoulders and hips, and
  how wide she is. The head of a classic character is about half of the height, that of a natural one about a fifth.
- With captions on, use a `scale` up to about 0.9 in landscape and 0.8 in vertical, so the caption does not cover hands and props.
- Two people: about 30% and 70% of the width, looking at each other. In vertical, move them closer and avoid `open-arms`, which is
  wider than the frame.
- For a close-up use `Camera` with `zoom` 1.6 to 2.2 on the face, not a larger `scale`.
- Behind a table or counter: draw the furniture **after** the character, with its top between the shoulders and the hips from `landmarksOf`. The
  feet may go below the frame. Use `shadow={false}`, and gestures with the hands above the table: `explain`, `shrug`, `think`, `point-up`,
  `thumbs-up`.
- Speech bubbles and steam start at `mouth`. Beside a wide character, place things outside `width`, plus `reach` if the arms are stretched out.
- Turn them: `facing: "right"` is three-quarters, `"side-right"` almost a profile. Two people who talk face each other, and turn to the
  viewer only for a look. The natural build can also stand with its `"back"`, `"back-left"` or `"back-right"` to us: for somebody who faces a king or a crowd,
  or leaves. Not while a line matters, because nobody sees the face.
- Sitting (natural build): `sit: true` in a beat, and `sit: false` to stand up. `seatHeight(design) * scale` above the feet is the top of the seat. Draw the chair before the
  character, and what stands in front of the legs after.

## Room for bodies and arms

Two bodies cannot be in the same place, and no gesture goes through a neighbour. In a vertical picture this is the first thing that goes wrong.

- **In front of somebody is natural, and welcome:** it gives a picture depth. One person, animal or thing may hide another partly or fully. Whoever is in front stands lower in the picture, with the feet at least 40 times `scale` below, is a little
  larger, and is drawn later. Who speaks, and what the moment is about, stays visible
- **Distance** between the middles of two people of the natural build who stand side by side, on the same ground: at least 250 times `scale`, and 330 if one gestures towards the other. So three fit a vertical picture at scale 0.9. For more, use a wider picture, a second row
  further back, or fewer people
- **Wide gestures** need 300 times `scale`: `open-arms`, `cheer`, `shrug`, `startle` on both sides, `present` and `point-right` on the right, `point-left` on the left. With somebody that near use `hips`, `to-self`, `point-up` or `relaxed`
- **Turned to a side, both hands move to that side.** Play wide gestures with `facing: "front"` and let `look` go to the other person
- **Touch only if the story is about it,** with `reach` to a place on the other body, and look at it large. Otherwise somebody stands beside, and does not hold
- **One gesture for one thought.** Hold it until the thought ends. Who listens moves little
- `preview` reports what runs into what, with its time. These are hints and stop nothing: fix what looks wrong, and keep what the story wants, such as an embrace. It does not see animals and things, or somebody drawn in the wrong order: look at those yourself

## Using things: rules for every action

Whenever somebody drinks, pours, types, opens, carries or touches something, use `doing`. `show doings` lists the actions and `show things` the things.

```tsx
import { Character, Stage, things } from "@motionstudio/engine";
import { marcus } from "../../../cast/marcus";

export const Sip = () => (
  <Stage>
    <Character
      design={marcus} x={600} y={980} speaker="marcus" holding={{ right: things.mug({ fill: 0.8 }) }}
      acting={[
        { at: 0, facing: "right", doing: { do: "hold" } },
        { at: 1.2, doing: { do: "drink", seconds: 1.2 } },
        { at: 3.6, expression: "delighted", look: "ahead" },
      ]}
    />
  </Stage>
);
```

`doing` closes the hand, brings the right part to the right place on any body, tips it, and moves head, eyes and face with it. For the
rest, and for actions that it does not have, answer these six questions before you draw:

1. **Grip.** How does a hand really hold it? `grip` a handle or pole, `hold` a cup or box, `carry` something that hangs, `pinch` something small such as a nut, a coin or a cord. A hand that only lies on something is `relaxed`. A hand that has let go, or whose thing is eaten or thrown, is `relaxed` too: no fist round nothing.
   Look at every hand at full size: it goes on from the forearm, the fingers touch the thing, and nothing floats beside them. Never an open hand or a fist
   with a prop on top.
2. **Contact.** Which point of the thing meets which point of the body or the stage? Rim and lips, spout and cup, tip and paper, finger and key. They meet
   exactly, and stay together while the body moves.
3. **Order.** Look, reach, touch, and only then tip or push. Undo it in reverse. The cup is level until it is at the lips, and level again before it leaves.
4. **Weight.** A full kettle is slow and pulls the body over. Something heavy needs two hands and a body that leans back.
5. **Eyes and face.** Eyes are on the work at the contact. The mouth opens for food, the lids drop for a sip.
6. **Result.** Something changes: the cup fills, the key goes down, a `pour`, `sip`, `clink` or `step` sounds at that second.

- `at` is in pixels of the stage. It must be within reach: if not, the render stops and says how far to move. `walkTo` first.
- Handing over or pouring for another person: let one `give` to a point, and the other `take` or `pour` at the same point.
- `drink` and `pour` need about 0.8 seconds to get there, longer for a calm `manner`. Start them that much before the word or sound.
- A thing of your own: `{ hand: "grip", points: { tip: { x: 0, y: 90 } }, draw: ({ tilt }) => <g transform={`rotate(${tilt})`}>…</g> }`. The palm is at 0 and the working
  end points right. `show Thing` explains the points.
- A hand without a thing: `reach: { right: { to: "chin" } }` or a point of the stage, with a shape in `hands`.
- Another action that several videos will need: add it to `doings` in the engine. Its contact is then tested on every character.

## New characters

**Choose the build first.** Start new people from `arun` or `mira`, who have the natural build: drawn like an illustrated character sheet, with
real proportions, a true profile, soft light and folded cloth. Juno, Otto and Bea are the classic build: round, with soft bent arms, mitten hands and a large head. Take that only when the user wants it, or for a sculpted 3D body.
Do not mix the two in one scene, and do not change the build of a character that finished videos use. `build: "natural"` on a classic design gives a redrawn relative.

What the natural build has besides:

- Face: `ears`, `iris`, `lashes` (with coloured lips), `wrinkles`, `mark` (bindi, namam, ash), `earrings: "bells"`
- Hair: `"topknot"` (shaved, with a tuft tied at the back), `"braid"`, `"long"`, and `outfit.flowers` in a braid or bun
- On the body: `pattern` `"shawl"` (over a bare chest), `"kurta"`, `"coat"`, `"sari"` (with `bottom: "gown"`). `drape` `"across"` or `"stole"`, `sash` `"cloth"` or `"belt"`, `brocade`, `straps` (crossed over the chest), `bag` (at the side)
- Below: `bottom` `"dhoti"` or `"gown"`, `shoes` `"juttis"` or `"barefoot"`
- On the head and as jewellery: `hat` `"turban"` (with `plume`) or `"crown"`, `chain: true` or `"beads"`, `bangles`
- Colours of their own: `sash`, `drape`, `border`. `proportions.waist` below 1 makes a slim waist

Working from a picture of a person: match skin, hair, clothes and proportions, render front, three-quarter and side next to the picture, and correct what differs.
The build draws people only: animals and other creatures need a drawing of their own. Give them beats like people (`at`, a mood, an action, `walkTo`), and keep them in a pack if they return.

`extendCharacter("arun", { id, … })` changes colours, proportions, hair, face and outfit. `show CharacterDesign` lists what there is.
For a series of people, vary silhouette first (height, width, hair), then colour. Give each one a `manner` (energy, pace, posture) and a
voice with an `accent`, so they also move and sound like themselves. Draw them as individuals, never as a stereotype.
One video only: keep it in the project. Several: put it in `cast/`. A series with its own look: a style pack.

**Sculpted or drawn.** The cast has 3D bodies that Blender has built from the designs. Acting, contacts and lip sync are the same, and hand-drawn styles such as
`whiteboard` still show the drawing. `look="drawn"` on `Character` asks for it anywhere. Keep one look for all characters of a scene: beside Juno, Otto or
Bea, who are drawn, use `look="drawn"` for the cast too.

To sculpt a new character of `cast/`, with the classic build, give it a model and run `motionstudio.mjs cast <id>`, if Blender is installed and the user agrees to use it:

```ts
model: { src: new URL("./models/nora.glb", import.meta.url).href, iris: "#5A3218" },
```

Hair of your own drawing needs the closest sculpted style as well, for example `hair: "swept"`. Run it again whenever the design changes. `extendCharacter` does not
pass a model on, because the new design looks different.

From a photo or drawing the user gives you: pick out three or four things that make the person recognisable, look at the result next to the
picture, and ask the user. Use pictures of real people only when the user may use them, and never to mock or mislead.
