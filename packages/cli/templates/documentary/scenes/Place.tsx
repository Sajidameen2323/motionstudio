import { Camera, Environment, Stage, Text, useClock, useFormat } from "@motionstudio/engine";
import { ice } from "../ice";

export const Place = () => {
  const { width, height } = useFormat();
  const { duration } = useClock();
  const size = Math.min(width, height) / 1080;
  return (
    <>
      <Camera shots={[{ at: 0, zoom: 1.02 }, { at: duration, y: height * 0.46, zoom: 1.16, ease: "linear" }]}>
        <Stage><Environment place={ice} time="sunset" weather="snow" /></Stage>
      </Camera>
      <Text y={height * 0.3} size={150 * size} reveal="drift" by="letter" at={0.8}>The last place</Text>
      <Text role="body" y={height * 0.3 + 130 * size} size={50 * size} reveal="drift" by="all" at={2.2}>Antarctica, 1911</Text>
    </>
  );
};
