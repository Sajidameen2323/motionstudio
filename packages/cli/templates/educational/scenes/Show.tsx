import { Animate, Callout, Draw, Sketch, Sound, Stage, useCue, useFormat, useMotion, useStyle } from "@motionstudio/engine";

export const Show = () => {
  const { width, height } = useFormat();
  const { palette } = useStyle();
  const size = Math.min(width, height) / 1080;
  const [x, y] = [width / 2, height * 0.44];
  const [grains, down, up] = [useCue("grains"), useCue("grows down"), useCue("grows up")];
  const sinking = useCue("sink");
  const sink = useMotion({ from: 0, to: 1, at: sinking, duration: "slow", ease: "fall" });
  return (
    <>
      <Stage>
        <g transform={`translate(${x} ${y}) scale(${size})`}>
          <Sketch at={0.2} duration={1.6} strokes={[{ d: "M 0 -110 C 120 -110 170 -20 150 50 C 130 120 -130 120 -150 50 C -170 -20 -120 -110 0 -110 Z", fill: "#E3B778" }]} />
          <Draw d="M 0 94 C -6 180 20 220 4 340" at={down} duration={1.4} strokeWidth={26} stroke="#B98A52" />
          <Draw d="M 0 -106 C 10 -190 -24 -230 0 -370" at={up} duration={1.4} strokeWidth={24} stroke={palette.series[3]} />
          <Animate enter="grow" at={up + 0.7}><path d="M -4 -330 C 60 -420 150 -400 160 -350 C 120 -300 50 -300 0 -330 Z" fill={palette.series[3]} stroke={palette.ink} strokeWidth={7} /></Animate>
          <Animate enter="pop" at={grains}>
            {[-70, -38, -8, 24, 56, -52, 8, 40].map((left, i) => (
              <circle key={i} cx={left} cy={-50 + (i % 3) * 16 + sink * (96 - (i % 3) * 8 - Math.abs(left) * 0.16)} r={11} fill={palette.accent} />
            ))}
          </Animate>
        </g>
        <Callout x={x + 56 * size} y={y + 46 * size} offset={[190 * size, -90 * size]} at={sinking + 0.9} out={down - 0.2} size={46 * size}>Heavy grains</Callout>
        <Callout x={x + 10 * size} y={y + 280 * size} offset={[170 * size, -60 * size]} at={down + 0.9} size={46 * size}>Root</Callout>
        <Callout x={x} y={y - 270 * size} offset={[-170 * size, -40 * size]} at={up + 0.9} size={46 * size}>Shoot</Callout>
      </Stage>
      <Sound name="scribble" at={0.3} volume={0.5} />
      <Sound name="scribble" at={down} volume={0.5} />
      <Sound name="scribble" at={up} volume={0.5} />
    </>
  );
};
