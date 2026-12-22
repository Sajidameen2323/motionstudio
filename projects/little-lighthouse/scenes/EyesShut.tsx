import { Camera, Environment, motionAt, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { coast, Lighthouse, TurningBeam } from "../parts";

export const EyesShut = () => {
  const { time } = useClock();
  const shut = useCue("shut");
  const lit = useCue("lit");
  const open = motionAt(time, { from: 1.1, to: 0, at: shut, duration: 0.18 });
  const lamp = motionAt(time, { from: 0, to: 1, at: lit, duration: 0.35, ease: "overshoot" });
  return (
    <>
      <Camera shots={[{ at: 0, x: 900, y: 500, zoom: 1.06 }]}>
        <Stage>
          <Environment place={coast({ night: 1 })} time="night" light={false}>
            <TurningBeam turn={(time - lit) / 5} strength={Math.min(1, lamp)} />
            <Lighthouse left={open} right={open} look={[0.6, 0.2]} mood={-0.6} lamp={Math.min(1, lamp)} night={1} shiver={time < lit ? 0.5 : 0} />
          </Environment>
        </Stage>
      </Camera>
      <Sound name="tick" at={lit} volume={0.5} rate={0.8} />
    </>
  );
};
