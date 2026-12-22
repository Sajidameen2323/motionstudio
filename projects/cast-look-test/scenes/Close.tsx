import { Character, Stage } from "@motionstudio/engine";
import { dave, daveCasual } from "../../../cast/dave";

export const Close = () => (
  <Stage>
    <Character design={daveCasual} x={330} y={1010} scale={1.12} acting={[{ at: 0, expression: "delighted", gesture: "open-arms" }]} />
    <Character design={dave} x={1000} y={1010} scale={1.12} acting={[{ at: 0, expression: "smug", gesture: "thumbs-up" }]} />
    <Character design={dave} x={1580} y={1010} scale={1.12} acting={[{ at: 0, expression: "suspicious", gesture: "think", }]} />
  </Stage>
);
