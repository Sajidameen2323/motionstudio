import { Burst, Camera, Character, Sound, Stage, useClock, useCue, useNarration, useStyle, type Beat } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";

const GROUND = 985;
const DESK = 742;
const code = [
  [0, 190, "#EE4266"], [1, 250, "#3BCEAC"], [1, 160, "#FFD23F"], [2, 220, "#B8C4CC"], [2, 130, "#3BCEAC"], [1, 90, "#EE4266"], [0, 60, "#B8C4CC"],
] as const;

/** One tiny fix: typed, broken, blamed on another machine, then shipped. */
export const Ship = () => {
  const { palette, type } = useStyle();
  const { time } = useClock();
  const lines = useNarration();
  const start = (index: number) => lines[index]?.at ?? 0;
  const end = (index: number) => start(index) + (lines[index]?.seconds ?? 0);
  const machine = useCue("my machine");
  const fail = end(0) + 0.55;
  const retry = end(2) + 0.3;
  const pass = retry + 1.15;
  const state = time >= pass ? "pass" : time >= fail && time < retry ? "fail" : "code";

  const acting: Beat[] = [
    { at: 0, expression: "happy", gesture: "type", look: "down", action: "type" },
    { at: start(0) - 0.1, expression: "smug", gesture: "thumbs-up", look: "ahead" },
    { at: end(0) + 0.1, expression: "happy", gesture: "type", look: "down" },
    { at: fail + 0.08, expression: "surprised", gesture: "startle", look: "left", action: "take" },
    { at: start(1) - 0.1, expression: "worried", gesture: "shrug", look: "ahead" },
    { at: machine + 0.1, expression: "confused", gesture: "to-self", look: "ahead" },
    { at: end(1) + 0.35, expression: "suspicious", gesture: "think", look: "left", glasses: "down" },
    { at: start(2) - 0.05, expression: "bored", gesture: "relaxed", look: "ahead", glasses: "on" },
    { at: retry - 0.2, expression: "suspicious", gesture: "type", look: "down", action: "type", duration: 0.25 },
    { at: pass + 0.1, expression: "inspired", look: "left", gesture: "type" },
    { at: start(3) - 0.15, expression: "delighted", gesture: "open-arms", look: "ahead", action: "jump" },
    { at: end(3) + 0.35, expression: "happy", gesture: "thumbs-up", look: "ahead" },
  ];
  const typed = Math.min(1, time / 1.2);
  const font = `"${type.display}"`;
  const accent = state === "fail" ? "#EE4266" : "#0EAD69";
  return (
    <Camera
      shots={[
        { at: 0.2, zoom: 1.05 },
        { at: fail - 0.3, zoom: 1.1, x: 1000 },
        { at: end(1) + 0.2, zoom: 1.1, x: 1000 },
        // Past the edge of the screen, so its words are never cut in half.
        { at: start(2) - 0.35, zoom: 1.6, x: 1365, y: 470 },
        { at: retry - 0.1, zoom: 1.6, x: 1365, y: 470 },
        { at: pass - 0.15, zoom: 1, x: 960, y: 505 },
      ]}
      shake={[{ at: fail, strength: 10 }]}
    >
      <Stage>
        <rect x={-400} y={GROUND - 70} width={2720} height={700} fill="#F7A93B" />
        <path d={`M -400 ${GROUND - 70} H 2320`} stroke={palette.ink} strokeWidth={8} />
        <g transform="translate(520 400)" stroke={palette.ink} strokeWidth={9} strokeLinejoin="round">
          <path d="M -24 230 L -24 344 L 24 344 L 24 230 Z" fill="#B8C4CC" />
          <path d="M -120 344 H 120" strokeWidth={22} strokeLinecap="round" />
          <rect x={-340} y={-230} width={680} height={460} rx={26} fill={palette.ink} />
          <rect x={-314} y={-204} width={628} height={408} rx={12} fill={state === "fail" ? "#4A1230" : "#1E2440"} stroke="none" />
          <g stroke="none" opacity={state === "code" ? 1 : 0.22}>
            {code.map(([indent, width, color], i) => (
              <rect key={i} x={-280 + indent * 54} y={-164 + i * 48} width={width * (time > 2 ? 1 : Math.max(0, Math.min(1, typed * 7 - i)))} height={22} rx={11} fill={color} />
            ))}
          </g>
          {state === "code" ? null : (
            <g>
              <circle cy={-52} r={72} fill={accent} />
              <path d={state === "fail" ? "M -26 -78 L 26 -26 M 26 -78 L -26 -26" : "M -32 -50 L -8 -26 L 34 -76"} fill="none" stroke="#FFFDF7" strokeWidth={18} strokeLinecap="round" />
              <text y={112} textAnchor="middle" fontSize={64} fontWeight={700} fontFamily={font} fill="#FFFDF7" stroke="none">{state === "fail" ? "BUILD FAILED" : "SHIPPED"}</text>
            </g>
          )}
        </g>
        <Character design={dave} x={1260} y={GROUND} scale={1.06} speaker="dave" acting={acting} />
        <g stroke={palette.ink} strokeWidth={9} strokeLinejoin="round">
          <path d={`M 260 ${DESK + 26} L 240 ${GROUND + 24} M 1560 ${DESK + 26} L 1580 ${GROUND + 24}`} strokeWidth={30} strokeLinecap="round" />
          <rect x={170} y={DESK} width={1480} height={42} rx={14} fill="#C96F3B" />
          <path d={`M 1130 ${DESK - 4} L 1150 ${DESK - 24} L 1370 ${DESK - 24} L 1390 ${DESK - 4} Z`} fill="#FFFDF7" />
          <path d={`M 1534 ${DESK - 66} C 1586 ${DESK - 74} 1586 ${DESK - 12} 1530 ${DESK - 22}`} fill="none" />
          <path d={`M 1450 ${DESK - 84} L 1538 ${DESK - 84} L 1530 ${DESK - 2} L 1458 ${DESK - 2} Z`} fill="#3BCEAC" />
        </g>
        <Burst x={520} y={350} at={pass} radius={330} kind="dots" count={18} />
      </Stage>
      {[0.1, 0.32, 0.5, 0.74, 0.95, retry + 0.1, retry + 0.3, retry + 0.48, retry + 0.7].map((at, i) => <Sound key={i} name="tick" at={at} volume={0.35} rate={1.2 + (i % 3) * 0.12} />)}
      <Sound name="thud" at={fail} volume={0.6} />
      <Sound name="chime" at={pass} volume={0.6} />
    </Camera>
  );
};
