import { Animate, Stage, useCue, useStyle } from "@motionstudio/engine";

export const CaptionsPreview = () => {
  const { palette } = useStyle();
  const at = useCue("jumps");
  return (
    <Stage>
      <Animate enter="drop" at={at - 0.4}><circle cx={960} cy={460} r={140} fill={palette.accent} /></Animate>
    </Stage>
  );
};
