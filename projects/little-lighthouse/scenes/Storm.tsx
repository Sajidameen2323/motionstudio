import { Camera, Environment, keyframesAt, motionAt, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { coast, Eyes, HOUSE, Lighthouse, TurningBeam } from "../parts";

export const Storm = () => {
  const { time } = useClock();
  const out = useCue("out");
  const heard = useCue("heard");
  const there = useCue("there");
  const lamp = keyframesAt(time, [{ at: out - 0.9, value: 1 }, { at: out - 0.75, value: 0.35 }, { at: out - 0.55, value: 0.9 }, { at: out - 0.05, value: 0.6 }, { at: out + 0.1, value: 0 }]);
  const dark = motionAt(time, { from: 0, to: 0.78, at: out, duration: 0.15 });
  // After the voice, one eye dares to look.
  const peek = motionAt(time, { from: 0, to: 0.75, at: there + 0.35, duration: 0.3 });
  const calm = motionAt(time, { from: 1, to: 0, at: out, duration: 0.4 });
  return (
    <>
      <Camera handheld={13 * calm} shots={[{ at: 0, x: 900, y: 500, zoom: 1.06 }, { at: heard - 0.6, x: 900, y: 500, zoom: 1.06 }, { at: there, x: HOUSE.x + 170, y: 470, zoom: 1.75 }]}>
        <Stage>
          <Environment place={coast({ night: 1, storm: 1, stars: 0 })} time="night" weather="rain" light={false}>
            <TurningBeam turn={time / 5 + 0.75} strength={lamp} />
            <Lighthouse left={0} right={0} mood={-0.6} lamp={lamp} night={1} shiver={1} />
          </Environment>
          {dark > 0 ? <><rect x={-1700} y={-1400} width={5400} height={4200} fill="#070A1A" opacity={dark} />{peek > 0.12 ? <Eyes left={0} right={peek} look={[0.9, 0.1]} /> : null}</> : null}
        </Stage>
      </Camera>
      <Sound name="whoosh" at={1.1} volume={0.45} rate={0.5} />
      <Sound name="whoosh" at={out - 0.1} volume={0.8} rate={0.6} />
    </>
  );
};
