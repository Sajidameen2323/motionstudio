import { Callout, Move3D, Scene3D, screenPointAt, Solid, Sound, Stage, useClock, useCue, useFormat, useMotion, useStyle, type Shot3D, type Vec3 } from "@motionstudio/engine";

const TILT = 23.4;

export const Mechanism = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const format = useFormat();
  const tall = format.height > format.width;
  const [tilt, june] = [useCue("tilt"), useCue("June")];
  // Towards the sun, which stands on the left.
  const lean = useMotion({ from: 0, to: TILT, at: tilt, duration: "slow", ease: "settle" });
  const [sun, earth]: [Vec3, Vec3] = tall ? [[-1.2, 3.7, 0], [0.5, -0.6, 0]] : [[-4.3, 0.5, 0], [2.3, 0.2, 0]];
  const shots: Shot3D[] = [
    { at: 0, position: [0, 1, tall ? 19 : 13.5], target: [0, 0.3, 0] },
    { at: june - 0.3, position: [0, 1, tall ? 19 : 13.5], target: [0, 0.3, 0] },
    { at: june + 1.6, position: tall ? [0, 1, 17] : [-0.4, 1, 12.2], target: tall ? [0, 0.5, 0] : [-0.5, 0.3, 0] },
  ];
  // The end of the axis, after leaning.
  const turn = (lean * Math.PI) / 180;
  const north: Vec3 = [earth[0] - Math.sin(turn) * 1.75, earth[1] + Math.cos(turn) * 1.75, 0];
  const [pole, light] = [screenPointAt(time, shots, north, format), screenPointAt(time, shots, sun, format)];
  const size = Math.min(format.width, format.height) / 1080;
  return (
    <>
      <Stage />
      <Scene3D shots={shots} lighting="studio">
        <Solid shape="ball" size={2.6} position={sun} finish="glow" color="#FFC23D" />
        <Move3D position={earth} rotation={[0, 0, lean]}>
          <Solid shape="cylinder" size={[0.08, 3.5, 0.08]} finish="metal" color="#D5DCE4" />
          <Move3D rotation={[0, time * 40, 0]}>
            <Solid shape="ball" size={2.4} finish="plastic" color="#2F8FD8" />
            {([[0.5, 0.45, 0.44], [-0.45, 0.2, 0.63], [-0.4, 0.45, -0.52], [0.56, -0.25, -0.5], [0.07, -0.46, 0.65]] as Vec3[]).map((at, i) => (
              <Solid key={i} shape="ball" size={i % 2 ? 0.92 : 0.98} position={at} finish="matte" color="#58B868" />
            ))}
          </Move3D>
          <Solid shape="ring" size={[3.06, 3.06, 0.16]} rotation={[90, 0, 0]} finish="matte" color={palette.accent} />
        </Move3D>
      </Scene3D>
      <Stage background="transparent">
        <Callout x={pole.x} y={pole.y} offset={[130 * size, -60 * size]} at={useCue("twenty")} out={june - 0.3} size={50 * size}>{"23.4 degrees\nEarth's tilt"}</Callout>
        <Callout x={pole.x} y={pole.y} offset={[130 * size, -60 * size]} at={june + 1.2} size={50 * size}>{"North\nin summer"}</Callout>
        <Callout x={light.x} y={light.y} offset={[90 * size, -190 * size]} at={0.3} size={50 * size}>Sun</Callout>
      </Stage>
      <Sound name="whoosh" at={tilt + 0.3} volume={0.7} />
      <Sound name="chime" at={june + 1.2} volume={0.6} />
    </>
  );
};
