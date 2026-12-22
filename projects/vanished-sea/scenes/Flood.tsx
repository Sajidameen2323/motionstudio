import { Ambience, asset, keyframesAt, motionAt, Scene3D, Sound, useClock, useCue, viewAt, type Shot3D } from "@motionstudio/engine";
import { Figure, Frame, shown, Source, Spoken } from "./Overlay";
import { Relief, useMaps } from "./Relief";

/** Over the whole sea. The next scene starts from here, so that the cut is not seen. */
export const HIGH = { position: [-3.4, 6.2, 0.6], target: [5.4, -0.5, -1.7], fov: 44 } as const;
const END = 15.9;

export const Flood = () => {
  const { time } = useClock();
  const maps = useMaps();
  const broke = useCue("broke");
  const thousand = useCue("a thousand");
  const climbed = useCue("the water may");
  const ten = useCue("ten");
  const argue = useCue("scientists");
  const most = useCue("most of the sea");
  const years = useCue("under two");

  const chase = thousand - 0.2;
  const coast = climbed - 0.1;
  const high = argue - 0.1;
  const shots: Shot3D[] = [
    { at: 0, position: [0.5, 0.085, 0.045], target: [0.05, 0.0, 0.0], fov: 40 },
    { at: broke, position: [0.46, 0.08, 0.04], target: [0.05, 0.0, 0.0], fov: 40 },
    { at: chase - 0.001, position: [0.62, 0.13, 0.05], target: [0.05, -0.012, 0.0], fov: 42 },
    { at: chase, position: [-0.62, 0.52, 0.06], target: [0.5, -0.1, -0.02], fov: 44 },
    { at: coast - 0.001, position: [0.7, 0.85, 0.1], target: [2.2, -0.2, -0.1], fov: 44 },
    { at: coast, position: [5.3, 0.22, -1.6], target: [7, -0.1, -3.7], fov: 42 },
    { at: high - 0.001, position: [5.7, 0.17, -1.8], target: [7.1, -0.05, -3.8], fov: 42 },
    { at: high, position: [-0.9, 2.3, 1.3], target: [3.4, -0.4, -1.1], fov: 44 },
    { ...HIGH, at: END },
  ];
  const eye = viewAt(time, shots).position;
  const exaggeration = time < coast ? 5 : time < high ? 9 : 13;
  // The west fills first, then spills into the east, and then both rise together.
  const west = time < high
    ? keyframesAt(time, [{ at: broke, value: -1000 }, { at: coast, value: -900 }, { at: high, value: -470, ease: "linear" }])
    : keyframesAt(time, [{ at: high, value: -1000 }, { at: high + 2.2, value: -430, ease: "linear" }, { at: most, value: -430 }, { at: years + 0.9, value: 0, ease: "enter" }]);
  const east = keyframesAt(time, [{ at: high + 1.6, value: -2000 }, { at: most + 0.2, value: -430, ease: "linear" }, { at: years + 0.9, value: 0, ease: "enter" }]);
  const shake = time > broke - 0.1 && time < coast ? 5 * Math.exp(-(time - broke) * 0.9) + 1.2 : 0;
  const months = Math.round(motionAt(time, { from: 0, to: 23, at: high + 0.3, duration: years + 0.6 - high, ease: "linear" }));
  return (
    <>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${Math.sin(time * 83) * shake}px, ${Math.cos(time * 71) * shake}px) scale(${1 + shake * 0.002})` }}>
        <Scene3D shots={shots} background="#0B1B2B">
          {maps ? (
            <Relief
              maps={maps}
              world={{
                time, eye, exaggeration, west, east,
                dusk: motionAt(time, { from: 0.8, to: 0, at: high, duration: 5 }),
                broken: motionAt(time, { from: 0, to: 1, at: broke - 0.1, duration: 1.5, ease: "enter" }),
                door: 1,
                front: time < high ? keyframesAt(time, [{ at: broke - 0.05, value: 0.3 }, { at: chase, value: 1, ease: "linear" }, { at: coast, value: 3.8, ease: "linear" }]) : 9.6,
                stream: time < coast ? 1 : 1 - motionAt(time, { from: 0, to: 1, at: most, duration: 2 }),
              }}
            />
          ) : null}
        </Scene3D>
      </div>
      <Frame>
        <Figure value="1,000" note="times the flow of the Amazon" opacity={shown(time, thousand + 0.15, coast)} />
        <Figure value="+10" unit="m" note="every day, at its peak" opacity={shown(time, ten - 0.1, high)} />
        <Figure value={String(months)} unit={months === 1 ? "month" : "months"} note="one estimate" opacity={shown(time, most - 0.2, END)} />
        <Source opacity={shown(time, thousand, high)}>{"Today's sea floor. Heights exaggerated.\nFlow: Garcia-Castellanos et al., Nature, 2009"}</Source>
        <Spoken gold={["broke", "thousand", "ten", "two"]} />
      </Frame>
      <Ambience src={asset("wind.wav")} seconds={broke + 0.4} volume={0.2} fade={0.4} />
      <Sound src={asset("break.wav")} at={broke - 0.12} volume={0.48} />
      <Ambience src={asset("flood.wav")} at={broke} seconds={high + 1.6 - broke} volume={0.27} duckTo={0.3} fade={0.9} />
    </>
  );
};
