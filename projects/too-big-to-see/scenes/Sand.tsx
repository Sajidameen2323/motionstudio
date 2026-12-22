import { motionAt, Scene3D, useClock, useCue, useFormat } from "@motionstudio/engine";
import { Field } from "./Field";
import { sandView } from "./sandView";
import { SandWords } from "./SandWords";

/** Sand, hills, nothing at all, and then water. One move, without a cut. */
export const Sand = () => {
  const { width, height } = useFormat();
  const { time } = useClock();
  const cues = { speck: useCue("speck"), truck: useCue("truck"), gravel: useCue("gravel"), storey: useCue("four-storey"), ground: useCue("ground"), hills: useCue("hills"), water: useCue("water"), big: useCue("this big") };
  const view = sandView(time, cues);
  return (
    <>
      <Scene3D background="#0B0C0D"><Field view={view} width={width} height={height} /></Scene3D>
      {/* The water closes over the ground, so that the next shot can begin in the same dark green. */}
      <div style={{ position: "absolute", inset: 0, opacity: motionAt(time, { from: 0, to: 1, at: cues.water + 2.1, duration: 0.7, ease: "move" }), background: "linear-gradient(rgba(2,24,20,0.45), rgba(2,20,17,0.72) 40%, rgba(1,13,12,0.98) 68%)" }} />
      <SandWords view={view} cues={cues} />
    </>
  );
};
