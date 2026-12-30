import { Character, groundOf, Stage, Text, useCue, useFormat } from "@motionstudio/engine";

export const Belief = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const january = useCue("We are");
  return (
    <>
      <Stage>
        <Character
          design="mira" x={width * 0.5} y={groundOf({ width, height }) + 12 * size} scale={0.74 * size} speaker="narrator"
          acting={[
            { at: 0, expression: "smug", gesture: "explain" }, { at: 0.5, action: "shake" },
            { at: january - 0.2, expression: "delighted", gesture: "point-up", look: "up" },
          ]}
        />
      </Stage>
      <Text y={height * 0.16} size={92 * size} at={0.2} out={january - 0.3}>{"Summer =\ncloser to the sun?"}</Text>
      <Text y={height * 0.16} size={130 * size} at={january} emphasis={["January"]}>January!</Text>
    </>
  );
};
