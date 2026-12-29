import { Animate, Counter, Sound, Sounds, Stage, Text, useFormat, useStyle } from "@motionstudio/engine";

/** Shapes lock into a row while the number counts. Replace the example number with a true one. */
export const Proof = () => {
  const { width, height } = useFormat();
  const { palette } = useStyle();
  const size = Math.min(width, height) / 1080;
  const step = 210 * size;
  const shapes = [
    <circle key="a" r={78} />, <rect key="b" x={-74} y={-74} width={148} height={148} />, <path key="c" d="M -84 74 L 0 -78 L 84 74 Z" />,
    <path key="d" d="M -78 -78 H 78 A 156 156 0 0 1 -78 78 Z" />,
  ];
  return (
    <>
      <Stage>
        {shapes.map((shape, i) => (
          <g key={i} transform={`translate(${width / 2 + (i - 1.5) * step} ${height * 0.5 + 210 * size}) scale(${size})`} fill={[palette.accent, ...palette.series][i]}>
            <Animate enter="spin" at={0.5 + i * 0.25} idle="breathe" phase={i * 0.25}>{shape}</Animate>
          </g>
        ))}
      </Stage>
      <Counter to={10} at={0.5} duration={1.5} size={330 * size} y={height * 0.5 - 130 * size} color={palette.accent} />
      <Text y={height * 0.5 + 370 * size} size={64 * size} at={2}>styles, one story</Text>
      <Sounds name="tap" at={shapes.map((_, i) => 0.75 + i * 0.25)} volume={0.4} />
      <Sound name="thud" at={2} volume={0.8} />
    </>
  );
};
