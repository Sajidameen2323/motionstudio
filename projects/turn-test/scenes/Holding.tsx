import { Character, Stage, things } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { percival } from "../../../cast/percival";

/** A sip, a carried bag and a pole: a hand must close round each, and stay closed while it moves. */
export const Holding = () => (
  <Stage>
    <Character
      design={percival} x={330} y={980} holding={{ right: things.mug() }}
      acting={[{ at: 0, facing: "right", doing: { do: "hold" } }, { at: 1.2, doing: { do: "drink" } }, { at: 4.2, expression: "delighted" }]}
    />
    <Character design={isla} x={700} y={980} holding={{ left: things.bag() }} acting={[{ at: 0, doing: { do: "carry" } }, { at: 0.3, walkTo: 1150 }]} />
    <Character
      design={dave} x={1560} y={980} holding={{ right: <path d="M 0 -330 V 270" stroke="#2B1B3D" strokeWidth={26} strokeLinecap="round" /> }}
      acting={[{ at: 0, expression: "happy", facing: "left", look: "left", reach: { right: { x: 1400, y: 700 } }, hands: { right: "grip" } }, { at: 2, reach: { right: { x: 1380, y: 620 } } }]}
    />
  </Stage>
);
