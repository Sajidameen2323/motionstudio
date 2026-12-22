import { Burst, Sound, Stage, Text, useFormat, useMotion, useStyle } from "@motionstudio/engine";

export const Action = () => {
  const { width, height } = useFormat();
  const { palette } = useStyle();
  const size = Math.min(width, height) / 1080;
  const open = useMotion({ from: 0, to: 1, at: 0.5, duration: "medium" });
  const [w, h] = [960 * size, 250 * size];
  return (
    <>
      <Stage>
        <rect x={width / 2 - (w / 2) * open} y={height / 2 - h / 2} width={w * open} height={h} fill={palette.accent} />
        <Burst x={width / 2} y={height / 2} at={1} radius={620 * size} kind="lines" color={palette.series[0]} />
      </Stage>
      <Text y={height / 2} size={104 * size} at={1} color={palette.line ?? palette.background}>Start now</Text>
      <Text role="body" y={height / 2 + 210 * size} size={50 * size} at={1.5} reveal="drift">yourwebsite.com</Text>
      <Sound name="chime" at={1} volume={0.7} />
    </>
  );
};
