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
- Actions such as `nod`, `take` and `wave` play once on top of a pose. Use one or two in a scene. Everything else the body does is a `move`, see "Any action".
- Let them look at what matters. The audience looks where the character looks.

## Movement that flows

The engine moves a body as people move: a hand speeds up and slows down along a curve, needs longer for a longer way, and changes its shape finger by finger. The elbow swings along, and a movement
that is interrupted runs into the next one. This happens by itself as long as you leave it alone:

- **Leave out `duration` and `ease`.** Give them only for something that must be sudden: a hit, a snatch, a fright. A hand across the body in 0.2 seconds is a jump, not a movement
- **Give a movement time.** A hand needs 0.5 to 0.85 seconds, a turn of the body up to 1.1. Start the beat that much before the word it belongs to, and put the next beat for the same hand at least 0.8 seconds later, or the first pose is never seen
- **Turn first, gesture then.** A turn and a wide gesture in one beat are two big movements at once. Put 0.3 seconds between them
- **Prepare, act, settle.** Before a strong action a small move the other way, such as drawing back before a throw. After it a pose that holds. `move` with `force` does both
- **Never move by hand what the engine can move.** No row of `linear` beats to imitate a curve. The one exception is a hand that stays on a thing which moves itself
- **What moves in the scene follows the same rules.** Something that a person moves starts when the hand moves it, with the same curve (`eases.natural`), and never on its own
- **Look at movement, not only at poses.** `preview` saves the fastest movements frame after frame as `moves-1.png`. The arm has to go through every place between, with its elbow

## Any action: `move`

There is no list of actions to choose from. A kick, a throw, a fall, a dance step, a fight: every action of the whole body is made from its **extremes**, the one or few pictures that tell it. Give those with `move`.
The engine works out the rest: the wind-up, arcs of hands and feet, hips over the foot that carries, knees, the trunk that leans against a stretched leg, free arms that swing against the legs, take-off, gravity, landing, swing-out and the way back.

```tsx
import type { Beat } from "@motionstudio/engine";
export const kick: Beat = { at: 2, facing: "side-right", expression: "angry", move: { feet: { right: { ahead: 0.85, up: 0.75 } }, force: 1 } };
```

**Think in this order, for every action:**

1. **What is the picture everybody would recognise?** The kick at full stretch, the push with the back leg long. That is the extreme. Draw this one first
2. **Does the action need a picture before it?** With `force` the wind-up comes by itself. Give your own only if it goes another way than straight back, such as an arm over the shoulder for a throw
3. **Which foot carries?** Name the feet that leave the ground or step. What you do not name stands, and the body balances over it
4. **What does it cost?** `force` 1 for a hit, 0.4 for a lunge, none for a bow, a stretch or a slow push. Heavy things: longer `seconds`, more `lean` and `crouch`
5. **What does it touch?** Give that hand or foot a point of the stage. The ball, the door or the other person reacts from that moment on, not earlier and not by itself
6. **How does it end?** It goes back to the acting by itself. `hold` keeps the picture so that it is read (0.3 to 0.6 seconds), `stay` for who stays on the ground, `move: null` to get up

| Field | Meaning |
|---|---|
| `hands`, `feet` | `{ ahead, up }` from the own body, or `{ x, y }` on the stage. For hands 0 is the shoulder and 1 the arm's length. For feet 0 is the ground below the hips, 1 ahead the leg's length, 1 up the hips. `up: 0` steps there |
| `lean`, `shift` | trunk in degrees, hips in leg lengths, both ahead. Leave them out and the body balances itself |
| `crouch` | 0 to 1 |
| `lift` | off the ground, in leg lengths: 0.3 a hop, 0.7 a jump, 1.5 a somersault. Never add a crouch for it |
| `spin` | the whole body turned over: 90 on the belly, -90 on the back, 360 a somersault with `lift` |
| `travel` | leg lengths ahead, with steps or through the air. The character stays there |
| `force`, `seconds`, `hold`, `stay` | how hard, how long the way takes, how long it is kept |

"Ahead" is where the body is turned. **Turn to the side for whatever goes ahead** (`side-right` for fights and sport, `right` for calm things). Seen from the front, "ahead" is outwards for each limb: right for a star jump or a squat, wrong for a kick.

Starting points, to change and combine:

```tsx
import type { Beat, BodyMove } from "@motionstudio/engine";
// Throw over the shoulder: own wind-up, then the hand lets go. Take the thing out of `holding` at the second extreme.
export const throwing: BodyMove[] = [{ hands: { right: { ahead: -0.45, up: 0.6 } }, lean: -10 }, { hands: { right: { ahead: 0.85, up: 0.3 } }, feet: { left: { ahead: 0.45, up: 0 } }, lean: 14, force: 0.9 }];
// Punch, with a guard and a step
export const punching: BodyMove = { hands: { right: { ahead: 1, up: 0.05 }, left: { ahead: 0.35, up: 0.1 } }, feet: { right: { ahead: -0.4, up: 0 }, left: { ahead: 0.3, up: 0 } }, force: 0.9 };
// Push something heavy
export const pushing: BodyMove = { hands: { left: { ahead: 0.9, up: 0 }, right: { ahead: 0.9, up: 0.05 } }, feet: { left: { ahead: -0.7, up: 0 }, right: { ahead: 0.2, up: 0 } }, lean: 24, hold: 1 };
// Leap over something
export const leaping: BodyMove = { lift: 0.9, travel: 1, feet: { left: { ahead: 0.5, up: 0.25 }, right: { ahead: -0.5, up: 0.3 } } };
// Knocked over: loses the balance, falls on the back, stays there
export const falling: BodyMove[] = [{ spin: -35, hands: { left: { ahead: 0.7, up: 0.5 }, right: { ahead: 0.7, up: 0.5 } } }, { spin: -90, feet: { left: { ahead: 0.35, up: 0.35 } }, stay: true }];
// Two actions in a row run into each other: more extremes in one `move`
export const twoInARow: BodyMove[] = [{ feet: { left: { ahead: 0.6, up: 0.5 } }, force: 0.7 }, { hands: { right: { ahead: 1, up: 0.1 } }, force: 0.9 }];
// Used in a beat:
export const acting: Beat[] = [{ at: 0, facing: "side-right" }, { at: 1, move: throwing }, { at: 4, move: falling }, { at: 7, move: null }];
```

- **A gesture is not an action.** Where a person would use their weight (lift, pull, run into, hit, dance, stumble), use `move` and not `gesture` or `reach`
- **The other person answers.** A hit without somebody who reels back, or a ball that does not fly off, has no force. Give them a `move` of their own at the moment of contact
- **When does it hit?** Not at `at`: the wind-up comes first. `hitAt(acting)` gives the seconds of every extreme. Use them for the ball, the sound and the camera, and to start the beat early enough for the word
- **Look at it frame by frame**, on `moves-1.png` or with `still --at` over 6 to 8 moments. Ask: does it read as a black shape? Is a foot below the weight? Does the way go through an arc?
- Skirts, saris and coats follow the legs. Classic characters have very short legs: jumps, falls and arms look good on them, high kicks do not

## An action from a clip: `motion`

The user can film an action, and any character does it. `move` stays the way for nearly everything. Take a clip when the timing of a real body is the point: a serve, a dance step, a stumble, a special kick, or when a `move` still looks wrong after two tries.

```
node <skill>/scripts/motionstudio.mjs motion
node <skill>/scripts/motionstudio.mjs motion <name> <clip.mp4> --name kick --from 1.2 --to 2.5
```

The first says whether clips can be read. That needs MediaPipe, which is free and takes about 450 MB: **ask the user before you run `motion --setup`**. The clip stays on this computer. The second writes `projects/<name>/motions/kick.json` and a sheet of the clip with the limbs drawn over it.

**Look at that sheet before you use the motion.** Orange is the left hand and foot of the character, blue the right.

| You see | Do |
|---|---|
| A question which person | It shows them with numbers. Add `--who 2` |
| A colour that changes from one leg to the other | Take fewer seconds, up to that moment |
| The thing would be in the wrong hand | `--swap` |
| Turned the wrong way | `--facing left`, `right` or `front` |
| Lines beside the body | A better clip |
| Somebody who climbs over rocks, stairs or a wall | `--climb`: every step keeps its height, and feet need not stand level |
| Somebody behind a table or a desk, without legs | `--seated`. The character keeps its own legs: give the beat `sit: true`, and `Character` the `table` |
| One arm that is wrong because it points at the camera or something hides it | `--marks arm.json`: write down where elbow and wrist are, 15 to 20 times over the clip, more where the arm is fast. `{ "right": [{ "at": 1.2, "elbow": [410, 300], "wrist": [380, 210] }] }`, in seconds and pixels of the clip. `right` is the right of the picture. Say in your answer that this arm was marked by eye |

**Ask for a clip like this:** one person, the whole body with the feet, seen from the side or the front, the phone still and level, good light, 60 pictures a second if the phone can. One action, with a second before and after. Whoever is in it should know what it is for.

In the scene, import the file, `import kick from "./motions/kick.json"`, and give it to a beat:

```tsx
import type { Beat, Motion } from "@motionstudio/engine";
export const acting = (kick: Motion): Beat[] => [
  { at: 0, facing: "side-right" },
  { at: 1, motion: kick, expression: "angry" },
  // A part of it, in slow motion
  { at: 4, motion: { of: kick, from: 0.3, to: 0.9, speed: 0.5 } },
];
```

- `at` is the first picture of the clip. The body gets there in the quarter of a second before, and goes back to the acting after the last one
- Turned the other way than the person, the character does it mirrored, and left and right change places. It ends where the person ended, so keep that much floor free
- **Read from the clip:** feet, hips, trunk with its bends, arms with their elbows. From the front also knees, toes, and which way body and head are turned. These lead over `facing`, `look` and `turn` while the motion plays. A bend towards the camera is drawn as seen: a short trunk, a round back, the head in front. Compare the whole clip with the character, not only one picture. **Not read:** face, fingers, things in the hand, and from the side the head's turn. Give `expression`, `hands` and `holding` as always, and turn a racket or a sword yourself, by looking at the clip
- **After `--climb` the ground is yours to draw.** Each foot stands at its own height, so first list where feet and hands come to rest: `performanceAt` gives the pose, `x + pose.x * scale` and `y + pose.y * scale` its place. Then draw the rocks or stairs under those points, a top side wide enough to stand on. Set `shadow={false}`, put a small shadow under each standing foot, and let the camera follow
- Not from behind, not lying or upside down, and not when a person turns round in the middle. Use `move` for those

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
- **Turned to a side, both hands move to that side,** and the near arm lies across the chest. Only `point-left` and `point-right` also point backwards. Play wide gestures with `facing: "front"` and let `look` go to the other person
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

1. **Grip.** How does a hand really hold it? `grip` a handle or pole, `hold` a cup or box, `carry` something that hangs, `pinch` something small such as a nut, a coin or a cord, `palm` for what stands on the flat hand, such as a pot, a tray or a bird: draw that with its foot at 0, and send the hand to a place at the height of its foot, beside the shoulder and not above the head. A hand that only lies on something is `relaxed`. A hand that has let go, or whose thing is eaten or thrown, is `relaxed` too: no fist round nothing.
   Look at every hand at full size: it goes on from the forearm, the fingers touch the thing, and nothing floats beside them. Never an open hand or a fist
   with a prop on top: `preview` says when something floats at a hand.
   Somebody who holds their own clothes looks wrong, because the cloth does not give way. Let the hand lie on it instead.
2. **Contact.** Which point of the thing meets which point of the body or the stage? Rim and lips, spout and cup, tip and paper, finger and key. They meet
   exactly, and stay together while the body moves.
3. **Order.** Look, reach, touch, and only then tip or push. Undo it in reverse. The cup is level until it is at the lips, and level again before it leaves.
4. **Weight.** A full kettle is slow and pulls the body over. Something heavy needs two hands and a body that leans back.
5. **Eyes and face.** Eyes are on the work at the contact. The mouth opens for food, the lids drop for a sip.
6. **Result.** Something changes: the cup fills, the key goes down, a `pour`, `sip`, `clink` or `step` sounds at that second.

- `at` is in pixels of the stage. It must be within reach: if not, the render stops and says how far to move. `walkTo` first.
- Work happens at arm's length. A place right in front of the own belly folds the arm, and the hand points back at the body: knock, push or press somewhere at least 100 times `scale` beside the middle of the body
- Handing over or pouring for another person: let one `give` to a point, and the other `take` or `pour` at the same point.
- `drink` and `pour` need about 0.8 seconds to get there, longer for a calm `manner`. Start them that much before the word or sound.
- A thing of your own: `{ hand: "grip", points: { tip: { x: 0, y: 90 } }, draw: ({ tilt }) => <g transform={`rotate(${tilt})`}>…</g> }`. The palm is at 0 and the working
  end points right. `show Thing` explains the points.
- **What is in a hand goes in `holding`, always.** Never draw it as a shape of its own beside the character, with a position worked out to match the hand: it lies over the body, or comes loose, as soon as anything changes. When it is
  picked up, stop drawing it in the scene and give it to `holding` in the same frame. When it is let go, the other way round
- **What a hand moves, moves with the hand.** Something that is tipped, pushed or lifted needs a hand on it from the first moment to the last. Work out the place on the thing for that moment, and give it to `reach` in short `linear` beats
- A hand without a thing: `reach: { right: { to: "chin" } }` or a point of the stage, with a shape in `hands`.
- **Something carried on the head:** `reach` with both hands to its two lower edges, wider apart than the head. Elbows point outwards by themselves, and an arm beside or behind the head is hidden by it. To lay a hand on the face, name the place: `mouth`, `chin` or `forehead`
- **A figure that you draw yourself** gets its elbows and knees from `bendOwnArm` and `bendOwnLeg`, with `way` for how far it is turned (0 front, 0.5 three-quarter, 1 side). A joint worked out by hand bends the wrong way in some pose sooner or later
- **What is nearer to the viewer lies on top.** For a figure of your own the order is, from back to front: far arm, far leg, body, near leg, head, cloth at the neck, near arm. A hanging arm is the exception: the cloth on the shoulder covers it. `armOverCloth({ shoulder, elbow })` tells from which share of the upper arm on the arm is in front. Draw the arm, then the cloth, then the arm once more from there. The built-in characters do this by themselves, with shawls and saris too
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
