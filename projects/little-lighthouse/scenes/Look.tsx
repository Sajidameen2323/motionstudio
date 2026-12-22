import { Camera, Environment, keyframesAt, motionAt, Sound, Stage, useClock, useCue, type Beat } from "@motionstudio/engine";
import { Beam, BOAT, coast, Eyes, Glow, HOUSE, IslaBoat, LAMP, Lighthouse } from "../parts";

export const Look = () => {
  const { time } = useClock();
  const opened = useCue("opened");
  const hard = useCue("hard");
  const there = useCue("there");
  const [first, second] = [hard - 1.25, hard - 0.6];
  const boat = useCue("boat");
  const eyes = motionAt(time, { from: 0, to: 1.2, at: opened, duration: 0.4 });
  // Two tries, then it burns.
  const lamp = keyframesAt(time, [
    { at: first - 0.1, value: 0 }, { at: first, value: 0.5 }, { at: first + 0.16, value: 0.05 }, { at: second - 0.1, value: 0.05 }, { at: second, value: 0.65 }, { at: second + 0.2, value: 0.1 }, { at: hard - 0.05, value: 0.1 }, { at: hard + 0.2, value: 1 },
  ]);
  const dark = 0.78 - 0.54 * lamp;
  const seek = motionAt(time, { from: 0, to: 1, at: hard + 0.5, duration: boat - hard - 0.4, ease: "glide" });
  const found = motionAt(time, { from: 0, to: 1, at: boat, duration: 0.5 });
  const to = [LAMP.x + 620 + (BOAT.x - 430 - LAMP.x + 100) * seek, 1000 - 120 * seek - 260 * Math.sin(seek * Math.PI)] as const;
  const acting: Beat[] = [
    { at: 0, expression: "worried", look: "left", gesture: "relaxed" }, { at: boat + 0.1, expression: "surprised", look: "up-left", gesture: "startle" },
    { at: boat + 1, expression: "delighted", gesture: "cheer" }, { at: boat + 1.9, action: "wave" },
  ];
  const close = { x: BOAT.x - 60, y: 650, zoom: 1.75 };
  return (
    <>
      <Camera shots={[{ at: 0, x: HOUSE.x + 170, y: 470, zoom: 1.75 }, { at: there - 0.5, x: HOUSE.x + 170, y: 470, zoom: 1.75 }, { at: boat + 0.5, ...close }]}>
        <Stage>
          <Environment place={coast({ night: 1, storm: 0.75, stars: 0 })} time="night" weather="rain" light={false}>
            <Lighthouse left={eyes} right={eyes} look={[0.9, 0.35]} mood={lamp > 0.9 ? 0.3 : -0.6} lamp={lamp} night={1} shiver={time < hard ? 1 : 0} />
            <IslaBoat rock={0.7} acting={acting} />
          </Environment>
          {/* The dark lies over everything but the light. */}
          <rect x={-1700} y={-1400} width={5400} height={4200} fill="#070A1A" opacity={dark * (1 - 0.75 * found)} />
          <Beam to={to} width={170 + 110 * found} strength={lamp * (0.95 - 0.35 * found)} />
          <Glow x={LAMP.x} y={LAMP.y} r={300} strength={lamp} />
          {eyes > 0.12 ? <Eyes left={eyes} right={eyes} look={[0.9, 0.35]} /> : null}
          {/* In the light she is in full colour, not behind the dark and the beam. */}
          {found > 0 ? <g opacity={found}><IslaBoat rock={0.7} acting={acting} /></g> : null}
        </Stage>
      </Camera>
      <Sound name="tick" at={first} volume={0.4} /><Sound name="tick" at={second} volume={0.45} />
      <Sound name="chime" at={hard + 0.1} volume={0.5} rate={0.8} />
    </>
  );
};
