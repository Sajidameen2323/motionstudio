import { Character, motionAt, oscillate, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { marcus } from "../../../cast/marcus";
import { Astronaut } from "../parts";

const WINDOW = { x: 1330, y: 440, r: 330 };

/** Inside the station. Everything in it falls together, so nothing falls past anything. */
export const Recap = () => {
  const { time } = useClock();
  const floating = useCue("floating");
  const falling = useCue("falling");
  const missing = useCue("missing");
  const slide = -time * 46;
  const wave = motionAt(time, { from: 0, to: 1, at: missing + 0.7, duration: 0.4, ease: "overshoot" });
  return (
    <>
      <Stage background="#C9D3EA">
        {[0, 1, 2, 3].map((i) => <rect key={i} x={-40 + i * 520} y={-60} width={480} height={1200} rx={50} fill="#DDE4F3" stroke="#A9B6D6" strokeWidth={8} />)}
        <rect x={-20} y={930} width={1960} height={170} fill="#A9B6D6" /><rect x={-20} y={-20} width={1960} height={70} fill="#A9B6D6" />
        {[120, 260, 400].map((x, i) => <circle key={x} cx={x} cy={990} r={24} fill={["#FF6B6B", "#FFC23D", "#4FE0C0"][i]} stroke="#101632" strokeWidth={7} />)}
        <clipPath id="porthole"><circle cx={WINDOW.x} cy={WINDOW.y} r={WINDOW.r} /></clipPath>
        <g clipPath="url(#porthole)">
          <rect x={900} y={0} width={900} height={900} fill="#121A3E" />
          {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={1000 + ((i * 197) % 660)} cy={120 + ((i * 89) % 420)} r={2 + (i % 3)} fill="#DCE4FF" />)}
          <circle cx={WINDOW.x} cy={1500} r={960} fill="#2F8FD8" />
          {Array.from({ length: 6 }, (_, i) => <ellipse key={i} cx={1000 + i * 260 + slide} cy={690 + (i % 2) * 50} rx={110} ry={30} fill="#58B868" />)}
          <Character
            design={marcus} x={WINDOW.x} y={960 + oscillate(time, { period: 4.5, amplitude: 10 })} scale={0.86} speaker="narrator" shadow={false}
            acting={[
              { at: 0, expression: "neutral", look: "left" },
              { at: floating, look: "left", action: "shake" },
              { at: falling, expression: "happy", look: "ahead" },
              { at: missing - 0.1, expression: "smug", gesture: "shrug", look: "ahead" },
            ]}
          />
        </g>
        <circle cx={WINDOW.x} cy={WINDOW.y} r={WINDOW.r} fill="none" stroke="#101632" strokeWidth={60} />
        <circle cx={WINDOW.x} cy={WINDOW.y} r={WINDOW.r} fill="none" stroke="#F2F5FB" strokeWidth={44} />
        {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={WINDOW.x + Math.cos((i / 5) * Math.PI) * WINDOW.r} cy={WINDOW.y + Math.sin((i / 5) * Math.PI) * WINDOW.r} r={9} fill="#8C9BC4" />)}
        <g transform={`translate(${470 + time * 5} ${500 + oscillate(time, { period: 6, amplitude: 22 })}) rotate(${-12 + time * 1.6}) scale(0.98)`}><Astronaut wave={wave} /></g>
        <g transform={`translate(${850 + time * 5} ${330 + oscillate(time, { period: 6, amplitude: 22 })}) rotate(${20 + time * 24})`} stroke="#101632" strokeWidth={8} strokeLinejoin="round">
          <path d="M -18 -70 V 70 Q -44 86 -38 116 L -14 100 H 14 L 38 116 Q 44 86 18 70 V -70 Q 44 -86 38 -116 L 14 -100 H -14 L -38 -116 Q -44 -86 -18 -70 Z" fill="#FFC23D" />
        </g>
      </Stage>
      <Sound name="chime" at={missing} volume={0.4} />
    </>
  );
};
