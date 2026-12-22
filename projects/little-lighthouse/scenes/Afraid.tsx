import { Camera, Environment, keyframesAt, motionAt, Stage, useClock, useCue } from "@motionstudio/engine";
import { coast, HOUSE, Lighthouse } from "../parts";

export const Afraid = () => {
  const { time } = useClock();
  const secret = useCue("secret");
  const afraid = useCue("afraid");
  const dark = useCue("dark");
  const night = motionAt(time, { from: 0, to: 1, at: 1.5, duration: dark - 0.6, ease: "linear" });
  // Is anybody listening? He looks to one side, to the other, and tells us.
  const look = keyframesAt(time, [{ at: secret - 0.35, value: 0 }, { at: secret - 0.15, value: -1 }, { at: secret + 0.45, value: -1 }, { at: secret + 0.65, value: 1 }, { at: afraid - 0.3, value: 1 }, { at: afraid - 0.1, value: 0 }]);
  const wide = motionAt(time, { from: 0.95, to: 1.3, at: dark, duration: 0.25 });
  const blink = (time > 2.4 && time < 2.55) || (time > 4.6 && time < 4.75) ? 0 : 1;
  return (
    <Camera shots={[{ at: 0, x: 1080, y: 440, zoom: 0.74 }, { at: 1.6, x: 1080, y: 440, zoom: 0.74 }, { at: secret - 0.4, x: HOUSE.x + 130, y: 450, zoom: 1.75 }]}>
      <Stage>
        <Environment place={coast({ night })} time="sunset" light={false}>
          <Lighthouse left={wide * blink} right={wide * blink} look={[look, 0]} mood={time > dark ? -0.6 : 0.2} lamp={0} night={night} shiver={time > dark ? 0.6 : 0} />
        </Environment>
      </Stage>
    </Camera>
  );
};
