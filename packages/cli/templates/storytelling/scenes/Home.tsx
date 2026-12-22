import { Camera, Character, Environment, groundOf, Sound, Stage, Travel, useCue, useFormat } from "@motionstudio/engine";
import { kit } from "../kit";
import { Star } from "../Star";

export const Home = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const ground = groundOf({ width, height }) - 120 * size;
  const free = useCue("let go");
  const hand = { x: width * 0.53 + 235 * size, y: ground - 370 * size };
  return (
    <>
      <Camera shots={[{ at: 0, y: height * 0.44, zoom: 1.2 }, { at: free, y: height * 0.44, zoom: 1.2 }, { at: free + 2.2, y: height * 0.42, zoom: 1 }]}>
        <Stage>
          <Environment place="mountains" time="night">
            <path d={`M ${-width} ${height * 1.5} L ${-width} ${ground + 380 * size} Q ${width * 0.3} ${ground} ${width * 0.52} ${ground} T ${width * 2} ${ground + 420 * size} V ${height * 1.5} Z`} fill="#3E5E4C" />
            <Character
              design={kit} x={width * 0.53} y={ground + 12 * size} scale={0.78 * size}
              acting={[
                { at: 0, expression: "sad", gesture: "open-arms", look: "right" },
                { at: free - 0.2, expression: "surprised", look: "up-right" },
                { at: free + 0.8, expression: "delighted", look: "up-right", action: "wave" },
              ]}
            />
          </Environment>
          <Travel d={`M ${hand.x} ${hand.y} C ${width * 0.8} ${height * 0.5} ${width * 0.62} ${height * 0.3} ${width * 0.74} ${height * 0.14}`} at={free} duration={2.4}><Star scale={size} strength={1.3} /></Travel>
        </Stage>
      </Camera>
      <Sound name="chime" at={free + 2} volume={0.7} />
    </>
  );
};
