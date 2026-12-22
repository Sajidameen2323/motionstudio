import { createRandom, motionAt, oscillate, Sound, Stage, Text, useClock, useCue } from "@motionstudio/engine";
import { Bathtub, FLOOR, INK, SALT, Source, waterPath } from "../parts";

const EARTH = { x: 540, y: 745, r: 205 };
const rng = createRandom("sea-floor");

/** The Earth is tipped like a jug until only the dry sea floor is left. */
export const Tub = () => {
  const { time } = useClock();
  const pour = useCue("fits") - 0.2;
  const seconds = 2;
  const tip = motionAt(time, { from: 0, to: 52, at: pour - 0.45, duration: 0.6, ease: "anticipate" }) - motionAt(time, { from: 0, to: 44, at: pour + seconds, duration: 0.6 });
  const run = motionAt(time, { from: 0, to: 1, at: pour, duration: seconds, ease: "linear" });
  const flow = time > pour && time < pour + seconds + 0.15;
  const [top, end] = [motionAt(time, { from: 0, to: 1, at: pour + seconds - 0.1, duration: 0.25, ease: "linear" }), motionAt(time, { from: 0, to: 1, at: pour, duration: 0.25, ease: "fall" })];
  const lip = { x: EARTH.x + 150, y: EARTH.y + 152 };
  const landing = 1268 - 232 * run;
  return (
    <>
      <Stage>
        <rect y={1300} width={1080} height={640} fill={FLOOR} />
        {flow ? <path d={`M ${lip.x} ${lip.y + (landing - lip.y) * top} L ${lip.x + 8} ${lip.y + (landing - lip.y) * end}`} stroke={SALT} strokeWidth={44 + oscillate(time, { period: 0.35, amplitude: 4 })} strokeLinecap="round" /> : null}
        <g transform={`translate(540 1330)`}><Bathtub id="first-tub" level={run} /></g>
        <g transform={`translate(${EARTH.x} ${EARTH.y})`}>
          <clipPath id="globe"><circle r={EARTH.r} /></clipPath>
          <g clipPath="url(#globe)">
            <rect x={-230} y={-230} width={460} height={460} fill="#D9B38C" />
            <g transform={`rotate(${tip})`}>
              {Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={rng.range(`x${i}`, -200, 200)} cy={rng.range(`y${i}`, -200, 200)} rx={rng.range(`r${i}`, 10, 34)} ry={9} fill="#C79E76" />)}
            </g>
            <path transform={`translate(0 ${-232 + run * 470})`} d={waterPath(time, 480, 520, 8)} fill={SALT} />
            <g transform={`rotate(${tip})`} fill="#0F9178">
              <path d="M -190 -130 Q -120 -190 -50 -160 Q -20 -120 -62 -84 Q -90 -50 -70 -22 Q -20 0 -30 52 Q -56 120 -78 130 Q -96 80 -110 30 Q -140 -20 -150 -60 Q -200 -80 -190 -130 Z" />
              <path d="M 30 -120 Q 70 -170 150 -140 Q 220 -90 200 -40 Q 160 -30 150 10 Q 140 80 100 110 Q 66 70 60 20 Q 10 0 20 -50 Q 40 -80 30 -120 Z" />
              <ellipse cx={150} cy={118} rx={34} ry={20} />
            </g>
          </g>
          <circle r={EARTH.r} fill="none" stroke={INK} strokeWidth={9} />
        </g>
      </Stage>
      <Source />
      <Text y={398} size={112} by="all" at={-1} emphasis={["All"]}>{"All the water\non Earth"}</Text>
      <Sound name="whoosh" at={pour + 0.2} volume={0.4} rate={0.6} />
    </>
  );
};
