import { Character, Stage, things, type Beat, type CharacterName, type Thing } from "@motionstudio/engine";

const GROUND = [500, 1030];
const X = [170, 490, 810, 1130, 1450, 1770];
const spot = (column: number, row: number, dx: number, dy: number) => ({ x: (X[column] ?? 0) + dx, y: (GROUND[row] ?? 0) + dy });

const CAST: [CharacterName, NonNullable<Beat["doing"]>, { left?: Thing; right?: Thing }][] = [
  ["arun", { do: "drink", seconds: 3 }, { right: things.mug() }],
  ["otto", { do: "pour", at: spot(1, 0, 160, -110), seconds: 3 }, { right: things.kettle() }],
  ["mira", { do: "eat" }, { right: things.snack() }],
  ["arun", { do: "call" }, { left: things.phone() }],
  ["otto", { do: "read" }, { right: things.book() }],
  ["bea", { do: "stir", at: spot(5, 0, 120, -110), seconds: 3 }, { right: things.spoon() }],
  ["otto", { do: "press", at: spot(0, 1, 150, -230), seconds: 3 }, {}],
  ["juno", { do: "type", at: spot(1, 1, 100, -130) }, {}],
  ["mira", { do: "write", at: spot(2, 1, 100, -160), seconds: 3 }, { right: things.pen() }],
  ["juno", { do: "point", at: spot(3, 1, 500, -600) }, {}],
  ["otto", { do: "lift" }, { right: things.box() }],
  ["mira", { do: "carry" }, { right: things.bag() }],
];

/** One action each. The dots mark the places that the cup, spout, tip or finger must meet. */
export const Doings = () => (
  <Stage>
    {CAST.map(([design, doing, holding], i) => (
      <Character
        key={i} design={design} x={X[i % 6] ?? 0} y={GROUND[Math.floor(i / 6)] ?? 0} scale={0.58} holding={holding}
        acting={[{ at: 0, facing: "right", ...(holding.left || holding.right ? { doing: { do: "hold" as const } } : {}) }, { at: 0.2, doing }]}
      />
    ))}
    {CAST.map(([, { do: what, at }], i) => (at && what !== "point" ? <circle key={i} cx={at.x} cy={at.y} r={6} fill="#EE4266" /> : null))}
  </Stage>
);
