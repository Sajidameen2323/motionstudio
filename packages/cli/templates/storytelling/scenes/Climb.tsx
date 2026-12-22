import { Camera, Character, Environment, groundOf, Stage, useCue, useFormat } from "@motionstudio/engine";
import { kit } from "../kit";
import { Star } from "../Star";

export const Climb = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const ground = groundOf({ width, height }) - 120 * size;
  const [walk, reach] = [useCue("walked"), useCue("reached")];
  return (
    <Camera shots={[{ at: 0, zoom: 1.04 }, { at: reach, zoom: 1.04 }, { at: reach + 2, y: height * 0.44, zoom: 1.2 }]}>
      <Stage>
        <Environment place="mountains" time="night">
          <path d={`M ${-width} ${height * 1.5} L ${-width} ${ground + 380 * size} Q ${width * 0.3} ${ground} ${width * 0.52} ${ground} T ${width * 2} ${ground + 420 * size} V ${height * 1.5} Z`} fill="#3E5E4C" />
          <Character
            design={kit} x={width * 0.4} y={ground + 12 * size} scale={0.78 * size} holding={{ right: <g transform="translate(34 -76)"><Star scale={1.25} strength={1.6} /></g> }}
            acting={[
              { at: 0, expression: "worried", gesture: "present", look: "right" },
              { at: walk, walkTo: width * 0.53, expression: "neutral" },
              { at: reach, expression: "inspired", gesture: "point-up", look: "up" },
            ]}
          />
        </Environment>
      </Stage>
    </Camera>
  );
};
