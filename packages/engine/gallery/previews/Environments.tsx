import { Character, Environment, groundOf, places, Stage, useFormat, type PlaceName, type TimeOfDay, type WeatherName } from "@motionstudio/engine";
import type { ReactNode } from "react";

const Grid = ({ columns, cells }: { columns: number; cells: ReactNode[] }) => {
  const { width, height } = useFormat();
  return cells.map((cell, i) => (
    <div
      key={i}
      style={{
        position: "absolute", width, height, left: (i % columns) * (width / columns), top: Math.floor(i / columns) * (height / columns),
        transform: `scale(${1 / columns})`, transformOrigin: "0 0", overflow: "hidden",
      }}
    >
      <Stage>{cell}</Stage>
    </div>
  ));
};

const Visitor = () => {
  const format = useFormat();
  return <Character design="juno" x={960} y={groundOf(format) + 50} scale={0.8} acting={[{ at: 0, expression: "happy", gesture: "relaxed" }]} />;
};

const times: Record<PlaceName, TimeOfDay> = {
  city: "day", countryside: "day", forest: "day", beach: "sunset", mountains: "day", space: "day", underwater: "day", room: "day",
};
export const EnvironmentsPreview = () => (
  <Grid columns={3} cells={(Object.keys(places) as PlaceName[]).map((place) => <Environment key={place} place={place} time={times[place]}><Visitor /></Environment>)} />
);

const skies: [PlaceName, TimeOfDay, WeatherName][] = [
  ["city", "night", "rain"], ["mountains", "day", "snow"], ["countryside", "sunset", "leaves"], ["forest", "night", "clear"],
  ["city", "sunset", "clear"], ["forest", "day", "fog"], ["room", "night", "clear"], ["beach", "night", "clear"], ["countryside", "day", "rain"],
];
export const WeatherPreview = () => (
  <Grid columns={3} cells={skies.map(([place, time, weather], i) => <Environment key={i} place={place} time={time} weather={weather}><Visitor /></Environment>)} />
);
