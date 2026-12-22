import { Stage, useFormat, useStyle } from "@motionstudio/engine";

export const StagePreview = () => {
  const { palette } = useStyle();
  const { width, height, safe } = useFormat();
  return (
    <Stage showSafeArea>
      <text x={safe.left + 30} y={safe.top + 60} fontSize={36} fill={palette.ink}>
        {width} x {height}, dashed line is the safe area
      </text>
      <circle cx={width / 2} cy={height / 2} r={120} fill={palette.accent} />
    </Stage>
  );
};
