import { Character, Stage } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { marcus } from "../../../cast/marcus";

/** Side by side, to check that two people are told apart at a glance. */
export const Pair = () => (
  <Stage>
    <Character design={dave} x={380} y={1020} scale={1.02} acting={[{ at: 0, expression: "happy", gesture: "relaxed" }]} />
    <Character design={marcus} x={960} y={1020} scale={1.02} acting={[{ at: 0, expression: "smug", gesture: "peace" }]} />
    <Character design={marcus} x={1540} y={1020} scale={1.02} acting={[{ at: 0, expression: "delighted", gesture: "relaxed" }]} />
  </Stage>
);
