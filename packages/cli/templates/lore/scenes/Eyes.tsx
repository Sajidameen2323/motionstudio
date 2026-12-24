import { AnimePortrait, AnimeSky, Camera, Stage, Text, useCue, useFormat } from "@motionstudio/engine";
import { colors, warden } from "../warden";

export const Eyes = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const tall = height > width;
  // The name stands beside him, or above him in a vertical video. The captions have the lower edge.
  const [x, y] = tall ? [width * 0.5, height * 0.48] : [width * 0.66, height * 0.44];
  const [king, eyes] = [useCue("king"), useCue("eyes")];
  return (
    <>
      <Camera shots={[{ at: 0 }, { at: king - 0.05, zoom: 1.06 }, { at: king + 0.12, x: x + 14 * size, y: y + 30 * size, zoom: 2.7, ease: "snap" }, { at: king + 3, x: x + 14 * size, y: y + 30 * size, zoom: 2.95, ease: "linear" }]}>
        <Stage>
          <AnimeSky top="#241B45" bottom="#8C3A48" clouds={0.7} ridges={0} seed="eyes" />
          <AnimePortrait
            design={warden} x={x} y={y} scale={1.12 * size} rim={colors.rim} wind={0.45}
            moods={[{ at: 0, mood: "closed" }, { at: 0.7, mood: "stern" }, { at: eyes, mood: "rage" }]}
          />
        </Stage>
      </Camera>
      <Text at={0.5} out={king - 0.35} align="left" x={width * 0.08} y={height * (tall ? 0.19 : 0.4)} size={150 * size} width={width * (tall ? 0.84 : 0.5)} emphasis={["Ash"]}>{"The Ash\nWarden"}</Text>
      <Text role="body" at={0.8} out={king - 0.35} align="left" x={width * 0.085} y={height * (tall ? 0.29 : 0.59)} size={42 * size} width={width * 0.4}>Last guard of the gate</Text>
    </>
  );
};
