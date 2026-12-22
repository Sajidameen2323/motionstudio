import {
  Backdrop, Extrude, finishes, Move3D, Scene3D, screenPointAt, Solid, solids, Stage, Text3D, useClock, useFormat, useStyle,
  type FinishName, type Shot3D, type SolidName, type Vec3,
} from "@motionstudio/engine";

const STAR = "M 0 -50 L 14.7 -20.2 L 47.6 -15.5 L 23.8 7.7 L 29.4 40.5 L 0 25 L -29.4 40.5 L -23.8 7.7 L -47.6 -15.5 L -14.7 -20.2 Z";
const shots: Shot3D[] = [{ at: 0, position: [-2, 2.2, 11], target: [0, 1.2, 0] }, { at: 2, position: [2, 2.2, 11], target: [0, 1.2, 0] }];
const top: Vec3 = [3.3, 2.5, 0];

/** 2D behind, 3D in the middle, and a 2D label that follows a 3D object. */
export const ThreeD = () => {
  const { palette } = useStyle();
  const { x, y } = screenPointAt(useClock().time, shots, top, useFormat());
  return (
    <>
      <Backdrop pattern="dots" />
      <Scene3D shots={shots} floor={0}>
        <Move3D enter="rise" position={[-1, 0.05, 0]}><Text3D size={1.5} depth={0.45} color={palette.accent}>Solid</Text3D></Move3D>
        <Move3D position={[3.3, 1.1, 0]} enter="spin" idle="sway"><Extrude d={STAR} size={1.9} depth={0.4} bevel={0.08} color={palette.series[1]} finish="metal" /></Move3D>
      </Scene3D>
      <Stage background="transparent">
        <path d={`M ${x} ${y} l 60 -90 h 190`} fill="none" stroke={palette.ink} strokeWidth={5} /><circle cx={x} cy={y} r={9} fill={palette.ink} />
        <text x={x + 70} y={y - 108} fontSize={44} fill={palette.ink}>2D label</text>
      </Stage>
    </>
  );
};

const view: Shot3D[] = [{ at: 0, position: [0, 3.4, 13], target: [0, 1.5, 0] }];

export const ThreeDLight = () => {
  const { palette } = useStyle();
  const colors = [palette.accent, ...palette.series];
  return (
    <>
      <Backdrop />
      <Scene3D shots={view} floor={0}>
        {(Object.keys(solids) as SolidName[]).map((shape, i) => (
          <Solid key={shape} shape={shape} size={1.2} rotation={shape === "box" ? [0, 30, 0] : [0, 0, 0]} position={[(i - 3) * 1.65, 0.62, 1]} color={colors[i % colors.length] ?? ""} />
        ))}
        {(Object.keys(finishes) as FinishName[]).map((finish, i) => (
          <Solid key={finish} shape="ball" size={1.5} position={[(i - 2) * 2, 3, -1]} finish={finish} color={finish === "metal" ? "#D7DCE4" : palette.series[0]} />
        ))}
      </Scene3D>
    </>
  );
};
