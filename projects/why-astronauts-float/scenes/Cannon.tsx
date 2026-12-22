import { motionAt, Move3D, Scene3D, Solid, Sound, Text, useClock, useCue, type Shot3D } from "@motionstudio/engine";
import { ballAt, EARTH, MUZZLE, ROUND } from "../flight";
import { Earth, Sky } from "../parts";

const COLORS = ["#FF6B6B", "#FFC23D", "#4FE0C0"] as const;

export const Cannon = () => {
  const { time } = useClock();
  // The ball leaves on the word that says how hard, and the third takes its time.
  const flights = [
    { at: useCue("fire", 1) + 0.25, seconds: 1.5, dots: 12 },
    { at: useCue("harder"), seconds: 2, dots: 26 },
    { at: useCue("enough"), seconds: ROUND, dots: 72 },
  ] as const;
  const far = flights[2].at;
  const close: Shot3D = { at: 0, position: [1.6, 4.1, 8.6], target: [1.2, 1.75, 0] };
  const shots: Shot3D[] = [close, { ...close, at: far - 0.5 }, { at: far + 1.5, position: [0.6, 1.8, 14.6], target: [0, -0.25, 0] }];
  return (
    <>
      <Sky />
      <Scene3D shots={shots} lighting="studio">
        <Earth radius={EARTH} spin={-20} />
        <Solid shape="cone" size={[0.95, MUZZLE - EARTH + 0.22, 0.95]} position={[-0.12, (EARTH + MUZZLE) / 2 - 0.19, -0.1]} finish="matte" color="#8C7A99" />
        <Solid shape="cone" size={[0.34, 0.25, 0.34]} position={[-0.12, MUZZLE - 0.2, -0.1]} finish="matte" color="#FFFFFF" />
        {/* The cannon stands a little behind the ball's path, so the ball can come round and pass it. */}
        {(() => {
          const kick = Math.max(...flights.map(({ at }) => motionAt(time, { from: 0, to: 1, at, duration: 0.06 }) - motionAt(time, { from: 0, to: 1, at: at + 0.06, duration: 0.4 })));
          return (
            <Move3D position={[-0.16 - kick * 0.16, MUZZLE, -0.16]}>
              <Solid shape="cylinder" size={[0.24, 0.62, 0.24]} rotation={[0, 0, -90]} finish="plastic" color="#3B4675" />
              <Solid shape="ball" size={0.27} position={[-0.3, 0, 0]} finish="plastic" color="#3B4675" />
              <Solid shape="ring" size={[0.34, 0.34, 0.12]} position={[-0.08, -0.14, 0.16]} finish="plastic" color="#FF8A5B" />
            </Move3D>
          );
        })()}
        {flights.map(({ at, seconds, dots }, shot) => {
          const share = (time - at) / seconds;
          if (share < 0) return null;
          const [x, y] = ballAt(shot, shot === 2 ? share % 1 : share);
          const color = COLORS[shot] ?? "#FFFFFF";
          return (
            <group key={at}>
              {Array.from({ length: dots }, (_, i) => (i + 1) / dots).filter((dot) => dot <= share).map((dot) => {
                const [dx, dy] = ballAt(shot, dot);
                return <Solid key={dot} shape="ball" size={0.075} position={[dx, dy, 0.02]} finish="glow" color={color} />;
              })}
              <Solid shape="ball" size={0.22} position={[x, y, 0.06]} finish="plastic" color={color} />
            </group>
          );
        })}
      </Scene3D>
      <Text role="body" x={1830} y={60} align="right" size={34} color="#A9B6E8" by="all" at={-1}>Not to scale</Text>
      {flights.map(({ at }, i) => <Sound key={at} name="thud" at={at} volume={0.5} rate={1 + i * 0.1} />)}
      {flights.map(({ at }, i) => <Sound key={at} name="whoosh" at={at + 0.35} volume={0.4} rate={0.9 + i * 0.2} />)}
    </>
  );
};
