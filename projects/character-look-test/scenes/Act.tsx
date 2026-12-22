import {
  Burst, keyframesAt, oscillate, Sound, squashStretch, Stage, useClock, useStyle, velocityAt,
} from "@motionstudio/engine";
import { Juno } from "../juno/Juno";
import { neutral, poseAt, poses, type Key, type Pose } from "../juno/pose";

const GROUND = 950;
const X = 800;
const SCALE = 0.98;
const RADIUS = 50;
const HIT = 2.5;
const LAND = 7.15;

const look = (changes: Partial<Pose>): Pose => ({ ...neutral, ...changes });
const crouch = look({
  bodyY: 34, squash: -0.07, lean: 4, headTilt: -2, turn: 0.4, nod: 0.5, lookX: 0.5, lookY: 0.2, lidL: 0.8, lidR: 0.8, cheek: 0.6,
  browL: 6, browR: 6, mouthWidth: 46, smile: 1, handL: { x: -190, y: -170 }, handR: { x: 190, y: -170 }, shapeL: "fist", shapeR: "fist",
});
const air: Pose = { ...poses.delighted, y: -135, squash: 0.06, footL: { x: -88, y: -16 }, footR: { x: 80, y: -34 } };

const story: Key[] = [
  { at: 0, pose: neutral },
  { at: 0.55, pose: neutral },
  { at: 0.85, pose: look({ turn: -0.75, headTilt: -4, lookX: -0.8, browL: 8, browR: 4, smile: 0.1, mouthWidth: 30 }) },
  { at: 1.45, pose: look({ turn: -0.75, headTilt: -5, lookX: -0.85, browL: 10, browR: 4, smile: 0.1, mouthWidth: 30 }) },
  // Something overhead. Too late.
  { at: 1.85, pose: look({ turn: 0.05, headTilt: 3, nod: -1, lookX: 0, lookY: -0.95, lidL: 1.1, lidR: 1.1, browL: 22, browR: 24, browAngle: -4, mouthWidth: 18, mouthOpen: 9, smile: 0 }) },
  { at: HIT, pose: look({ turn: 0.05, headTilt: 4, nod: -1.1, lookX: 0, lookY: -0.95, lidL: 1.25, lidR: 1.25, browL: 30, browR: 30, browAngle: -8, mouthWidth: 18, mouthOpen: 16, smile: -0.1, handL: { x: -165, y: -200 }, handR: { x: 165, y: -200 } }) },
  { at: HIT + 0.08, ease: "enter", pose: look({ squash: -0.24, bodyY: 26, headTilt: -5, turn: 0, nod: 0.9, lidL: 0.05, lidR: 0.05, browL: -16, browR: -16, browAngle: 12, mouthWidth: 44, smile: -0.7, handL: { x: -200, y: -235 }, handR: { x: 200, y: -235 }, shapeL: "open", shapeR: "open" }) },
  { at: HIT + 0.3, ease: "enter", pose: { ...poses.startled, squash: 0.1, headTilt: 6, lookY: -0.2 } },
  { at: HIT + 0.85, ease: "settle", pose: { ...poses.startled, headTilt: -3 } },
  // Feels the bump while the ball comes to rest.
  { at: 3.85, pose: look({ lean: -3, headTilt: -11, turn: -0.25, nod: 0.25, lidL: 0.08, lidR: 0.6, cheek: 0.3, lookX: -0.2, browL: -10, browR: 8, browAngle: 9, mouthWidth: 34, smile: -0.5, mouthShift: -6, handL: { x: -196, y: -448 } }) },
  { at: 4.5, pose: look({ lean: -3, headTilt: -12, turn: -0.2, nod: 0.25, lidL: 0.08, lidR: 0.6, cheek: 0.3, lookX: -0.1, browL: -10, browR: 8, browAngle: 9, mouthWidth: 34, smile: -0.5, mouthShift: -6, handL: { x: -190, y: -440 } }) },
  { at: 4.95, pose: { ...poses.suspicious, lookY: 0.5 } },
  { at: 5.85, pose: { ...poses.suspicious, lookY: 0.5, lean: 8, headTilt: 9 } },
  { at: 6.15, ease: "snap", pose: look({ turn: 0.6, headTilt: -3, lookX: 0.7, lookY: 0.4, lidL: 1.15, lidR: 1.15, browL: 24, browR: 24, browAngle: -4, mouthWidth: 40, mouthOpen: 14, smile: 0.9, handR: { x: 165, y: -230 }, shapeL: "open", shapeR: "open" }) },
  { at: 6.5, pose: crouch },
  { at: 6.82, ease: "enter", pose: air },
  { at: LAND, ease: "fall", pose: { ...air, y: 0, footL: neutral.footL, footR: neutral.footR } },
  { at: LAND + 0.1, ease: "enter", pose: { ...poses.delighted, squash: -0.16, bodyY: 30, handL: { x: -215, y: -330 }, handR: { x: 215, y: -340 } } },
  { at: LAND + 0.6, ease: "settle", pose: { ...poses.delighted, turn: 0.35 } },
];

const blinks = [0.35, 0.7, 1.62, 5.35, 8.35];

const ballX = (t: number) =>
  keyframesAt(t, [
    { at: HIT + 0.08, value: X + 10 },
    { at: HIT + 0.32, value: X + 190, ease: "linear" },
    { at: HIT + 0.8, value: X + 420, ease: "linear" },
    { at: HIT + 1.75, value: X + 560, ease: "enter" },
  ]);
const up = (t: number) => 1 - (1 - t) ** 2;
const REST = GROUND - RADIUS;
const TOP = GROUND - 735 * SCALE - RADIUS + 26;
const ballY = (t: number) =>
  keyframesAt(t, [
    { at: HIT - 0.42, value: -120 },
    { at: HIT, value: TOP, ease: "fall" },
    // Rides the squash down before it is thrown off.
    { at: HIT + 0.08, value: TOP + 245, ease: "enter" },
    { at: HIT + 0.32, value: TOP - 140, ease: up },
    { at: HIT + 0.8, value: REST, ease: "fall" },
    { at: HIT + 1.02, value: REST - 150, ease: up },
    { at: HIT + 1.24, value: REST, ease: "fall" },
    { at: HIT + 1.36, value: REST - 46, ease: up },
    { at: HIT + 1.48, value: REST, ease: "fall" },
    // The landing makes it jump too.
    { at: LAND, value: REST },
    { at: LAND + 0.17, value: REST - 95, ease: up },
    { at: LAND + 0.34, value: REST, ease: "fall" },
  ]);

export const Act = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const breath = (t: number) => oscillate(t, { period: 2.6 });
  const at = (t: number): Pose => {
    const pose = poseAt(t, story);
    return { ...pose, bodyY: pose.bodyY + breath(t) * 3, headTilt: pose.headTilt + breath(t - 0.15) * 0.8 };
  };
  const now = at(time);
  const lid = Math.min(...blinks.map((b) => keyframesAt(time, [{ at: b - 0.07, value: 1 }, { at: b, value: 0 }, { at: b + 0.12, value: 1 }])));
  const pose = { ...now, lidL: now.lidL * lid, lidR: now.lidR * lid };
  // Hair follows the head a moment later, then swings past it.
  const headAt = (t: number) => { const p = at(t); return p.lean * 1.5 + p.headTilt + p.turn * 12; };
  const lag = Math.max(-16, Math.min(16, velocityAt(headAt, time - 0.07) * 0.09));
  const since = time - HIT;
  const wobble = since > 0 ? Math.sin(since * 17) * 9 * Math.exp(-since * 3.2) : 0;
  const press = keyframesAt(time, [{ at: HIT, value: 0 }, { at: HIT + 0.06, value: 1, ease: "enter" }, { at: HIT + 0.2, value: -0.35 }, { at: HIT + 0.8, value: 0, ease: "settle" }])
    + velocityAt((t) => at(t).y, time) / 9000;
  const speed = velocityAt(ballY, time);
  const { scaleX, scaleY } = squashStretch(Math.min(0.2, Math.abs(speed) / 12000));
  const height = Math.max(0, -now.y);
  const ballHeight = Math.min(1, Math.max(0, (REST - ballY(time)) / 700));
  return (
    <Stage>
      <rect x={-50} y={GROUND - 60} width={2020} height={300} fill="#FFC21F" />
      <ellipse cx={X} cy={GROUND} rx={135 * (1 - height / 600)} ry={15 * (1 - height / 600)} fill={palette.ink} opacity={0.18} />
      <ellipse cx={ballX(time)} cy={GROUND} rx={52 * (1 - ballHeight * 0.7)} ry={9 * (1 - ballHeight * 0.7)} fill={palette.ink} opacity={time > HIT + 0.3 ? 0.18 * (1 - ballHeight) : 0} />
      <Burst x={X + 10} y={TOP + 40} at={HIT} radius={230} color={palette.ink} duration={0.45} />
      <g transform={`translate(${X} ${GROUND}) scale(${SCALE})`}><Juno pose={pose} hair={lag + wobble} press={press} /></g>
      <g transform={`translate(${ballX(time)} ${ballY(time)}) scale(${scaleX} ${scaleY})`}>
        <g transform={`rotate(${(ballX(time) - X) * 0.9})`}>
          <circle r={RADIUS} fill={palette.series[3]} stroke={palette.ink} strokeWidth={9} />
          <path d={`M ${-RADIUS + 6} -12 Q 0 12 ${RADIUS - 6} -12`} fill="none" stroke={palette.surface} strokeWidth={12} />
        </g>
      </g>
      <Sound name="pop" at={HIT} volume={0.8} rate={0.7} />
      <Sound name="thud" at={HIT + 0.01} volume={0.5} rate={1.5} />
      <Sound name="thud" at={HIT + 0.8} volume={0.35} rate={1.9} />
      <Sound name="thud" at={HIT + 1.24} volume={0.2} rate={2.1} />
      <Sound name="tick" at={6.0} volume={0.3} />
      <Sound name="chime" at={6.1} volume={0.25} />
      <Sound name="whoosh" at={6.68} volume={0.4} rate={1.2} />
      <Sound name="thud" at={LAND} volume={0.6} />
    </Stage>
  );
};
