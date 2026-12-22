import { Animate, BarChart, Character, Environment, Sound, Stage, Text, useClock, useMotion, useStyle } from "@motionstudio/engine";
import { AbsoluteFill } from "remotion";

const TURN = 2.3;

export const Race = () => {
  const { id, palette, shape } = useStyle();
  const { time } = useClock();
  const line = { stroke: shape.outline > 0 ? palette.ink : "none", strokeWidth: shape.outline };
  const reveal = useMotion({ from: 100, to: 0, at: TURN, duration: "medium", ease: "move" });
  return (
    <>
      {time < TURN + 1 ? (
        <>
          <Stage>
            <Environment place="countryside">
              <Character design="juno" x={1380} y={940} acting={[{ at: 0, expression: "happy", look: "left" }, { at: 0.7, action: "wave" }]} />
            </Environment>
          </Stage>
          <Text x={130} y={200} size={100} align="left" width={1200} at={0.2}>{id}</Text>
        </>
      ) : null}
      <AbsoluteFill style={{ clipPath: `inset(0 0 0 ${reveal}%)` }}>
        <Stage>
          <Animate enter="pop" at={TURN + 0.3} idle="float"><circle cx={1640} cy={215} r={105} fill={palette.series[1]} {...line} /></Animate>
          <Animate enter="drop" at={TURN + 0.45} idle="sway"><rect x={1420} y={150} width={130} height={130} rx={shape.radius} fill={palette.series[0]} {...line} /></Animate>
          <Character design="juno" x={400} y={1000} acting={[{ at: 0, expression: "smug", gesture: "hips" }, { at: TURN + 0.5, gesture: "present", look: "right" }]} />
          <BarChart x={830} y={420} width={960} height={500} at={TURN + 0.4} highlight="Cheetah" suffix=" km/h" items={[{ label: "Cheetah", value: 104 }, { label: "Horse", value: 70 }, { label: "Human", value: 44 }]} />
        </Stage>
        <Text x={110} y={170} size={96} align="left" width={1250} at={TURN + 0.2}>Who is fastest?</Text>
      </AbsoluteFill>
      <Sound name="whoosh" at={TURN + 0.2} volume={0.6} />
    </>
  );
};
