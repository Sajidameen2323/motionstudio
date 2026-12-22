import { asset, Callout, Character, createRandom, keyframesAt, motionAt, oscillate, Sound, Stage, Text, useClock, useCue, useStyle } from "@motionstudio/engine";
import { Burp, DOUGH, DOUGH_SHADE, YeastCell } from "../parts";

const rng = createRandom("dough");
const POCKETS = Array.from({ length: 16 }, (_, i) => ({ x: (i % 4) * 300 + rng.range(`x${i}`, 0, 180), y: Math.floor(i / 4) * 420 + rng.range(`y${i}`, 60, 360), r: rng.range(`r${i}`, 34, 100) }));
const MOUTH = { x: 600, y: 838 };

export const Yeast = () => {
  const { time } = useClock();
  const { palette } = useStyle();
  const yeast = useCue("yeast");
  const hungry = useCue("hungry");
  const eat = useCue("eat");
  const burp = useCue("burp");
  const cubes = [eat, eat + 0.2, eat + 0.4];
  const mouth = keyframesAt(time, [
    { at: hungry, value: 0 }, { at: hungry + 0.2, value: 0.5 }, { at: hungry + 0.6, value: 0 }, { at: eat - 0.15, value: 0 },
    { at: eat, value: 1 }, { at: eat + 0.45, value: 1 }, { at: eat + 0.55, value: 0 }, { at: burp - 0.04, value: 0 }, { at: burp + 0.08, value: 1.1 }, { at: burp + 0.75, value: 0.9 }, { at: burp + 0.95, value: 0 },
  ]);
  const full = motionAt(time, { from: 0, to: 1, at: eat + 0.45, duration: 0.15 }) - motionAt(time, { from: 0, to: 1, at: burp, duration: 0.3 });
  const look = time < yeast ? ([0, 0] as const) : time < eat - 0.3 ? ([-0.7, 0.7] as const) : time < eat + 0.5 ? ([0.8, 0.2] as const) : time < burp + 1 ? ([0, -0.3] as const) : ([-0.8, 0.8] as const);
  const size = 1.34 * motionAt(time, { from: 0.9, to: 1, at: 0, duration: 0.5, ease: "overshoot" }) * (1 + 0.05 * full);
  return (
    <>
      <Stage background={DOUGH}>
        {POCKETS.map((p, i) => (
          <ellipse key={i} cx={p.x + oscillate(time, { period: 4, amplitude: 8, phase: i / 7 })} cy={p.y} rx={p.r * 1.15} ry={p.r} fill={DOUGH_SHADE} opacity={0.45} />
        ))}
        {([[150, 400, 0.42, 0.2], [1000, 640, 0.34, 0.6], [930, 1190, 0.4, 0.85]] as const).map(([x, y, scale, phase]) => (
          <g key={x} transform={`translate(${x} ${y + oscillate(time, { period: 2.2, amplitude: 12, phase })}) scale(${scale})`}>
            <YeastCell color="#FFCB7A" mouth={Math.max(0, oscillate(time, { period: 0.7, amplitude: 0.5, phase }))} look={[x < 500 ? 0.7 : -0.7, 0.3]} />
          </g>
        ))}
        <path d="M -20 1345 Q 260 1290 560 1345 T 1100 1325 V 1940 H -20 Z" fill="#EBC888" stroke={palette.ink} strokeWidth={8} />
        <g transform={`translate(600 ${735 + oscillate(time, { period: 2.6, amplitude: 8 })}) scale(${size} ${size * (1 - 0.04 * full)})`}>
          <YeastCell mouth={mouth} look={look} cheeks={full} eyes={time > burp && time < burp + 0.7 ? 0.12 : 1} />
        </g>
        {cubes.map((at, i) => {
          const p = motionAt(time, { from: 0, to: 1, at: at - 0.7, duration: 0.75, ease: "linear" });
          if (p <= 0 || p >= 1) return null;
          const from = { x: 1150, y: 800 + i * 50 };
          return (
            <g key={at} transform={`translate(${from.x + (MOUTH.x - from.x) * p} ${from.y + (MOUTH.y - from.y) * p - 420 * p * (1 - p)}) rotate(${p * 300}) scale(${1 - p * 0.35})`}>
              <rect x={-62} y={-62} width={124} height={124} rx={18} fill="#fff" stroke={palette.ink} strokeWidth={8} />
              <path d="M -30 -24 h 10 M 14 -34 h 10 M -8 8 h 10 M 26 22 h 10 M -34 32 h 10" stroke="#B9D7E8" strokeWidth={10} strokeLinecap="round" />
            </g>
          );
        })}
        <Character
          design="bea" x={215} y={1368} scale={0.62} speaker="bea"
          acting={[
            { at: 0, expression: "neutral", gesture: "relaxed", look: "ahead" },
            { at: yeast - 0.3, look: "up-right" },
            { at: yeast, gesture: "point-right" },
            { at: eat, gesture: "relaxed", look: "ahead" },
            { at: burp + 0.12, expression: "surprised", gesture: "startle", look: "up-right", duration: 0.2 },
            { at: burp + 1.25, expression: "bored", gesture: "relaxed", look: "ahead" },
          ]}
        />
        <Burp x={MOUTH.x} y={MOUTH.y} at={burp + 0.05} to={[560, 1150]} r={130} seconds={1.5} />
        <Callout x={560} y={497} at={yeast} out={eat - 0.5} size={72} offset={[60, -130]}>Yeast</Callout>
      </Stage>
      <Text y={280} size={110} at={eat - 0.45} duration="quick" out={burp + 0.3}>Sugar</Text>
      <Text role="body" y={368} size={52} by="all" at={eat - 0.35} duration="quick" out={burp + 0.3}>from the flour</Text>
      {cubes.map((at, i) => <Sound key={at} name="pop" at={at} volume={0.3} rate={1 + i * 0.15} />)}
      <Sound src={asset("burp.wav")} at={burp + 0.05} volume={0.6} rate={0.85} />
    </>
  );
};
