import { Camera, Character, Environment, groundOf, Sound, Stage, Travel, useCue, useFormat } from "@motionstudio/engine";
import { kit } from "../kit";
import { Star } from "../Star";

export const Found = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const ground = groundOf({ width, height }) + 40 * size;
  const star = useCue("star");
  return (
    <>
      <Camera shots={[{ at: 0 }, { at: star + 0.8, zoom: 1 }, { at: star + 3, x: width * 0.56, y: ground - 260 * size, zoom: 1.25 }]}>
        <Stage>
          <Environment place="forest" time="night">
            <Character
              design={kit} x={width * 0.3} y={ground} scale={0.8 * size}
              acting={[
                { at: 0, expression: "neutral", look: "ahead" },
                { at: star - 0.3, expression: "surprised", gesture: "startle", look: "up-right" },
                { at: star + 1.2, expression: "inspired", gesture: "relaxed", look: "down-right" },
              ]}
            />
          </Environment>
          <Travel d={`M ${width * 0.95} ${-80} Q ${width * 0.8} ${ground * 0.5} ${width * 0.66} ${ground - 50 * size}`} at={star - 0.4} duration={1} ease="fall"><Star scale={size} /></Travel>
        </Stage>
      </Camera>
      <Sound name="whoosh" at={star + 0.2} volume={0.6} />
      <Sound name="chime" at={star + 0.6} volume={0.6} />
    </>
  );
};
