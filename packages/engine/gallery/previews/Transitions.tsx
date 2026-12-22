import { Stage, useFormat, useStyle } from "@motionstudio/engine";

export const Before = () => {
  const { palette } = useStyle();
  const { width, height } = useFormat();
  return (
    <Stage>
      <circle cx={width * 0.35} cy={height / 2} r={220} fill={palette.accent} />
    </Stage>
  );
};

export const After = () => {
  const { palette } = useStyle();
  const { width, height } = useFormat();
  return (
    <Stage background={palette.ink}>
      <rect x={width * 0.65 - 200} y={height / 2 - 200} width={400} height={400} fill={palette.series[1]} />
    </Stage>
  );
};
