import { Backdrop, motionAt, Move3D, Scene3D, Solid, Sound, useClock, useStyle, type Shot3D } from "@motionstudio/engine";

const LENS = 2.05;
const shots: Shot3D[] = [
  { at: 0, position: [6.8, 3.6, 10], target: [0, 1, 0] },
  { at: 3.8, position: [-4.6, 2.7, 8.6], target: [0, 1.75, 0], ease: "move" },
  { at: 4.45, position: [0, LENS, 5.4], target: [0, LENS, 0], ease: "move" },
  { at: 5, position: [0, LENS, 1.62], target: [0, LENS, 0], ease: "exit" },
];

/** Plain solids arrive on the beat and turn out to be a film camera. The last move goes into its lens. */
export const Parts = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const [teal, yellow, violet, pink] = palette.series;
  const roll = motionAt(time, { from: 7, to: 0, at: 0.35, duration: 1.1, ease: "enter" });
  return (
    <>
      <Backdrop pattern="spot" />
      <Scene3D shots={shots} floor={0} shadow={0.3} lighting="studio">
        <Move3D enter="drop" at={0.18} duration={0.32}><Solid shape="ball" size={1.5} position={[3.3, 0.75, 0.6]} color={pink} /></Move3D>
        <Solid shape="ring" size={[1.7, 1.7, 0.42]} position={[-3.6 - roll, 0.85, -0.8]} rotation={[0, 0, (roll / 0.85) * 57.3]} color={teal} />
        <Move3D enter="spin" at={1.35} duration={0.4}><Solid shape="gem" size={1.1} position={[4.4, 0.6, -1.6]} color={yellow} /></Move3D>
        {[0, 120, 240].map((turn, i) => (
          <Move3D key={turn} enter="rise" at={0.85 + i * 0.05} duration={0.25}>
            <group rotation={[0, (turn * Math.PI) / 180, 0]}><Solid shape="cylinder" size={[0.16, 1.5, 0.16]} position={[0, 0.7, 0.36]} rotation={[-24, 0, 0]} color={palette.ink} /></group>
          </Move3D>
        ))}
        <Move3D enter="drop" at={1.7} duration={0.3}><Solid shape="box" size={[1.5, 1.25, 1.9]} round={0.16} position={[0, 2, 0]} color={palette.accent} /></Move3D>
        {[[-0.48, 2.25, 1.15], [0.55, 2.75, 0.95]].map(([z = 0, at = 0, size = 1], i) => (
          <Move3D key={at} enter="spin" at={at} duration={0.3} position={[0, 2.6 + size / 2, z]}>
            <Move3D rotation={[0, 0, 0]}>
              <group rotation={[time * 2.4, 0, 0]}>
                <Solid shape="cylinder" size={[size, 0.42, size]} rotation={[0, 0, 90]} color={i ? yellow : violet} />
                {[0, 120, 240].map((a) => <Solid key={a} shape="cylinder" size={[size * 0.24, 0.5, size * 0.24]} rotation={[0, 0, 90]} position={[0, Math.sin((a * Math.PI) / 180) * size * 0.28, Math.cos((a * Math.PI) / 180) * size * 0.28]} color={palette.ink} finish="matte" />)}
              </group>
            </Move3D>
          </Move3D>
        ))}
        {time < 3.0 ? null : (
          <group position={[0, LENS, motionAt(time, { from: 5, to: 0, at: 3, duration: 0.5, ease: "fall" })]}>
            <Solid shape="cylinder" size={[0.95, 0.7, 0.95]} rotation={[90, 0, 0]} position={[0, 0, 1.2]} color={palette.ink} />
            <Solid shape="ring" size={[1.02, 1.02, 0.2]} position={[0, 0, 1.54]} color="#E9F8FD" />
            <Solid shape="cylinder" size={[0.7, 0.06, 0.7]} rotation={[90, 0, 0]} position={[0, 0, 1.55]} color="#071722" finish="plastic" />
          </group>
        )}
      </Scene3D>
      <Sound name="thud" at={0.5} volume={0.6} rate={1.3} />
      <Sound name="pop" at={1} volume={0.5} />
      <Sound name="pop" at={1.5} volume={0.5} rate={1.2} />
      <Sound name="thud" at={2} volume={0.8} />
      <Sound name="tick" at={2.5} volume={0.7} /><Sound name="tick" at={3} volume={0.7} rate={1.2} />
      <Sound name="thud" at={3.5} volume={0.6} rate={1.5} />
      <Sound name="whoosh" at={4.8} volume={0.7} />
    </>
  );
};
