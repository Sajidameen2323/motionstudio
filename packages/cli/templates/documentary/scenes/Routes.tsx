import { Draw, LowerThird, Ripple, Stage, useClock, useCue, useFormat, useStyle } from "@motionstudio/engine";

/** Longitude and latitude on a map centred on the pole, with Greenwich at the top. */
const on = ([longitude, latitude]: readonly [number, number]) => {
  const angle = (longitude * Math.PI) / 180;
  return [Math.sin(angle) * (90 + latitude) * 17, -Math.cos(angle) * (90 + latitude) * 17] as const;
};

/** A rough coast, good enough to recognise. */
const COAST = [
  [0, -70], [15, -69.5], [30, -69], [45, -67.5], [57, -66.5], [68, -68], [73, -70.5], [80, -67.5], [95, -66], [110, -66], [125, -66.5], [140, -66.7], [155, -68.5],
  [170, -71.3], [168, -74], [165, -77], [172, -78], [-175, -78.3], [-164, -78.4], [-157, -77], [-147, -75.7], [-135, -74.4], [-120, -74], [-105, -74.5], [-100, -72], [-85, -73],
  [-74, -72.5], [-68, -69], [-65, -66], [-58, -63.3], [-60, -66], [-62, -70], [-61, -74.5], [-50, -78], [-38, -78], [-28, -75.5], [-18, -73], [-9, -71],
] as const;
const curve = (points: readonly (readonly [number, number])[]) => {
  const middle = (i: number) => {
    const [a, b] = [points[i % points.length] ?? [0, 0], points[(i + 1) % points.length] ?? [0, 0]];
    return `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`;
  };
  return `M ${middle(0)} ${points.map((_, i) => `Q ${(points[(i + 1) % points.length] ?? [0, 0]).join(" ")} ${middle(i + 1)}`).join(" ")} Z`;
};
const route = (...places: (readonly [number, number])[]) => {
  const [a = [0, 0], b = [0, 0]] = places.map(on);
  return `M ${a.join(" ")} Q ${b.join(" ")} 0 0`;
};

export const Routes = () => {
  const { width, height } = useFormat();
  const { palette } = useStyle();
  const { time } = useClock();
  const size = Math.min(width, height) / 1080;
  const [amundsen, scott] = [useCue("Roald"), useCue("Robert")];
  return (
    <>
      <Stage>
        <g transform={`translate(${width / 2} ${height * 0.46}) scale(${size * (0.94 + time * 0.008)})`}>
          <path d={curve(COAST.map(on))} fill="#CBD8D6" />
          <Draw d={route([-164, -78.4], [-166, -84])} at={amundsen} duration={3} stroke="#B5432C" strokeWidth={10} />
          <Draw d={route([166, -77.7], [172, -84.5])} at={scott} duration={3} stroke="#2E5E8C" strokeWidth={10} />
          <circle r={14} fill={palette.accent} stroke="#12262D" strokeWidth={4} />
          <text y={-34} textAnchor="middle" fontSize={38} fill="#12262D">South Pole</text>
          <Ripple x={0} y={0} at={scott + 2.6} radius={110} />
        </g>
      </Stage>
      <LowerThird title="Roald Amundsen" detail="Norway" at={amundsen} out={scott - 0.5} />
      <LowerThird title="Robert Falcon Scott" detail="Britain" at={scott + 0.1} />
    </>
  );
};
