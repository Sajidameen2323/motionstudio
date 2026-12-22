import { Camera, createRandom, Environment, motionAt, oscillate, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { Beam, Boat, BOAT, coast, Glow, IslaBoat, LAMP, Lighthouse } from "../parts";

const rng = createRandom("fleet");
/** Rows of boats on the sheets of water, from near to far. */
const ROWS = [
  { depth: 1, y: 872, size: 0.62, count: 5, from: 960, to: 2900 },
  { depth: 0.85, y: 768, size: 0.44, count: 8, from: 760, to: 2900 },
  { depth: 0.65, y: 688, size: 0.28, count: 12, from: 620, to: 2700 },
  { depth: 0.45, y: 630, size: 0.16, count: 18, from: 560, to: 2500 },
];
const HULLS = ["#C9553F", "#3F8E9C", "#D99A3D", "#7C5A86"];

export const NotEmpty = () => {
  const { time } = useClock();
  const people = useCue("people");
  const him = useCue("him");
  const pull = people - 0.2;
  const boats = (depth: number) =>
    ROWS.filter((row) => row.depth === depth).flatMap(({ y, size, count, from, to }) => Array.from({ length: count }, (_, i) => {
      const key = `${depth} ${i}`;
      const x = from + ((i + rng.range(`x${key}`, 0.15, 0.85)) / count) * (to - from);
      if (depth === 1 && Math.abs(x - BOAT.x) < 280) return null;
      const lit = motionAt(time, { from: 0, to: 1, at: people + (1 - depth) * 4.2 + rng.range(`t${key}`, 0, 0.7), duration: 0.4 });
      return (
        <g key={key} transform={`translate(${x} ${y + oscillate(time, { period: 3 + rng.range(`p${key}`, 0, 1), amplitude: 8 * size, phase: rng.range(`f${key}`, 0, 1) })}) scale(${size * (i % 2 ? -1 : 1)} ${size})`} opacity={0.25 + 0.75 * lit}>
          <Boat lit={lit} glow={1.15} color={HULLS[i % HULLS.length] ?? "#C9553F"} />
        </g>
      );
    }));
  return (
    <>
      <Camera shots={[{ at: 0, x: 1010, y: 535, zoom: 1.2 }, { at: pull, x: 1010, y: 535, zoom: 1.2 }, { at: 11.2, x: 1360, y: 440, zoom: 0.8 }]}>
        <Stage>
          <Environment place={coast({ night: 1, stars: motionAt(time, { from: 0, to: 1, at: 1, duration: 3 }), between: boats })} time="night" light={false}>
            <Glow x={LAMP.x} y={LAMP.y} r={320} strength={1} />
            <Beam to={[BOAT.x + 500, 860]} width={210} strength={0.7} />
            <Lighthouse left={1} right={1} look={[0.9, 0.15]} mood={motionAt(time, { from: 0.35, to: 1, at: him, duration: 0.6 })} lamp={1} night={1} />
            <IslaBoat rock={0.1} acting={[{ at: 0, expression: "happy", look: "left", gesture: "relaxed" }, { at: 0.6, action: "wave" }, { at: people, look: "right" }, { at: him, look: "left", expression: "delighted" }]} />
          </Environment>
        </Stage>
      </Camera>
      {ROWS.map(({ depth }, i) => <Sound key={depth} name="pop" at={people + (1 - depth) * 4.2 + 0.2} volume={0.22} rate={0.9 + i * 0.15} />)}
      <Sound name="chime" at={him} volume={0.3} rate={0.75} />
    </>
  );
};
