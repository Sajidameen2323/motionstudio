import { Counter, motionAt, Move3D, Scene3D, Solid, Sound, Text, useClock, useCue, type Shot3D } from "@motionstudio/engine";
import { EARTH, MUZZLE, ROUND } from "../flight";
import { Earth, Sky, Station } from "../parts";

const DOTS = 72;
/** How far round the cannonball was at the cut. */
const START = 0.3;

export const Orbit = () => {
  const { time } = useClock();
  const orbit = useCue("orbit");
  const speed = useCue("seventeen");
  const minutes = useCue("ninety");
  // It keeps going from where the cannonball was.
  const angle = (START + time / ROUND) * 2 * Math.PI;
  const [x, y] = [Math.sin(angle) * MUZZLE, Math.cos(angle) * MUZZLE];
  const swap = motionAt(time, { from: 0, to: 1, at: orbit, duration: 0.45, ease: "overshoot" });
  const shots: Shot3D[] = [
    { at: 0, position: [0.6, 1.8, 14.6], target: [0, -0.25, 0] }, { at: speed - 1.6, position: [0.6, 1.8, 14.6], target: [0, -0.25, 0] },
    { at: speed, position: [2.4, 1, 14], target: [-2.8, -0.62, 0] },
  ];
  return (
    <>
      <Sky />
      <Scene3D shots={shots} lighting="studio">
        <Earth radius={EARTH} spin={-20 + time * 4} />
        {Array.from({ length: DOTS }, (_, i) => {
          const at = (i / DOTS) * 2 * Math.PI;
          return <Solid key={i} shape="ball" size={0.07} position={[Math.sin(at) * MUZZLE, Math.cos(at) * MUZZLE, 0]} finish="glow" color="#4FE0C0" />;
        })}
        {swap < 1 ? <Solid shape="ball" size={0.22 * (1 - Math.min(1, swap))} position={[x, y, 0.06]} color="#4FE0C0" /> : null}
        <Move3D position={[x, y, 0.1]} rotation={[0, 0, (-angle * 180) / Math.PI]} scale={Math.max(0.001, swap * 0.5)}><Station /></Move3D>
      </Scene3D>
      {time < speed ? null : <Counter x={150} y={330} align="left" size={150} to={17500} at={speed} duration={1.6} color="#FFC23D" />}
      <Text role="body" x={150} y={450} align="left" size={56} width={800} by="all" at={speed + 0.2}>miles an hour</Text>
      <Text role="body" x={150} y={518} align="left" size={38} width={800} color="#A9B6E8" by="all" at={speed + 0.4}>28,000 km/h</Text>
      {time < minutes ? null : <Counter x={150} y={690} align="left" size={150} to={90} at={minutes} duration={0.6} color="#4FE0C0" />}
      <Text role="body" x={150} y={806} align="left" size={56} width={800} by="all" at={minutes + 0.2}>minutes a round</Text>
      <Text role="body" x={1830} y={60} align="right" size={34} color="#A9B6E8" by="all" at={-1}>Not to scale</Text>
      <Sound name="chime" at={orbit} volume={0.4} />
    </>
  );
};
