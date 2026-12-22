import { Ambience, asset, keyframesAt, motionAt, Scene3D, Sound, useClock, useCue, useFormat, viewAt, type Shot3D } from "@motionstudio/engine";
import { Figure, Frame, Name, placeInFrame, shown, Source, Spoken } from "./Overlay";
import { Relief, useMaps } from "./Relief";

/** The first picture of the film. The last scene returns to it. */
export const OPENING = { position: [-0.8, 0.5, 0.13], target: [0.12, 0, 0], fov: 42 } as const;

/** One shot from `at` until just before `until`, so that the next one starts with a cut. */
const shot = (at: number, until: number, from: Omit<Shot3D, "at">, to: Omit<Shot3D, "at">): Shot3D[] => [{ ...from, at }, { ...to, at: until - 0.001 }];

export const Gap = () => {
  const { time } = useClock();
  const frame = useFormat();
  const maps = useMaps();
  const block = useCue("block it");
  const know = useCue("we know");
  const back = useCue("give back");
  const rivers = useCue("rivers");
  const only = useCue("only the atlantic");
  const five = useCue("five and a half");
  const shut = useCue("shut");
  const sank = useCue("the sea sank");
  const two = useCue("in places");

  const high = know - 0.12;
  const dive = only - 0.35;
  const west = shut + 0.55;
  const east = two - 0.15;
  const shots: Shot3D[] = [
    ...shot(0, high, OPENING, { position: [-0.66, 0.4, 0.1], target: [0.22, 0, -0.01], fov: 42 }),
    { at: high, position: [-1.5, 2.5, 0.5], target: [2.6, -0.4, -0.7], fov: 46 },
    { at: dive, position: [-3, 8.2, 1.6], target: [5.8, -0.5, -2.5], fov: 48 },
    { at: only + 1.7, position: [-0.52, 0.62, 0.1], target: [0.22, 0, 0], fov: 42 },
    { at: west - 0.001, position: [-0.4, 0.44, 0.16], target: [0.26, 0, 0], fov: 42 },
    ...shot(west, east, { position: [-1.3, 3.1, 0.7], target: [3.6, -0.6, -1.3], fov: 44 }, { position: [1.1, 2.1, 0.5], target: [5.2, -0.4, -2.5], fov: 44 }),
    ...shot(east, 24.6, { position: [18.4, 0.62, 2.1], target: [16.4, -0.16, -1], fov: 44 }, { position: [17.5, 0.16, 0.9], target: [16.25, 0.02, -1.7], fov: 44 }),
  ];
  const hook = time < high;
  const level = hook
    ? motionAt(time, { from: 0, to: -420, at: block + 0.75, duration: 1.7, ease: "enter" })
    : keyframesAt(time, [{ at: shut, value: 0 }, { at: sank, value: -60 }, { at: east, value: -1000, ease: "linear" }]);
  const eastLevel = time < east ? level : keyframesAt(time, [{ at: east, value: -1000 }, { at: east + 2.6, value: -2000, ease: "glide" }]);
  const door = hook ? motionAt(time, { from: 0, to: 1, at: block - 0.02, duration: 0.75, ease: "enter" }) : motionAt(time, { from: 0, to: 1, at: shut - 0.55, duration: 0.65, ease: "fall" });
  const exaggeration = hook ? 5 : time < west ? keyframesAt(time, [{ at: dive, value: 14 }, { at: only + 1.5, value: 5 }]) : time < east ? 12 : 8;
  const eye = viewAt(time, shots).position;
  const on = (lon: number, lat: number, metres: number) => placeInFrame(time, shots, eye, exaggeration, lon, lat, metres, frame);
  const thud = Math.max(0, 1 - Math.abs(time - (hook ? block + 0.45 : shut + 0.1)) / 0.4) * 7;
  const [spain, morocco] = [on(-5.61, 36, 0), on(-5.48, 35.905, 0)];
  const gap = shown(time, -1, block + 0.15);
  return (
    <>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${Math.sin(time * 91) * thud}px, ${Math.cos(time * 77) * thud}px) scale(${1 + thud * 0.0015})` }}>
        <Scene3D shots={shots} background="#0B1B2B">
          {maps ? (
            <Relief
              maps={maps}
              world={{
                time, eye, exaggeration, west: level, east: eastLevel, door, broken: 0,
                front: time < dive ? 0 : motionAt(time, { from: 0.3, to: 3, at: dive + 0.6, duration: 2.6 }),
                stream: 0.62 * motionAt(time, { from: 0, to: 1, at: dive + 0.5, duration: 0.6 }) * (1 - motionAt(time, { from: 0, to: 1, at: shut - 0.6, duration: 0.5 })),
                dusk: time < west ? motionAt(time, { from: 0, to: 0.75, at: five, duration: 2.4 }) : 0.85,
                vapour: time < high || time > dive + 1 ? 0 : motionAt(time, { from: 0, to: 1, at: high + 1.6, duration: 1.2 }),
                rivers: time < high || time > dive + 0.9 ? 0 : motionAt(time, { from: 0, to: 1.15, at: rivers - 0.35, duration: 1 }),
              }}
            />
          ) : null}
        </Scene3D>
      </div>
      <Frame>
        <svg width={frame.width} height={frame.height} style={{ position: "absolute", opacity: gap }}>
          <line x1={spain.x} y1={spain.y} x2={morocco.x} y2={morocco.y} stroke="#FFFFFF" strokeWidth={5} strokeDasharray="2 14" strokeLinecap="round" />
          {[spain, morocco].map(({ x, y }) => <circle key={x} cx={x} cy={y} r={9} fill="#FFFFFF" />)}
        </svg>
        <Figure value="14" unit="km" note="Strait of Gibraltar" opacity={gap} />
        <Name {...on(-5.565, 36.07, 1200)} opacity={shown(time, -1, block + 1.3)} size={34}>SPAIN</Name>
        <Name {...on(-5.42, 35.83, 1300)} opacity={shown(time, -1, block + 1.3)} size={34}>MOROCCO</Name>
        <Name {...on(-2.9, 40.4, 900)} opacity={shown(time, high + 0.2, dive)}>SPAIN</Name>
        <Name {...on(5.4, 38.4, 0)} opacity={shown(time, high + 0.4, back)} size={34}>MEDITERRANEAN</Name>
        <Figure value="5.5" unit="million" note="years ago" opacity={shown(time, five, west)} />
        <Figure value={`−${Math.round(-eastLevel / 10) * 10}`} unit="m" note="sea level" opacity={shown(time, sank, 25)} />
        <Name {...on(14.99, 37.75, 3300)} opacity={shown(time, east + 0.3, 25)} line={60}>MOUNT ETNA</Name>
        <Source opacity={shown(time, sank, 25)}>{"Today's sea floor. Heights exaggerated."}</Source>
        <Spoken gold={["fourteen", "disappears", "shut", "sank"]} />
      </Frame>
      <Ambience src={asset("sea.wav")} seconds={high + 0.8} volume={0.26} fade={0.8} />
      <Sound src={asset("rock.wav")} at={block - 0.1} volume={0.4} />
      <Ambience src={asset("sea.wav")} at={dive + 0.8} seconds={shut - dive - 0.6} volume={0.26} fade={1.2} />
      <Sound src={asset("rock.wav")} at={shut - 0.55} volume={0.5} rate={0.85} />
    </>
  );
};
