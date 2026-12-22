import { Animate, Draw, enters, exits, idles, Stage, Travel, useStyle } from "@motionstudio/engine";
import type { EnterName, ExitName, IdleName } from "@motionstudio/engine";

const label = (x: number, y: number, text: string) => (
  <text x={x} y={y} textAnchor="middle" fontSize={30}>{text}</text>
);

export const Objects = () => {
  const { palette } = useStyle();
  const road = "M 160 960 C 600 820 1100 1060 1760 900";
  const box = (x: number, y: number, color: string) => (
    <rect x={x - 50} y={y - 50} width={100} height={100} rx={16} fill={color} />
  );
  return (
    <Stage>
      {(Object.keys(enters) as EnterName[]).map((name, i) => (
        <g key={name}>
          <Animate enter={name} at={0.5}>{box(170 + i * 197, 200, palette.accent)}</Animate>
          {label(170 + i * 197, 310, name)}
        </g>
      ))}
      {(Object.keys(idles) as IdleName[]).map((name, i) => (
        <g key={name}>
          <Animate idle={name}>{box(260 + i * 350, 480, palette.series[0])}</Animate>
          {label(260 + i * 350, 590, name)}
        </g>
      ))}
      {(Object.keys(exits) as ExitName[]).map((name, i) => (
        <g key={name}>
          <Animate exit={name} out={0.75}>{box(220 + i * 245, 720, palette.series[2])}</Animate>
          {label(220 + i * 245, 830, name)}
        </g>
      ))}
      <Draw d={road} arrow duration={1.4} />
      <Travel d={road} orient duration={2}><circle r={26} cy={-34} fill={palette.accent} /></Travel>
    </Stage>
  );
};
