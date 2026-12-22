import {
  bakePhysics, Camera, Character, Environment, MotionBlur, Particles, Physical, Sound, Stage, useClock, useNarration, type PhysicsBody,
} from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { marcus } from "../../../cast/marcus";

const FLOOR = 980;
const BOX = 112;
const boxes = Array.from({ length: 5 }, (_, i): PhysicsBody => ({
  id: `box-${i}`, shape: { box: [BOX, BOX] }, x: 1090 + (i % 2) * 9, y: FLOOR - BOX * (i + 0.5), density: 0.15, friction: 0.45,
}));
/** Where Dave holds it. */
const HELD = { x: 655, y: 452 };
const fall = bakePhysics({
  seconds: 5,
  bodies: [
    { id: "floor", shape: { box: [6000, 200] }, x: 960, y: FLOOR + 100, fixed: true },
    { id: "saturn", shape: { circle: 70 }, ...HELD, vx: 640, vy: -320, spin: 120, density: 5, bounce: 0.45 },
    // Marcus does not move aside.
    { id: "marcus", shape: { box: [60, 700] }, x: 1600, y: FLOOR - 350, fixed: true, bounce: 0.1 },
    ...boxes,
  ],
});
const impacts = fall.impacts(420);
const landing = impacts.find(({ bodies }) => bodies.includes("floor") && bodies.includes("saturn"));
const crash = impacts.find(({ bodies }) => bodies.includes("saturn") && bodies.some((id) => id.startsWith("box")));
/** Not more than one thud every tenth of a second. */
const thuds = impacts.filter(({ at }, i) => i === 0 || at - (impacts[i - 1]?.at ?? 0) > 0.1).slice(0, 5);

const Saturn = () => (
  <g stroke="#231A30" strokeWidth={8} strokeLinejoin="round">
    <path d="M -118 22 A 120 30 -10 0 1 118 -22" fill="none" stroke="#231A30" strokeWidth={30} strokeLinecap="round" />
    <path d="M -118 22 A 120 30 -10 0 1 118 -22" fill="none" stroke="#F3DFB0" strokeWidth={15} strokeLinecap="round" />
    <circle r={70} fill="#E8C27A" />
    <path d="M -62 -26 Q 0 -4 61 -32 M -52 44 Q 0 62 54 42" fill="none" stroke="#CDA05E" strokeWidth={10} strokeLinecap="round" />
    <path d="M -118 22 A 120 30 -10 0 0 118 -22" fill="none" stroke="#231A30" strokeWidth={30} strokeLinecap="round" />
    <path d="M -118 22 A 120 30 -10 0 0 118 -22" fill="none" stroke="#F3DFB0" strokeWidth={15} strokeLinecap="round" />
  </g>
);

const COLORS = ["#E07A4B", "#3E8E9C", "#F0B43C", "#6A5CA8", "#57A773"];

/** Dave takes an explanation literally. */
export const Test = () => {
  const { time } = useClock();
  const lines = useNarration();
  const drop = (lines[0]?.at ?? 0) + (lines[0]?.seconds ?? 0) + 0.25;
  const verdict = lines[1]?.at ?? 0;
  const answer = lines[2]?.at ?? 0;
  const hit = drop + (crash?.at ?? 1);
  const shake = [landing, crash].flatMap((impact) => (impact ? [{ at: drop + impact.at, strength: impact.speed / 110 }] : []));
  const holding = { x: 178, y: -400 };
  return (
    <Camera shots={[{ at: 0, x: 900, zoom: 1.06 }, { at: hit, x: 960, zoom: 1 }, { at: answer, x: 960, zoom: 1 }, { at: answer + 1.4, x: 1060, y: 600, zoom: 1.16 }]} shake={shake}>
      <Stage background="transparent">
        <Environment place="room" ground={FLOOR - 30}>
          <Character
            design={dave} x={500} y={FLOOR} scale={0.86} speaker="dave"
            acting={[
              { at: 0, expression: "suspicious", look: "up-right", pose: { handR: holding, shapeR: "open" } },
              { at: 0.8, expression: "inspired", look: "ahead", pose: { handR: holding, shapeR: "open" } },
              { at: drop - 0.04, expression: "neutral", look: "right", pose: { handR: { x: 240, y: -330 }, shapeR: "open" }, duration: 0.16 },
              { at: drop + 0.4, expression: "surprised", look: "down-right", pose: { handR: { x: 240, y: -330 }, shapeR: "open" } },
              { at: hit + 0.05, expression: "worried", gesture: "startle", look: "right" },
              { at: verdict - 0.2, expression: "neutral", gesture: "relaxed", look: "ahead" },
              { at: verdict + 0.5, expression: "confused", gesture: "shrug", look: "right" },
              { at: answer + 0.6, expression: "worried", gesture: "relaxed", look: "right", glasses: "down" },
            ]}
          />
          <Character
            design={marcus} x={1650} y={FLOOR} scale={0.86} speaker="marcus"
            acting={[
              { at: 0, expression: "smug", gesture: "relaxed", look: "left" },
              { at: drop + 0.1, expression: "suspicious", look: "left" },
              { at: hit + 0.1, expression: "surprised", gesture: "startle", look: "down-left" },
              { at: verdict + 0.3, expression: "bored", gesture: "hips", look: "left" },
              { at: answer - 0.1, expression: "bored", gesture: "explain", look: "left" },
              { at: answer + 1.2, expression: "smug", gesture: "to-self", look: "ahead", action: "shake" },
            ]}
          />
          {boxes.map(({ id }, i) => (
            <Physical key={id} bake={fall} id={id} at={drop}>
              <rect x={-BOX / 2} y={-BOX / 2} width={BOX} height={BOX} rx={10} fill={COLORS[i]} stroke="#231A30" strokeWidth={8} />
              <path d={`M ${-BOX / 2 + 4} -14 H ${BOX / 2 - 4} M 0 ${-BOX / 2 + 4} V -14`} stroke="#231A30" strokeWidth={6} opacity={0.4} />
            </Physical>
          ))}
          {time < drop + 1.6 && time >= drop
            ? <MotionBlur samples={8}><Physical bake={fall} id="saturn" at={drop}><Saturn /></Physical></MotionBlur>
            : <Physical bake={fall} id="saturn" at={drop}><Saturn /></Physical>}
          {landing ? <Particles kind="dust" x={landing.x} y={FLOOR - 8} at={drop + landing.at} count={24} /> : null}
          {crash ? <Particles kind="dust" x={1090} y={FLOOR - 8} at={hit + 0.35} width={260} count={36} /> : null}
        </Environment>
      </Stage>
      {thuds.map(({ at, speed }) => <Sound key={at} name="thud" at={drop + at} volume={Math.min(1, speed / 1600)} />)}
    </Camera>
  );
};
