import {
  Animate, BarChart, Character, Stage, styles, StyleProvider, Text, Treatment, useFormat, useStyle, type StyleName,
} from "@motionstudio/engine";
import { AbsoluteFill } from "remotion";

const Sample = () => {
  const { id, palette, shape } = useStyle();
  const line = { stroke: shape.outline > 0 ? palette.ink : "none", strokeWidth: shape.outline };
  return (
    <>
      <Stage>
        <Animate enter="pop" at={-1} idle="float"><circle cx={1640} cy={230} r={110} fill={palette.series[1]} {...line} /></Animate>
        <Character design="juno" x={430} y={1000} scale={0.95} acting={[{ at: 0, expression: "happy", gesture: "present" }]} />
        <BarChart x={860} y={430} width={930} height={470} at={-1} highlight="Cheetah" items={[{ label: "Cheetah", value: 104 }, { label: "Horse", value: 70 }, { label: "Human", value: 44 }]} />
      </Stage>
      <Text at={-1} y={170} size={130} x={110} align="left" width={1400}>{id}</Text>
    </>
  );
};

/** The same scene in every style. Only the style differs. */
export const StylesPreview = () => {
  const { width, height } = useFormat();
  const names = Object.keys(styles) as StyleName[];
  const columns = 4;
  const scale = 1 / columns;
  return (
    <AbsoluteFill style={{ backgroundColor: "#111111" }}>
      {names.map((name, index) => (
        <div
          key={name}
          style={{
            position: "absolute", width, height, transform: `scale(${scale * 0.985})`, transformOrigin: "0 0", overflow: "hidden",
            left: (index % columns) * width * scale, top: (Math.floor(index / columns) + 0.5) * height * scale,
          }}
        >
          <StyleProvider style={name}><Treatment><Sample /></Treatment></StyleProvider>
        </div>
      ))}
    </AbsoluteFill>
  );
};
