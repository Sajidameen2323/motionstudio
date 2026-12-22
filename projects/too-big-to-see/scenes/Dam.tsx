import { Ambience, asset, motionAt, Scene3D, Sound, useClock, useCue, useFormat } from "@motionstudio/engine";
import { Field } from "./Field";
import { Foot } from "./Foot";
import { BREAK, LAKE } from "./iceShader";
import { Label } from "./Label";
import { Painted } from "./Painted";
import { frameOne } from "./sandView";
import { Section } from "./Section";
import { Spoken } from "./Spoken";
import { VALLEY } from "./valleyShader";

const VALLEY_MAPS = { uLand: { file: "valley.bin", size: [700, 800] }, uFlow: { file: "flood.png" }, uCame: { file: "arrival.bin", size: [350, 400] } } as const;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** The wall cracks for this long, in seconds, then goes, at this speed. About one second later the spray covers the lens, and hides the cut. */
const GOES = 0.36;
const SLOW = 0.72;

/** The lake, the ice that holds it, the moment it lets go, and what the water leaves behind. */
export const Dam = () => {
  const { width, height } = useFormat();
  const { time } = useClock();
  const cues = { behind: useCue("Behind"), but: useCue("But"), floats: useCue("floats"), lifted: useCue("lifted"), and: useCue("And the"), days: useCue("days"), deep: useCue("deep"), hundred: useCue("hundred"), rose: useCue("a lake"), age: useCue("ice age"), idaho: useCue("Idaho") };
  const cut = { section: cues.behind - 0.06, foot: cues.floats + 0.62, wall: cues.lifted + 0.98, above: cues.lifted + 0.98 + GOES + 1.02 / SLOW, bare: cues.days + 0.4 };
  let picture;
  if (time < cut.section) {
    const k = time / cut.section;
    const near = 1 - (1 - k) ** 1.7;
    const up = motionAt(time, { from: 0, to: 1, at: 0, duration: 0.95, ease: "move" });
    picture = (
      <>
        <Painted
          fragment={LAKE} time={time} camera={{ eye: [mix(-26, -4, near), mix(-640, -262, near), mix(1.2, 5, up)], look: [2, 0, mix(34, 47, near)], fov: 50 }}
          values={{ uBreak: -1, uHigh: 118, uWide: 92, uMist: 2300, uFlash: 0, uLens: 1.16 - 2.7 * up, uDrops: motionAt(time, { from: 1, to: 0, at: 0.55, duration: 1.3, ease: "enter" }) }}
        />
        <Label at={cues.age - 0.05} until={cut.section} title="Northern Idaho" note="between 20,000 and 14,000 years ago" />
      </>
    );
  } else if (time < cut.foot) picture = <Section time={time} cues={cues} from={cut.section} ends={cut.foot} />;
  else if (time < cut.wall) picture = <Foot time={time - cut.foot} opens={cues.lifted - cut.foot} ends={cut.wall - cut.foot} />;
  else if (time < cut.above) {
    // First the cracks run, for a third of a second. Then it goes.
    const late = time - cut.wall;
    const t = Math.max(0, late - GOES) * SLOW;
    const shake = 0.9 * Math.exp(-late * 6) + (late > GOES ? 1.6 + 5.4 * Math.exp(-t * 3) : 0);
    picture = (
      <Painted
        fragment={BREAK} time={time}
        camera={{ eye: [6 + shake * Math.sin(t * 61), mix(-330, -318, t), 24 + shake * Math.sin(t * 47 + 1)], look: [8 + shake * 0.6 * Math.sin(t * 53), 0, 66 + shake * Math.sin(t * 71)], fov: 54 }}
        values={{ uBreak: t, uCrack: Math.min(1, late / GOES) ** 0.7, uHigh: 150, uWide: 128, uMist: 2600, uFlash: 0.55 * Math.exp(-late * 26), uLens: -9, uDrops: 0 }}
      />
    );
  } else if (time < cut.bare) {
    const k = (time - cut.above) / (cut.bare - cut.above);
    picture = (
      <>
        <Painted
          fragment={VALLEY} time={time} maps={VALLEY_MAPS} values={{ uWhen: 1.5 + 19 * k }}
          camera={{ eye: [mix(4700, 4500, k), mix(-900, -2900, k), mix(9800, 9200, k)], look: [mix(4600, 4300, k), mix(9900, 7300, k), 0], fov: 44 }}
        />
        <Label at={cut.above + 0.1} until={cut.bare} title="about 2,500 km³ of water" note={<>The whole lake, an estimate. O’Connor and others, 2020<br />Real land, simulated water: Camas Prairie, Montana</>} />
      </>
    );
  } else {
    const t = time - cut.bare;
    const view = frameOne(time);
    picture = <Scene3D background="#0B0C0D"><Field width={width} height={height} view={{ ...view, truck: { ...view.truck, x: -9e4, y: 0 }, flood: 46 - 62 * motionAt(t, { from: 0, to: 1, at: 0, duration: 1.75, ease: "move" }) }} /></Scene3D>;
  }
  return (
    <>
      {picture}
      <Sound src={asset("groan.wav")} at={cues.floats + 0.62} volume={0.4} />
      <Sound src={asset("drop.wav")} at={cues.lifted - 0.78} volume={0.3} />
      <Sound src={asset("crack.wav")} at={cues.lifted} volume={0.17} />
      {/* The cracks run, then all of it goes. */}
      <Sound src={asset("crack.wav")} at={cut.wall} volume={0.6} />
      <Sound src={asset("crack.wav")} at={cut.wall + 0.13} volume={0.5} rate={1.2} />
      <Sound src={asset("crack.wav")} at={cut.wall + 0.24} volume={0.65} rate={0.85} />
      <Sound src={asset("break.wav")} at={cut.wall + 0.34} volume={0.5} />
      <Ambience src={asset("flood.wav")} at={cut.wall + 0.3} seconds={cut.bare + 1.3 - cut.wall - 0.3} volume={0.75} duckTo={0.15} fade={0.4} />
      <Spoken />
    </>
  );
};
