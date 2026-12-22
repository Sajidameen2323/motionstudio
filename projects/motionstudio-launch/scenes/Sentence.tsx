import { Backdrop, motionAt, Scene3D, Solid, Sound, squashStretch, Text3D, useClock, useStyle, type Shot3D } from "@motionstudio/engine";

const LINES = ["a cat who", "runs a bakery"];
const KEY = 0.1;
const LAND = [3, 3.5];
const UP = 2.1;
const shots: Shot3D[] = [
  { at: 0, position: [0, 3.2, 11], target: [0, 3.2, 0] }, { at: 2.6, position: [0, 3.2, 11], target: [0, 3.2, 0] },
  { at: 3.25, position: [-3, 2.2, 11.2], target: [-0.5, 1.05, 0] }, { at: 4.5, position: [-3.8, 2.2, 10.8], target: [-0.6, 1.05, 0], ease: "linear" },
];

/** Typed as plain letters. Then the words get weight: they drop, the lower line first, and are solid. */
export const Sentence = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const typed = Math.floor((time - 0.25) / KEY);
  const cursor = time < 2.6 && (typed < 22 || time % 0.5 < 0.28);
  const colors = [palette.accent, palette.series[2]];
  return (
    <>
      <Backdrop pattern="spot" />
      <Scene3D shots={shots} floor={0} shadow={time > 2.6 ? 0.3 : 0}>
        {LINES.map((line, i) => {
          const before = i === 0 ? 0 : (LINES[0]?.length ?? 0);
          const text = line.slice(0, Math.max(0, typed - before)).trimEnd();
          if (text === "") return null;
          const land = LAND[1 - i] ?? 0;
          const rest = i === 0 ? 1.28 : 0;
          const y = motionAt(time, { from: rest + UP + (i === 0 ? 0.35 : 0), to: rest, at: land - 0.32, duration: 0.32, ease: "fall" });
          const solid = time >= land;
          const { scaleX, scaleY } = squashStretch(solid ? -0.22 * Math.exp(-(time - land) * 8) * Math.cos((time - land) * 22) : 0);
          return (
            <group key={line} position={[-5.05, y, 0]} scale={[scaleX, scaleY, 1]}>
              <Text3D size={0.86} align="left" depth={solid ? 0.6 : 0.03} bevel={solid ? 0.05 : 0} color={solid ? (colors[i] ?? "") : palette.ink} finish={solid ? "plastic" : "matte"}>{text}</Text3D>
            </group>
          );
        })}
        {cursor && typed < 1 ? <Solid shape="box" size={[0.09, 1.1, 0.05]} position={[-4.95, 4.1, 0]} color={palette.accent} finish="matte" /> : null}
      </Scene3D>
      {Array.from({ length: 22 }, (_, i) => (i === 1 || i === 5 || i === 13 || i === 15 ? null : <Sound key={i} name="tick" at={0.25 + (i + 1) * KEY} volume={0.28} rate={1 + ((i * 7) % 5) * 0.06} />))}
      {LAND.map((at, i) => <Sound key={at} name="thud" at={at} volume={0.8} rate={0.9 + i * 0.15} />)}
    </>
  );
};
