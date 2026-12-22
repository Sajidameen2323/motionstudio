import { Animate, Burst, Grain, Ripple, Sound, Stage, useStyle, Vignette } from "@motionstudio/engine";

export const Effects = () => {
  const { palette } = useStyle();
  return (
    <>
      <Stage>
        <Animate enter="pop" at={0.5}><circle cx={480} cy={540} r={90} fill={palette.accent} /></Animate>
        <Burst x={480} y={540} at={0.75} radius={300} duration={0.5} />
        <Burst x={960} y={540} at={0.6} radius={320} kind="dots" count={18} duration={0.7} />
        <circle cx={1440} cy={540} r={40} fill={palette.series[0]} />
        <Ripple x={1440} y={540} at={0.4} rings={3} color={palette.series[0]} />
      </Stage>
      <Vignette />
      <Grain strength={0.3} />
      <Sound name="whoosh" at={0.4} />
      <Sound name="pop" at={0.5} />
    </>
  );
};
