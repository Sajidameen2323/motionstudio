import { Character, Stage, things, type Beat, type CharacterDesign, type Thing } from "@motionstudio/engine";
import { adaeze } from "../../../cast/adaeze";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { marcus } from "../../../cast/marcus";
import { percival } from "../../../cast/percival";

const GROUND = [520, 1040];
const X = [170, 490, 810, 1130, 1450, 1770];
const spot = (column: number, row: number, dx: number, dy: number) => ({ x: (X[column] ?? 0) + dx, y: (GROUND[row] ?? 0) + dy });

/** One action each, with a dot at every place that has to be touched. */
const CAST: [CharacterDesign, Beat["doing"], { left?: Thing; right?: Thing }, ("left" | "right")?][] = [
  [percival, { do: "drink", seconds: 3 }, { right: things.mug() }],
  [dave, { do: "drink", seconds: 3 }, { left: things.mug({ by: "cup", drink: "#5B3A21" }) }, "left"],
  [isla, { do: "pour", at: spot(2, 0, 165, -130), seconds: 3 }, { right: things.kettle() }],
  [marcus, { do: "eat" }, { right: things.snack() }],
  [adaeze, { do: "call" }, { left: things.phone() }],
  [dave, { do: "read" }, { right: things.book() }],
  [marcus, { do: "press", at: spot(0, 1, 120, -260), seconds: 3 }, {}],
  [isla, { do: "type", at: spot(1, 1, 80, -170) }, {}],
  [adaeze, { do: "write", at: spot(2, 1, 100, -190), seconds: 3 }, { right: things.pen() }],
  [percival, { do: "point", at: spot(3, 1, -400, -420) }, {}],
  [marcus, { do: "lift" }, { right: things.box() }],
  [isla, { do: "carry" }, { right: things.bag() }],
];

export const Doing = () => (
  <Stage>
    {CAST.map(([design, doing, holding, facing = "right"], i) => (
      <Character
        key={i} design={design} x={X[i % 6] ?? 0} y={GROUND[Math.floor(i / 6)] ?? 0} scale={0.6} holding={holding}
        acting={[{ at: 0, facing: doing?.do === "point" ? "left" : facing, ...(holding.left || holding.right ? { doing: { do: "hold" as const } } : {}) }, ...(doing ? [{ at: 0.6, doing }] : [])]}
      />
    ))}
    {CAST.map(([, doing], i) => (doing?.at ? <circle key={i} cx={doing.at.x} cy={doing.at.y} r={5} fill="#EE0000" stroke="#fff" strokeWidth={2} /> : null))}
  </Stage>
);
