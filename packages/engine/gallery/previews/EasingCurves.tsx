import { eases, Stage, useMotion, useStyle, type EaseName } from "@motionstudio/engine";

const SIZE = 250;

const Curve = ({ name, index }: { name: EaseName; index: number }) => {
  const { palette, type } = useStyle();
  const progress = useMotion({ from: 0, to: 1, duration: 1.8, ease: "linear" });
  const point = (t: number) => ({ x: t * SIZE, y: SIZE - eases[name](t) * SIZE });
  const points = Array.from({ length: 81 }, (_, i) => point(i / 80));
  const dot = point(progress);
  const column = index % 4;
  const row = Math.floor(index / 4);
  return (
    <g transform={`translate(${190 + column * 430} ${70 + row * 335})`}>
      <rect width={SIZE} height={SIZE} fill={palette.surface} />
      <polyline
        points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
        fill="none"
        stroke={palette.ink}
        strokeWidth={5}
      />
      <circle cx={dot.x} cy={dot.y} r={14} fill={palette.accent} />
      <text x={SIZE + 16} y={SIZE} fontSize={28} fill={palette.ink} fontFamily={`"${type.body}"`}>
        {name}
      </text>
    </g>
  );
};

export const EasingCurves = () => (
  <Stage>
    {(Object.keys(eases) as EaseName[]).map((name, index) => (
      <Curve key={name} name={name} index={index} />
    ))}
  </Stage>
);
