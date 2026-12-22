import { oscillate, Stage, useClock, useStyle } from "@motionstudio/engine";
import { Juno } from "../juno/Juno";
import { poses, type Pose } from "../juno/pose";

const names = ["neutral", "delighted", "startled", "suspicious", "sad", "idea"] as const;

export const Sheet = () => {
  const { palette, type } = useStyle();
  const { time } = useClock();
  const alive = (pose: Pose, phase: number): Pose => {
    const breath = oscillate(time, { period: 2.6, phase });
    return { ...pose, bodyY: pose.bodyY + breath * 3, headTilt: pose.headTilt + breath * 0.8 };
  };
  return (
    <Stage>
      {names.map((name, i) => {
        const x = 330 + (i % 3) * 630;
        const y = i < 3 ? 480 : 1010;
        return (
          <g key={name}>
            <ellipse cx={x} cy={y} rx={120} ry={13} fill={palette.ink} opacity={0.16} />
            <g transform={`translate(${x} ${y}) scale(0.58)`}>
              <Juno pose={alive(poses[name], i * 0.17)} hair={oscillate(time, { period: 2.6, phase: i * 0.17 - 0.1, amplitude: 1.5 })} />
            </g>
            <text x={x} y={y + 42} textAnchor="middle" fontFamily={type.display} fontWeight={600} fontSize={30} fill={palette.ink}>{name}</text>
          </g>
        );
      })}
    </Stage>
  );
};
