import { Character, characters, Stage } from "@motionstudio/engine";
import { adaeze } from "../../../cast/adaeze";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { marcus } from "../../../cast/marcus";
import { percival } from "../../../cast/percival";

const CAST = [dave, percival, isla, marcus, adaeze, characters.juno, characters.otto, characters.bea];
const FACINGS = ["front", 0.22, "right", "side-right", "left"] as const;

/** One row for each two characters, one column for each turn. */
export const Turning = () => (
  <Stage>
    {CAST.map((design, i) => FACINGS.map((facing, j) => (
      <Character
        key={`${design.id}${facing}`} design={design} scale={0.42} shadow={false}
        x={100 + (i % 2) * 960 + j * 185} y={265 + Math.floor(i / 2) * 268}
        acting={[{ at: 0, expression: "happy", facing, look: facing === "left" ? "left" : facing === "front" ? "ahead" : "right", gesture: i % 3 === 1 ? "explain" : "relaxed" }]}
      />
    )))}
  </Stage>
);
