import { Character, Stage, useStyle, type Beat, type CharacterDesign } from "@motionstudio/engine";
import { adaeze } from "../../../cast/adaeze";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { marcus } from "../../../cast/marcus";
import { percival } from "../../../cast/percival";

const cast: [name: string, design: CharacterDesign, beat: Omit<Beat, "at">][] = [
  ["Dave", dave, { expression: "happy", gesture: "thumbs-up" }],
  ["Isla", isla, { expression: "suspicious", gesture: "hips" }],
  ["Percival", percival, { expression: "smug", gesture: "to-self" }],
  ["Adaeze", adaeze, { expression: "inspired", gesture: "point-up" }],
  ["Marcus", marcus, { expression: "smug", gesture: "peace" }],
];

export const Cast = () => {
  const { type } = useStyle();
  return (
    <Stage>
      {cast.map(([name, design, beat], i) => (
        <g key={name}>
          <Character design={design} x={200 + i * 380} y={930} scale={0.84} acting={[{ at: 0, ...beat }]} />
          <text x={200 + i * 380} y={1010} textAnchor="middle" fontSize={44} fontWeight={700} fontFamily={`"${type.display}"`}>{name}</text>
        </g>
      ))}
    </Stage>
  );
};
