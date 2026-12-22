import { BarChart, LineChart, Pictogram, ShareBar, Stage } from "@motionstudio/engine";

export const Charts = () => (
  <Stage>
    <BarChart x={80} y={80} width={820} height={420} at={-1} highlight="Cheetah" suffix=" km/h" items={[{ label: "Cheetah", value: 104 }, { label: "Race horse", value: 70 }, { label: "Sprinter", value: 44 }]} />
    <LineChart x={1000} y={80} width={840} height={420} at={-1} steps={["2000", "2010", "2020"]} highlight="Solar" suffix=" GW" lines={[{ label: "Solar", values: [1, 8, 40, 180, 720] }, { label: "Wind", values: [17, 60, 200, 430, 740] }]} />
    <ShareBar x={80} y={620} width={820} height={300} at={-1} parts={[{ label: "Oceans", value: 71 }, { label: "Desert", value: 10 }, { label: "Other land", value: 19 }]} />
    <Pictogram x={1000} y={640} width={840} height={260} at={-1.5} total={10} count={3} />
  </Stage>
);

export const ChartColumns = () => (
  <Stage>
    <BarChart direction="columns" x={160} y={120} width={1600} height={840} at={-1} items={[{ label: "Mon", value: 12 }, { label: "Tue", value: 19 }, { label: "Wed", value: 8 }, { label: "Thu", value: 24 }, { label: "Fri", value: 31 }]} highlight="Fri" />
  </Stage>
);
