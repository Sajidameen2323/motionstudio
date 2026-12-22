import { BarChart, Move3D, Scene3D, Stage, Text, useClock, useCue, type Shot3D } from "@motionstudio/engine";
import { Earth, Sky, Station } from "../parts";

const shots: Shot3D[] = [{ at: 0, position: [1.4, 1.6, 13], target: [2.1, 0.1, 0] }, { at: 7, position: [4.2, 2, 12.4], target: [2.5, 0.1, 0], ease: "linear" }];

export const Ninety = () => {
  const { time } = useClock();
  const ninety = useCue("ninety percent");
  return (
    <>
      <Sky />
      <Scene3D shots={shots} lighting="studio">
        <Move3D position={[-3, -6.6, 0]}><Earth radius={5.8} spin={time * 4 + 20} /></Move3D>
        <Move3D position={[-1.9, 1, 0.4]} rotation={[14, 22 + time * 3, -5]} idle="float"><Station /></Move3D>
      </Scene3D>
      <Stage background="transparent">
        <BarChart
          direction="columns" x={1120} y={250} width={620} height={640} at={ninety - 1.1} gap={1} max={100} suffix="%"
          items={[{ label: "On the ground", value: 100 }, { label: "At the station", value: 90 }]} highlight="At the station"
        />
      </Stage>
      <Text x={1430} y={160} size={56} width={900} by="all" at={ninety - 1.2}>Strength of gravity</Text>
    </>
  );
};
