import { Camera, Character, Environment, groundOf, Stage, useFormat, useNarration } from "@motionstudio/engine";

export const Setup = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const ground = groundOf({ width, height });
  const question = useNarration()[1]?.at ?? 2;
  return (
    <Camera shots={[{ at: 0 }, { at: question + 0.9, x: width * 0.56, zoom: 1.08 }]}>
      <Stage>
        <Environment place="room">
          <Character
            design="juno" x={width * 0.3} y={ground + 12 * size} scale={(width > height ? 0.9 : 0.8) * size} speaker="juno"
            acting={[
              { at: 0, expression: "smug", gesture: "hips", look: "right" },
              { at: 0.6, expression: "happy", gesture: width > height ? "open-arms" : "explain" },
              { at: question, expression: "smug", gesture: "relaxed", look: "right" },
            ]}
          />
          <Character
            design="otto" x={width * 0.7} y={ground + 12 * size} scale={(width > height ? 0.9 : 0.8) * size} speaker="otto"
            acting={[
              { at: 0, expression: "bored", look: "left" },
              { at: 1.4, expression: "surprised", look: "left" },
              { at: question - 0.1, expression: "suspicious", gesture: "think", look: "left" },
            ]}
          />
        </Environment>
      </Stage>
    </Camera>
  );
};
