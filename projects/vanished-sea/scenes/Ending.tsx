import { Ambience, asset, motionAt, Scene3D, Sound, useClock, useCue, useFormat, useStyle, viewAt, type Shot3D } from "@motionstudio/engine";
import { HIGH } from "./Flood";
import { OPENING } from "./Gap";
import { Figure, Frame, Name, placeInFrame, shown, Spoken } from "./Overlay";
import { Relief, useMaps } from "./Relief";

const END = 12;

/** Back to the gap of the first shot. This time we know what it holds back. */
export const Ending = () => {
  const { time } = useClock();
  const frame = useFormat();
  const maps = useMaps();
  const { type } = useStyle();
  const gap = useCue("gap");
  const africa = useCue("but africa");
  const closer = useCue("closer");
  const one = useCue("and one day");
  const shut = useCue("shut");

  const shots: Shot3D[] = [
    { ...HIGH, at: 0 },
    { ...OPENING, at: 3.3 },
    { at: END, position: [-0.62, 0.3, 0.1], target: [0.2, 0.03, 0], fov: 42, ease: "linear" },
  ];
  const eye = viewAt(time, shots).position;
  const exaggeration = motionAt(time, { from: 13, to: 5, at: 0, duration: 3.1 });
  const on = (lon: number, lat: number, metres: number) => placeInFrame(time, shots, eye, exaggeration, lon, lat, metres, frame);
  const [spain, morocco] = [on(-5.61, 36, 0), on(-5.48, 35.905, 0)];
  const line = shown(time, gap, shut - 0.1);
  const thud = Math.max(0, 1 - Math.abs(time - shut - 0.16) / 0.4) * 6;
  const title = motionAt(time, { from: 0, to: 1, at: shut + 1.15, duration: 0.8 });
  return (
    <>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${Math.sin(time * 91) * thud}px, ${Math.cos(time * 77) * thud}px) scale(${1 + thud * 0.0015})` }}>
        <Scene3D shots={shots} background="#0B1B2B">
          {maps ? (
            <Relief
              maps={maps}
              world={{
                time, eye, exaggeration, broken: 0, front: 0, stream: 0, east: 0,
                west: motionAt(time, { from: 0, to: -420, at: shut + 0.4, duration: 3.2, ease: "enter" }),
                door: motionAt(time, { from: 0, to: 1, at: shut - 0.5, duration: 0.66, ease: "fall" }),
                dusk: motionAt(time, { from: 0, to: 0.85, at: africa - 0.2, duration: 4 }),
              }}
            />
          ) : null}
        </Scene3D>
      </div>
      <Frame>
        <svg width={frame.width} height={frame.height} style={{ position: "absolute", opacity: line }}>
          <line x1={spain.x} y1={spain.y} x2={morocco.x} y2={morocco.y} stroke="#FFFFFF" strokeWidth={5} strokeDasharray="2 14" strokeLinecap="round" />
          {[spain, morocco].map(({ x, y }) => <circle key={x} cx={x} cy={y} r={9} fill="#FFFFFF" />)}
        </svg>
        <Name {...on(-5.565, 36.07, 1200)} opacity={shown(time, gap, one + 1)} size={34}>SPAIN</Name>
        <Name {...on(-5.42, 35.83, 1300)} opacity={shown(time, gap, one + 1)} size={34}>MOROCCO</Name>
        <Figure value="14" unit="km" note="all that keeps it full" opacity={shown(time, gap, africa - 0.1)} />
        <Figure value="4–5" unit="mm" note="closer every year" opacity={shown(time, closer - 0.5, one + 0.7)} />
        <Spoken gold={["gap", "closer", "shut"]} />
        <div style={{ position: "absolute", inset: 0, background: "#04080D", opacity: title * 0.5 }} />
        <div style={{ position: "absolute", left: 80, right: 80, top: 700, textAlign: "center", opacity: title, transform: `translateY(${(1 - title) * 18}px)`, color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 132, lineHeight: 1, letterSpacing: "-0.035em", textShadow: "0 4px 40px rgba(0,8,16,0.7)" }}>
          The Sea That Vanished
        </div>
        <div style={{ position: "absolute", inset: 0, background: "#04080D", opacity: motionAt(time, { from: 0, to: 1, at: END - 0.75, duration: 0.7, ease: "linear" }) }} />
      </Frame>
      <Ambience src={asset("sea.wav")} at={1.8} seconds={END - 1.8} volume={0.26} fade={1.6} />
      <Sound src={asset("rock.wav")} at={shut - 0.3} volume={0.5} rate={0.9} />
    </>
  );
};
