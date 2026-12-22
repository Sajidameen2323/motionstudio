import { Burst, Camera, Character, keyframesAt, oscillate, Sound, Stage, useClock, useCue, useNarration, useStyle, type Beat } from "@motionstudio/engine";
import { adaeze } from "../../../cast/adaeze";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { marcus } from "../../../cast/marcus";
import { percival } from "../../../cast/percival";

const GROUND = 960;
const SIZE = 0.72;
const TOP = 760;
/** Where the cable meets the floor, and the socket above it. */
const FLOOR = { x: 120, y: 1000 };
const SOCKET = { x: 66, y: 640 };

const Plug = () => (
  <g stroke="#231A30" strokeWidth={9} strokeLinejoin="round" strokeLinecap="round">
    <path d="M -12 -30 V -52 M 12 -30 V -52" />
    <path d="M -26 -30 H 26 V 2 Q 22 22 0 24 Q -22 22 -26 2 Z" fill="#FFFDF7" />
  </g>
);

/** The same small disaster, met by five different people. */
export const Coffee = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const lines = useNarration();
  const start = (index: number) => lines[index]?.at ?? 0;
  const end = (index: number) => start(index) + (lines[index]?.seconds ?? 0);
  const [friday, plugged] = [useCue("friday"), useCue("plugged")];
  const hit = end(1) + 0.45;
  const lift = start(4) + 0.5;
  const power = end(4) + 0.75;
  const on = time >= power;

  const daveActs: Beat[] = [
    { at: 0, expression: "sad", gesture: "relaxed", look: "right" },
    { at: start(0) - 0.1, expression: "worried", gesture: "explain", look: "ahead" },
    { at: start(1), expression: "confused", gesture: "relaxed", look: "right" },
    { at: hit + 0.04, expression: "surprised", gesture: "startle", look: "right" },
    { at: start(2) + 0.3, expression: "confused", gesture: "relaxed", look: "right" },
    { at: start(4) + 0.3, expression: "neutral", look: "left" },
    { at: plugged + 0.3, expression: "surprised", look: "left", glasses: "down" },
    { at: power + 0.2, expression: "delighted", gesture: "cheer", look: "right", glasses: "on", action: "jump" },
    { at: start(5) + 0.4, expression: "happy", gesture: "thumbs-up", look: "right" },
  ];
  const islaActs: Beat[] = [
    { at: 0, expression: "bored", gesture: "hips", look: "left" },
    { at: start(1) - 0.2, expression: "smug", gesture: "explain", look: "left" },
    { at: hit - 0.4, expression: "angry", look: "left", pose: { handL: { x: -175, y: -440 }, shapeL: "fist", lean: 5 }, duration: 0.3 },
    { at: hit - 0.08, expression: "angry", look: "left", pose: { handL: { x: -212, y: -330 }, shapeL: "fist", lean: -7 }, duration: 0.12, ease: "fall" },
    { at: hit + 0.6, expression: "suspicious", gesture: "hips", look: "left" },
    { at: start(2) + 0.2, expression: "bored", look: "right" },
    { at: plugged + 0.2, expression: "surprised", gesture: "relaxed", look: "left" },
    { at: power + 0.5, expression: "smug", gesture: "to-self", look: "ahead" },
    { at: start(5) + 0.5, expression: "bored", gesture: "hips", look: "right" },
  ];
  const percivalActs: Beat[] = [
    { at: 0, expression: "bored", gesture: "relaxed", look: "left" },
    { at: hit + 0.05, expression: "surprised", gesture: "to-self", look: "left" },
    { at: start(2) - 0.2, expression: "smug", gesture: "to-self", look: "ahead" },
    { at: start(3) + 0.2, expression: "neutral", gesture: "relaxed", look: "right" },
    { at: friday, expression: "suspicious", look: "right" },
    { at: start(4) + 0.4, expression: "neutral", look: "left" },
    { at: start(5) - 0.2, expression: "smug", gesture: "to-self", look: "ahead" },
  ];
  const adaezeActs: Beat[] = [
    { at: 0, expression: "neutral", gesture: "relaxed", look: "left" },
    { at: hit + 0.1, expression: "worried", look: "left" },
    { at: start(3) - 0.1, expression: "delighted", gesture: "cheer", look: "ahead" },
    { at: friday - 0.1, expression: "inspired", gesture: "point-up", look: "ahead" },
    { at: friday + 0.9, expression: "smug", gesture: "thumbs-up", look: "left" },
    { at: start(4) + 0.4, expression: "neutral", gesture: "hips", look: "left" },
    { at: plugged + 0.2, expression: "surprised", look: "left" },
    { at: power + 0.3, expression: "delighted", gesture: "cheer", look: "left", action: "laugh" },
    { at: start(5) - 0.2, expression: "happy", gesture: "hips", look: "left" },
  ];
  const marcusActs: Beat[] = [
    { at: 0, expression: "smug", gesture: "relaxed", look: "right" },
    { at: start(3) + 0.5, expression: "suspicious", look: "down-left" },
    { at: start(4) - 0.15, expression: "smug", gesture: "peace", look: "right" },
    { at: lift, expression: "smug", look: "ahead", pose: { handL: { x: -205, y: -330 }, shapeL: "fist" } },
    { at: power - 0.5, expression: "smug", look: "left", pose: { handL: { x: -264, y: -290 }, shapeL: "fist" }, duration: 0.3 },
    { at: power + 0.35, expression: "happy", gesture: "peace", look: "ahead", action: "nod" },
  ];

  const jolt = time > hit && time < hit + 0.5 ? Math.sin((time - hit) * 70) * 9 * (1 - (time - hit) / 0.5) : 0;
  const held = time >= lift + 0.12 && time < power;
  // The cable hangs from the moving hand, so its lower end has to make up for that movement.
  const reach = keyframesAt(time, [{ at: power - 0.42, value: 0 }, { at: power - 0.04, value: 1, ease: "settle" }]);
  const raise = keyframesAt(time, [{ at: lift + 0.1, value: 0 }, { at: lift + 0.72, value: 1, ease: "settle" }]);
  const tail = { x: -100 + raise * 38 + reach * 138, y: 330 + raise * 240 - reach * 70 };
  const fill = keyframesAt(time, [{ at: power + 0.3, value: 0 }, { at: power + 1.8, value: 1, ease: "linear" }]);
  return (
    <Camera
      shots={[
        { at: 0.3, zoom: 1 },
        { at: start(0) - 0.2, zoom: 1.55, x: 640, y: 660, ease: "move" },
        { at: end(0), zoom: 1.55, x: 640, y: 660 },
        { at: start(1) + 0.4, zoom: 1.6, x: 985, y: 680 },
        { at: hit + 0.5, zoom: 1.6, x: 985, y: 680 },
        { at: start(2) + 0.1, zoom: 1.65, x: 1370, y: 620 },
        { at: end(2), zoom: 1.65, x: 1370, y: 620 },
        { at: start(3) + 0.35, zoom: 1.5, x: 1600, y: 620 },
        { at: end(3) + 0.1, zoom: 1.5, x: 1600, y: 620 },
        { at: start(4) + 0.5, zoom: 1.45, x: 640, y: 660 },
        { at: power - 0.1, zoom: 1.45, x: 640, y: 660 },
        { at: power + 0.8, zoom: 1 },
        { at: start(5) - 0.3, zoom: 1 },
        { at: start(5) + 0.4, zoom: 1.5, x: 1340, y: 640 },
      ]}
      shake={[{ at: hit, strength: 12 }]}
    >
      <Stage>
        <rect x={-400} y={GROUND - 70} width={2720} height={700} fill="#F7A93B" />
        <path d={`M -400 ${GROUND - 70} H 2320`} stroke={palette.ink} strokeWidth={8} />
        <g stroke={palette.ink} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round">
          <rect x={SOCKET.x - 42} y={SOCKET.y - 42} width={84} height={84} rx={16} fill="#FFFDF7" />
          <path d={`M ${SOCKET.x - 12} ${SOCKET.y - 8} V ${SOCKET.y + 8} M ${SOCKET.x + 12} ${SOCKET.y - 8} V ${SOCKET.y + 8}`} />
        </g>
        <path d={`M ${FLOOR.x} ${FLOOR.y} C 260 1030 480 985 620 1010 C 700 1020 760 990 800 940`} fill="none" stroke={palette.ink} strokeWidth={11} strokeLinecap="round" />
        {time < lift + 0.12 ? <g transform={`translate(${FLOOR.x} ${FLOOR.y}) rotate(-80) scale(${SIZE})`}><Plug /></g> : null}
        {on ? (
          <g>
            <path d={`M ${SOCKET.x} ${SOCKET.y + 14} C ${SOCKET.x - 10} 800 70 960 ${FLOOR.x} ${FLOOR.y}`} fill="none" stroke={palette.ink} strokeWidth={11} />
            <g transform={`translate(${SOCKET.x} ${SOCKET.y + 4}) scale(${SIZE})`}><path d="M -26 -26 H 26 V 2 Q 22 22 0 24 Q -22 22 -26 2 Z" fill="#FFFDF7" stroke={palette.ink} strokeWidth={9} /></g>
          </g>
        ) : null}

        <g stroke={palette.ink} strokeWidth={9} strokeLinejoin="round">
          <rect x={710} y={TOP + 20} width={230} height={GROUND - TOP - 10} rx={8} fill="#C96F3B" />
          <path d={`M 825 ${TOP + 40} V ${GROUND - 6} M 800 ${TOP + 100} V ${TOP + 126} M 850 ${TOP + 100} V ${TOP + 126}`} strokeLinecap="round" />
          <rect x={690} y={TOP} width={270} height={34} rx={12} fill="#FFFDF7" />
          <g transform={`translate(${825 + jolt} ${TOP}) rotate(${jolt * 0.3})`}>
            <path d="M -84 0 V -196 Q -84 -216 -64 -216 H 64 Q 84 -216 84 -196 V 0 H 60 V -120 H -60 V 0 Z" fill="#B23A48" />
            <rect x={-60} y={-120} width={120} height={108} fill="#3A2030" />
            <path d="M -18 -120 H 18 L 10 -98 H -10 Z" fill="#B8C4CC" />
            <path d="M -84 -6 H 84" strokeWidth={16} strokeLinecap="round" />
            <rect x={-54} y={-190} width={60} height={34} rx={8} fill={on ? "#BFF3D0" : "#3A2030"} />
            <circle cx={42} cy={-173} r={15} fill={on ? "#3DDC84" : "#6B2A35"} />
            {fill > 0 && fill < 1 ? <path d="M 0 -96 V -24" stroke="#8A4B2A" strokeWidth={8} /> : null}
            <path d="M -28 -62 H 28 L 22 -14 H -22 Z" fill="#FFFDF7" strokeWidth={7} />
            <path d={`M -24 ${-20 - fill * 34} H 24 L 21 -18 H -21 Z`} fill="#8A4B2A" stroke="none" />
            {on ? [-18, 4, 26].map((x, i) => {
              const sway = oscillate(time, { period: 1.6, phase: i / 3, amplitude: 9 });
              return <path key={x} d={`M ${x} -236 C ${x + 14 + sway} -256 ${x - 14 + sway} -274 ${x + sway} -294`} fill="none" stroke="#FFFDF7" strokeWidth={9} strokeLinecap="round" opacity={Math.min(1, (time - power) * 1.5)} />;
            }) : null}
          </g>
        </g>

        <Character
          design={marcus} x={290} y={GROUND} scale={SIZE} speaker="marcus" acting={marcusActs}
          holding={held ? { left: <g><path d={`M 0 20 C -20 180 ${tail.x - 30} ${tail.y - 130} ${tail.x} ${tail.y}`} fill="none" stroke={palette.ink} strokeWidth={15} /><Plug /></g> } : {}}
        />
        <Character design={dave} x={575} y={GROUND} scale={SIZE} speaker="dave" acting={daveActs} />
        <Character design={isla} x={1058} y={GROUND} scale={SIZE} speaker="isla" acting={islaActs} />
        <Character design={percival} x={1390} y={GROUND} scale={SIZE} speaker="percival" acting={percivalActs} />
        <Character design={adaeze} x={1700} y={GROUND} scale={SIZE} speaker="adaeze" acting={adaezeActs} />
        <Burst x={825} y={TOP - 130} at={power + 0.1} radius={240} kind="dots" count={16} />
      </Stage>
      <Sound name="thud" at={hit} volume={0.45} />
      <Sound name="tick" at={power} volume={0.6} rate={0.8} />
      <Sound name="chime" at={power + 0.15} volume={0.45} />
    </Camera>
  );
};
