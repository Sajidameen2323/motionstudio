import { Burst, Callout, Camera, Character, createRandom, motionAt, oscillate, Sound, Stage, useClock, useCue, useStyle } from "@motionstudio/engine";
import { DOUGH, GasBubble } from "../parts";

/** The jar, and the bubbles in it. Bubble places are shares of the dough's width and height, so they rise with it. */
const JAR = { left: 130, right: 690, top: 440, bottom: 1330 };
const rng = createRandom("gluten");
const COLUMNS = 5;
const ROWS = 5;
const BUBBLES = Array.from({ length: COLUMNS * ROWS }, (_, i) => {
  const row = Math.floor(i / COLUMNS);
  return {
    u: ((i % COLUMNS) + 0.5 + (row % 2 ? 0.22 : -0.22)) / COLUMNS + rng.range(`u${i}`, -0.02, 0.02),
    v: (row + 0.5) / ROWS + rng.range(`v${i}`, -0.025, 0.025),
    r: rng.range(`r${i}`, 24, 38),
    phase: rng.range(`p${i}`, 0, 1),
  };
});

export const Gluten = () => {
  const { time, duration } = useClock();
  const { palette, type } = useStyle();
  const gluten = useCue("gluten");
  const traps = useCue("traps");
  const more = useCue("More");
  const bubbles = useCue("bubbles");
  const dough = useCue("dough");
  const early = motionAt(time, { from: 0, to: 0.16, at: traps, duration: 0.8, ease: "move" });
  const late = motionAt(time, { from: 0, to: 0.84, at: more, duration: dough + 0.25 - more, ease: "move" });
  const growth = early + late + motionAt(time, { from: 0, to: 0.06, at: dough + 0.25, duration: duration - dough, ease: "enter" });
  const height = 400 + growth * 540;
  const width = JAR.right - JAR.left;
  const level = JAR.bottom - height;
  const dome = 34 + growth * 60;
  const over = Math.max(0, JAR.top + 30 - level);
  const placed = BUBBLES.map((b) => ({
    x: JAR.left + b.u * width,
    y: level + b.v * height,
    r: b.r * (1 + growth * 0.95) * (1 + oscillate(time, { period: 1.4, amplitude: 0.04, phase: b.phase })),
  }));
  const links = placed.flatMap((a, i) => [i % COLUMNS < COLUMNS - 1 ? i + 1 : -1, i + COLUMNS, Math.floor(i / COLUMNS) % 2 ? i + COLUMNS + 1 : i + COLUMNS - 1]
    .filter((j) => j >= 0 && j < placed.length && Math.abs((j % COLUMNS) - (i % COLUMNS)) <= 1)
    .map((j) => ({ key: `${i}-${j}`, a, b: placed[j] ?? a })));
  const [left, right] = [placed[12], placed[13]];
  const strand = left && right ? { x: (left.x + left.r + right.x - right.r) / 2, y: (left.y + right.y) / 2 + 5 } : { x: 400, y: 1100 };
  const shown = motionAt(time, { from: 0.35, to: 1, at: gluten, duration: 0.3 });
  const close = { x: 400, y: 1120, zoom: 2.1 };
  const body = `M ${JAR.left} ${JAR.bottom} V ${level + 20} C ${JAR.left - over * 0.9} ${level - dome * 0.7} ${JAR.left + width * 0.25} ${level - dome} ${JAR.left + width / 2} ${level - dome} S ${JAR.right + over * 0.9} ${level - dome * 0.7} ${JAR.right} ${level + 20} V ${JAR.bottom} Z`;
  return (
    <>
      <Camera shots={[{ at: 0, ...close }, { at: more - 0.1, ...close }, { at: more + 0.75, ease: "move" }]}>
        <Stage background={palette.background}>
          <rect x={-20} y={1320} width={1120} height={620} fill="#B9744A" stroke={palette.ink} strokeWidth={8} />
          <Character
            design="bea" x={855} y={1372} scale={0.86} speaker="bea"
            acting={[
              { at: 0, expression: "neutral", gesture: "relaxed", look: "left" },
              { at: bubbles, look: "up-left", expression: "suspicious" },
              { at: dough + 0.2, expression: "surprised", gesture: "to-self" },
            ]}
          />
          <clipPath id="dough"><path d={body} /></clipPath>
          <path d={body} fill={DOUGH} />
          <g clipPath="url(#dough)">
            {links.map(({ key, a, b }) => (
              <path key={key} d={`M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + 10} ${b.x} ${b.y}`} fill="none" stroke="#C9803B" strokeWidth={13 - growth * 5} opacity={shown} />
            ))}
            {placed.map((b, i) => (
              <g key={i} transform={`translate(${b.x} ${b.y})`}>
                <circle r={b.r + 9 - growth * 3} fill="#C9803B" opacity={shown} />
                <GasBubble r={b.r} />
              </g>
            ))}
          </g>
          <path d={body} fill="none" stroke={palette.ink} strokeWidth={8} strokeLinejoin="round" />
          <path d={`M ${JAR.left - 10} ${JAR.top} V 1290 Q ${JAR.left - 10} 1345 ${JAR.left + 45} 1345 H ${JAR.right - 45} Q ${JAR.right + 10} 1345 ${JAR.right + 10} 1290 V ${JAR.top}`} fill="#fff" fillOpacity={0.1} stroke={palette.ink} strokeWidth={12} />
          <path d={`M ${JAR.left + 26} 650 V 1180`} stroke="#fff" strokeWidth={16} strokeLinecap="round" opacity={0.55} />
          <g opacity={motionAt(time, { from: 0, to: 1, at: more + 0.3, duration: 0.3 })}>
            <path d={`M ${JAR.left - 10} 930 H ${JAR.right + 10}`} stroke={palette.accent} strokeWidth={18} />
            <rect x={320} y={892} width={180} height={76} rx={18} fill={palette.surface} stroke={palette.ink} strokeWidth={7} />
            <text x={410} y={947} textAnchor="middle" fontFamily={type.display} fontWeight={700} fontSize={52} fill={palette.ink}>start</text>
          </g>
          <Burst x={JAR.left + width / 2} y={JAR.top - 60} at={dough + 0.15} radius={420} />
          <Callout x={strand.x} y={strand.y} at={gluten} out={more - 0.35} size={52} offset={[-20, 770 - strand.y]}>Gluten</Callout>
        </Stage>
      </Camera>
      <Sound name="riser" at={dough + 0.15} volume={0.25} />
      <Sound name="pop" at={dough + 0.15} volume={0.6} rate={0.7} />
    </>
  );
};
