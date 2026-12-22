import { BarChart, Stage, Text, useCue, useFormat } from "@motionstudio/engine";

export const Evidence = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  return (
    <>
      <Stage>
        <BarChart
          direction="columns" x={width / 2 - 430 * size} y={height * 0.5 - 250 * size} width={860 * size} height={620 * size} at={useCue("London")}
          items={[{ label: "June", value: 16.6 }, { label: "December", value: 7.8 }]} highlight="June" decimals={1} suffix=" h"
        />
      </Stage>
      <Text y={height * 0.5 - 390 * size} size={84 * size}>Daylight in London</Text>
    </>
  );
};
