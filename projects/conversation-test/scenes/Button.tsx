import {
  Burst, Camera, Character, keyframesAt, Sound, Stage, useClock, useCue, useNarration, useStyle, type Beat,
} from "@motionstudio/engine";

const GROUND = 930;
const TOP = 690;

const Sandwich = () => (
  <g stroke="#2B1B3D" strokeWidth={8} strokeLinejoin="round">
    <path d="M -78 30 L 78 30 L 70 52 L -70 52 Z" fill="#E0A458" />
    <path d="M -88 12 Q -60 34 -36 14 Q -10 36 16 14 Q 44 36 88 12 L 80 32 L -80 32 Z" fill="#0EAD69" />
    <path d="M -86 -2 L 86 -2 L 60 16 L 34 2 L 4 24 L -24 2 L -86 14 Z" fill="#FFD23F" />
    <path d="M -80 -4 C -84 -58 84 -58 80 -4 Z" fill="#E0A458" />
    <path d="M -34 -30 L -24 -26 M 2 -36 L 12 -32 M 36 -26 L 44 -20" strokeWidth={6} strokeLinecap="round" />
  </g>
);

export const Button = () => {
  const { palette, type } = useStyle();
  const { time } = useClock();
  const lines = useNarration();
  const start = (index: number) => lines[index]?.at ?? 0;
  const end = (index: number) => start(index) + (lines[index]?.seconds ?? 0);
  const [knows, why, forty, ever, never] = [useCue("nobody knows"), useCue("that is why"), useCue("forty years"), useCue("ever pressed"), useCue("not once")];
  const hungry = useCue("hungry");

  // The beat: silence, a glance at the button, a glance at Otto, then the inevitable.
  const silence = end(4);
  const press = silence + 2;
  const serve = press + 0.75;

  const juno: Beat[] = [
    { at: 0, expression: "happy", walkTo: 1268 },
    { at: start(0) + 0.7, expression: "surprised", look: "left" },
    { at: start(1), expression: "confused", look: "left", gesture: "point-left", pose: { handL: { x: -258, y: -288 } } },
    { at: end(1) + 0.3, expression: "neutral", gesture: "relaxed", look: "left" },
    { at: knows + 0.6, expression: "suspicious", gesture: "think", look: "left" },
    { at: start(3), expression: "suspicious", gesture: "hips", look: "left" },
    { at: ever, expression: "surprised", gesture: "explain", look: "left" },
    { at: never + 0.2, expression: "neutral", gesture: "relaxed", look: "down-left" },
    { at: silence + 0.75, expression: "smug", look: "left" },
    { at: press - 0.5, expression: "smug", look: "down-left", pose: { handL: { x: -270, y: -370 }, shapeL: "open", lean: 3 } },
    { at: press - 0.22, duration: 0.14, ease: "fall", expression: "delighted", look: "down-left", pose: { handL: { x: -292, y: -262 }, shapeL: "open", lean: -6 } },
    { at: press + 0.35, expression: "worried", gesture: "relaxed", look: "down-left" },
    { at: serve + 0.1, expression: "surprised", gesture: "startle", look: "left", action: "take" },
    { at: start(6) - 0.1, expression: "delighted", gesture: "cheer", look: "left" },
    { at: end(6) + 0.3, expression: "happy", gesture: "relaxed", look: "left" },
    { at: hungry + 0.4, expression: "worried", look: "left" },
    { at: end(7) + 0.1, expression: "delighted", action: "laugh" },
  ];
  const otto: Beat[] = [
    { at: 0, expression: "bored", gesture: "hips", look: "ahead" },
    { at: 0.9, expression: "suspicious", look: "right" },
    { at: start(0), expression: "angry", gesture: "point-up", look: "right" },
    { at: end(0) + 0.4, expression: "neutral", gesture: "hips", look: "right" },
    { at: knows, expression: "worried", gesture: "shrug", look: "right", action: "shake" },
    { at: why, expression: "smug", gesture: "point-up", look: "right" },
    { at: start(3) + 0.2, expression: "neutral", gesture: "relaxed", look: "right" },
    { at: forty + 0.5, expression: "smug", gesture: "to-self", look: "right" },
    { at: start(4), expression: "smug", gesture: "hips", look: "up-right", action: "shake" },
    { at: press + 0.02, expression: "surprised", gesture: "startle", look: "down-right", action: "take" },
    { at: start(5) - 0.15, expression: "confused", gesture: "explain", look: "down-right" },
    { at: start(6) + 0.2, expression: "confused", gesture: "relaxed", look: "right" },
    { at: end(6) + 0.2, expression: "sad", gesture: "relaxed", look: "down", duration: 0.8 },
  ];

  const pushed = keyframesAt(time, [
    { at: press - 0.02, value: 0 }, { at: press + 0.05, value: 1, ease: "fall" }, { at: press + 0.3, value: 1 }, { at: press + 0.6, value: 0, ease: "settle" },
  ]);
  const lid = keyframesAt(time, [{ at: serve - 0.1, value: 0 }, { at: serve + 0.15, value: 1, ease: "overshoot" }]);
  const rise = keyframesAt(time, [{ at: serve, value: 0 }, { at: serve + 0.3, value: 1.35, ease: "enter" }, { at: serve + 0.7, value: 1, ease: "settle" }]);
  const tremor = time > press + 0.3 && time < serve ? Math.sin(time * 90) * 4 : 0;
  return (
    <Camera
      shots={[
        { at: 0.6, zoom: 1.06, y: 560 },
        { at: start(0) + 0.5, zoom: 1.2, y: 590 },
        { at: silence + 0.3, zoom: 1.2, y: 590 },
        { at: press - 0.2, zoom: 1.3, x: 985, y: 560 },
        { at: press + 0.4, zoom: 1.3, x: 985, y: 560 },
        { at: serve + 0.4, zoom: 1.2, y: 570, ease: "move" },
        { at: hungry - 0.6, zoom: 1.2, y: 570 },
        { at: hungry + 1.2, zoom: 1.42, x: 850, y: 560 },
      ]}
      shake={[{ at: press, strength: 14 }, { at: serve, strength: 10 }]}
    >
      <Stage>
        <rect x={-400} y={GROUND - 90} width={2720} height={800} fill="#F7A93B" />
        <path d={`M -400 ${GROUND - 90} H 2320`} stroke={palette.ink} strokeWidth={8} />
        <g transform="translate(905 238) rotate(-2) scale(0.8)">
          <rect x={-230} y={-105} width={460} height={210} rx={20} fill={palette.surface} stroke={palette.ink} strokeWidth={8} />
          <text y={-14} textAnchor="middle" fontSize={76} fontFamily={`"${type.display}"`} fontWeight={700} fill={palette.accent}>DO NOT</text>
          <text y={62} textAnchor="middle" fontSize={76} fontFamily={`"${type.display}"`} fontWeight={700} fill={palette.accent}>PRESS</text>
        </g>
        <Character design="otto" x={590} y={GROUND} scale={0.92} speaker="otto" acting={otto} />
        <g transform={`translate(${960 + tremor} 0)`} stroke={palette.ink} strokeWidth={9} strokeLinejoin="round">
          <ellipse cy={GROUND} rx={150} ry={16} fill={palette.ink} opacity={0.18} stroke="none" />
          {/* The whole top is a lid, with lunch underneath. */}
          {/* The spring that lifts it. */}
          <path d={`M -22 ${TOP + 34} ${[1, 2, 3, 4, 5].map((i) => `L ${i % 2 ? 22 : -22} ${TOP + 34 - (i / 5) * rise * 74}`).join(" ")}`} fill="none" strokeWidth={rise > 0.1 ? 9 : 0} />
          <g transform={`translate(0 ${TOP - 20 - rise * 70})`} opacity={rise > 0.02 ? 1 : 0} stroke="none"><Sandwich /></g>
          <path d={`M -86 ${TOP + 30} L 86 ${TOP + 30} L 104 ${GROUND} L -104 ${GROUND} Z`} fill={palette.surface} />
          <path d={`M -93 ${TOP + 110} L 93 ${TOP + 110} L 98 ${TOP + 160} L -98 ${TOP + 160} Z`} fill={palette.ink} />
          <g transform={`rotate(${lid * -104} -104 ${TOP + 34})`}>
            <path d={`M -56 ${TOP + 4} L -56 ${TOP - 30 + pushed * 24} Q 0 ${TOP - 66 + pushed * 24} 56 ${TOP - 30 + pushed * 24} L 56 ${TOP + 4} Z`} fill={palette.accent} />
            <rect x={-104} y={TOP} width={208} height={36} rx={12} fill="#B8C4CC" />
          </g>
        </g>
        <Character design="juno" x={2060} y={GROUND} scale={0.96} speaker="juno" acting={juno} />
        <Burst x={960} y={TOP - 60} at={serve + 0.05} radius={260} kind="dots" count={16} />
      </Stage>
      <Sound name="tick" at={press - 0.02} volume={0.6} rate={0.7} />
      <Sound name="thud" at={press} volume={0.5} />
      <Sound name="pop" at={serve} volume={0.7} />
      <Sound name="chime" at={serve + 0.1} volume={0.5} />
    </Camera>
  );
};
