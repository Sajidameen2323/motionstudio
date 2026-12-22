import { Character, motionAt, oscillate, Sound, Stage, Text, useClock, useCue, useStyle } from "@motionstudio/engine";
import { CRUST, DOUGH, GasBubble, YeastCell } from "../parts";

const LOAF = { x: 640, y: 1150 };
const ANGELS = [{ x: 255, y: 590, delay: 0.25, scale: 0.36 }, { x: 550, y: 570, delay: 0, scale: 0.46 }, { x: 840, y: 595, delay: 0.4, scale: 0.34 }];

export const Oven = () => {
  const { time } = useClock();
  const { palette } = useStyle();
  const expands = useCue("expands");
  const yeast = useCue("The yeast");
  const not = useCue("not");
  const grow = motionAt(time, { from: 0, to: 1, at: expands - 0.1, duration: 0.9, ease: "overshoot" });
  const baked = motionAt(time, { from: 0, to: 1, at: expands, duration: 2.5, ease: "move" });
  const heat = 0.5 + oscillate(time, { period: 1.1, amplitude: 0.12 });
  const line = { stroke: palette.ink, strokeWidth: 10, strokeLinejoin: "round" as const };
  return (
    <>
      <Stage background="#4B2A63">
        <rect y={1340} width={1080} height={600} fill="#33194A" />
        <g {...line}>
          <rect x={270} y={720} width={740} height={680} rx={36} fill="#E9EEF2" />
          <rect x={270} y={720} width={740} height={130} rx={36} fill={palette.accent} />
          {[350, 450, 830, 930].map((x) => <circle key={x} cx={x} cy={785} r={30} fill="#FFF8E7" />)}
          <rect x={550} y={752} width={180} height={66} rx={12} fill="#2B1B3D" />
          <rect x={335} y={930} width={610} height={380} rx={28} fill="#5A1C12" />
          <path d="M 360 886 H 920" strokeWidth={34} strokeLinecap="round" /><path d="M 360 886 H 920" stroke="#FFF8E7" strokeWidth={16} strokeLinecap="round" />
        </g>
        <text x={640} y={803} textAnchor="middle" fontSize={50} fontWeight={700} fontFamily="Fredoka" fill="#FFB84D">220 °C</text>
        <rect x={340} y={935} width={600} height={370} rx={24} fill="#FF7A1F" opacity={heat} />
        <path d="M 350 1262 H 930" stroke={palette.ink} strokeWidth={10} />
        <g transform={`translate(${LOAF.x} ${LOAF.y + 105}) scale(${1 + grow * 0.32} ${1 + grow * 0.62})`}>
          <path d="M -165 0 C -205 -60 -190 -160 0 -160 C 190 -160 205 -60 165 0 Z" fill={DOUGH} />
          <path d="M -165 0 C -205 -60 -190 -160 0 -160 C 190 -160 205 -60 165 0 Z" fill={CRUST} opacity={baked} stroke={palette.ink} strokeWidth={8} />
          <path d="M -165 0 C -205 -60 -190 -160 0 -160 C 190 -160 205 -60 165 0 Z" fill="none" stroke={palette.ink} strokeWidth={8} />
          {([[-95, -62, 22], [-30, -92, 26], [42, -60, 24], [105, -78, 20], [-40, -34, 17], [98, -28, 14]] as const).map(([x, y, r], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${0.6 + grow * 0.55 + oscillate(time, { period: 0.8, amplitude: 0.05, phase: i / 6 })} ${(0.6 + grow * 0.55) * 0.82})`}><GasBubble r={r} /></g>
          ))}
        </g>
        <path d="M 400 960 L 360 1060 M 440 960 L 366 1140" stroke="#fff" strokeWidth={14} strokeLinecap="round" opacity={0.5} />
        {ANGELS.map((angel, i) => {
          const start = not - 0.1 + angel.delay;
          if (time < start) return null;
          const up = motionAt(time, { from: 0, to: 1, at: start, duration: 1.1, ease: "enter" });
          const flap = oscillate(time, { period: 0.5, amplitude: 14, phase: i / 3 });
          return (
            <g key={i} transform={`translate(${LOAF.x + (angel.x - LOAF.x) * up} ${LOAF.y - 60 + (angel.y - LOAF.y + 60) * up + oscillate(time, { period: 2, amplitude: 10, phase: i / 3 })}) scale(${angel.scale * (0.4 + 0.6 * up)})`}>
              {[-1, 1].map((side) => (
                <g key={side} transform={`scale(${side} 1) translate(160 -20) rotate(${-18 + flap})`}>
                  <path d="M 0 40 C 40 -120 190 -150 230 -90 C 235 -50 210 -30 190 -22 C 200 10 160 30 140 28 C 130 60 60 80 0 40 Z" fill="#fff" stroke={palette.ink} strokeWidth={10} strokeLinejoin="round" />
                </g>
              ))}
              <YeastCell eyes={0} />
              <ellipse cy={-236} rx={96} ry={26} fill="none" stroke={palette.ink} strokeWidth={34} />
              <ellipse cy={-236} rx={96} ry={26} fill="none" stroke="#FFD23F" strokeWidth={18} />
            </g>
          );
        })}
        <Character
          design="bea" x={215} y={1385} scale={0.8} speaker="bea"
          acting={[
            { at: 0, expression: "happy", gesture: "relaxed", look: "right" },
            { at: yeast - 0.1, expression: "neutral", look: "ahead" },
            { at: not + 0.55, look: "up-right" },
            { at: not + 0.8, expression: "sad", gesture: "to-self" },
          ]}
        />
      </Stage>
      <Text y={280} size={110} color="#FFF8E7" at={not + 0.35}>R.I.P. yeast</Text>
      <Text role="body" y={375} size={54} color="#FFD23F" at={not + 0.75}>dies at about 60 °C / 140 °F</Text>
      <Sound name="whoosh" at={expands + 0.1} volume={0.35} rate={0.7} />
      <Sound name="chime" at={not + 0.2} volume={0.4} />
    </>
  );
};
