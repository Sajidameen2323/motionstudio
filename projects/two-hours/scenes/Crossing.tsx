import { keyframesAt, Scene3D, screenPointAt, useClock, useCue, useFormat, viewAt, type Shot3D } from "@motionstudio/engine";
import { OceanWorld, placed } from "./OceanWorld";
import { Ship } from "./Ship";
import { Name, Note, shown, Spoken, TimeLeft, Veil } from "./Words";

/** Seen from behind Sri Lanka towards Sumatra, so that the wave comes at the viewer. Its times are worked out from the real depth. */
export const Crossing = () => {
  const { time } = useClock();
  const frame = useFormat();
  const races = useCue("races");
  const ship = useCue("a ship") - 0.2;
  const shots: Shot3D[] = [
    { at: 0, position: [-17.6, 9.0, 0.1], target: [-5.75, 0, -0.7], fov: 50 },
    { at: 12, position: [-16.5, 7.9, 0.1], target: [-5.45, 0, -0.9], fov: 50 },
  ];
  const eye = viewAt(time, shots).position;
  const gone = keyframesAt(time, [{ at: races - 1.3, value: 0 }, { at: ship, value: 1.3, ease: "linear" }, { at: 13, value: 1.667, ease: "linear" }]);
  const name = (text: string, lon: number, lat: number, up: number) => {
    const { x, y } = screenPointAt(time, shots, placed(lon, lat, eye, up), frame);
    return <Name x={x} y={y}>{text}</Name>;
  };
  if (time >= ship) return (
    <>
      <Ship time={time - ship} />
      <Veil />
      <TimeLeft small minutes={120 - gone * 60} opacity={1} />
      <Spoken gold={["ship"]} />
      <Note>Animated reconstruction</Note>
    </>
  );
  return (
    <>
      <Scene3D shots={shots} background="#0B1B2B"><OceanWorld time={time} eye={eye} gone={gone} lift={0.26 * Math.max(0, 1 - Math.max(0, time - races + 1.3) / 0.9)} glow={0} /></Scene3D>
      <Veil />
      <TimeLeft small minutes={120 - gone * 60} opacity={shown(time, -1, 99)} />
      {name("SUMATRA", 96.6, 4.4, 0.55)}
      {name("SRI LANKA", 81.3, 8.4, 0.35)}
      <Spoken gold={["jet", "metre", "ship"]} />
      <Note>Heights exaggerated. Travel time worked out from sea depth.</Note>
    </>
  );
};
