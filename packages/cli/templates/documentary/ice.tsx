import { places, type PlaceDrawing } from "@motionstudio/engine";

/** Antarctica: the built-in mountains without their trees, and bare snow in front. */
export const ice: PlaceDrawing = (setting) => {
  const { width, height, ground, unit, tone } = setting;
  const drift = (y: number, color: string) => (
    <path d={`M ${-width} ${ground + y * unit} Q ${width * 0.2} ${ground + (y - 46) * unit} ${width * 0.7} ${ground + y * unit} T ${width * 2} ${ground + (y + 10) * unit} V ${height * 1.6} H ${-width} Z`} fill={tone(color)} />
  );
  return [
    ...places.mountains(setting).filter(({ depth }) => depth < 0.6),
    { depth: 0.6, art: drift(-34, "#E4EEF6") },
    { depth: 1, art: <>{drift(10, "#EDF4FA")}{drift(96, "#D3E2F0")}</> },
  ];
};
