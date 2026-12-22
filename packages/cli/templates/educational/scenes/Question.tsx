import { Character, groundOf, Stage, Text, useFormat } from "@motionstudio/engine";

export const Question = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  return (
    <>
      <Stage>
        <Character
          design="otto" x={width * 0.5} y={groundOf({ width, height }) + 12 * size} scale={0.74 * size} speaker="narrator"
          acting={[{ at: 0, expression: "inspired", gesture: "point-up", look: "up" }, { at: 1.8, expression: "confused", gesture: "shrug", look: "ahead" }]}
        />
      </Stage>
      <Text y={height * 0.17} size={100 * size} emphasis={["up"]} mark="underline" at={0.2}>Which way is up?</Text>
    </>
  );
};
