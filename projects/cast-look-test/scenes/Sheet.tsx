import { Character, Stage, useStyle, type Beat } from "@motionstudio/engine";
import { dave, daveCap, daveCasual } from "../../../cast/dave";

const poses: [name: string, design: typeof dave, beat: Omit<Beat, "at">][] = [
  ["work", dave, { expression: "happy", gesture: "relaxed" }],
  ["thinking", dave, { expression: "suspicious", gesture: "think" }],
  ["idea", dave, { expression: "inspired", gesture: "point-up" }],
  ["bug found", dave, { expression: "surprised", gesture: "startle" }],
  ["shipped it", dave, { expression: "delighted", gesture: "open-arms" }],
  ["work, with cap", daveCap, { expression: "smug", gesture: "thumbs-up" }],
  ["day off", daveCasual, { expression: "happy", gesture: "hips" }],
  ["day off", daveCasual, { expression: "delighted", gesture: "open-arms" }],
];

export const Sheet = () => {
  const { type } = useStyle();
  return (
    <Stage>
      {poses.map(([name, design, beat], i) => {
        const [x, y] = [250 + (i % 4) * 473, i < 4 ? 475 : 1005];
        return (
          <g key={i}>
            <Character design={design} x={x} y={y} scale={0.52} acting={[{ at: 0, ...beat }]} />
            <text x={x} y={y + 46} textAnchor="middle" fontSize={30} fontWeight={700} fontFamily={`"${type.display}"`}>{name}</text>
          </g>
        );
      })}
    </Stage>
  );
};
