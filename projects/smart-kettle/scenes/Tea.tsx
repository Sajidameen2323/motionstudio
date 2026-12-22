import { Camera, Character, Environment, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { percival } from "../../../cast/percival";
import { BUTTON, Counter, cup, FEET, KETTLE, KettleFace, kitchen, PLACES, SmartKettle } from "../parts";

export const Tea = () => {
  const { time } = useClock();
  const tea = useCue("tea");
  const great = useCue("great");
  const smart = useCue("smart");
  const wide = great - 0.12;
  return (
    <>
      <Camera shots={[{ at: 0, x: 690, y: 560, zoom: 1.6 }, { at: wide, x: 700, y: 550, zoom: 1.72 }, { at: wide + 0.001, x: 960, y: 570, zoom: 1.16 }, { at: smart + 0.1, x: 960, y: 570, zoom: 1.16 }, { at: smart + 0.6, x: 940, y: 560, zoom: 1.28 }]}>
        <Stage>
          <Environment place={kitchen} ground={FEET}>
            <Character
              design={percival} x={PLACES.percival} y={FEET} scale={0.95} speaker="percival" shadow={false} holding={{ right: cup(0) }}
              acting={[
                { at: 0, expression: "neutral", facing: 0.3, look: "down-right", doing: { do: "hold" } },
                { at: 0.35, look: "right", expression: "neutral" },
                { at: tea - 0.35, expression: "inspired", look: "up-right" },
                { at: great + 0.15, expression: "neutral", look: "right", facing: "right" },
                { at: smart + 0.2, expression: "suspicious", look: "right" },
              ]}
            />
            <Character
              design={dave} x={PLACES.dave} y={FEET} scale={0.95} speaker="dave" shadow={false}
              acting={[
                { at: 0, expression: "happy", look: "left", facing: "left" },
                { at: great - 0.15, expression: "delighted", gesture: "explain", look: "left" },
                { at: smart - 0.72, expression: "delighted", doing: { do: "press", at: BUTTON } },
                { at: smart + 0.5, expression: "delighted", gesture: "hips", doing: null, look: "left" },
              ]}
            />
            <Counter />
            <g transform={`translate(${KETTLE.x} ${KETTLE.y})`}>
              <SmartKettle on={time >= smart}><KettleFace blink={time > smart + 0.55 && time < smart + 0.68} /></SmartKettle>
            </g>
          </Environment>
        </Stage>
      </Camera>
      <Sound name="tick" at={smart - 0.02} volume={0.5} />
      <Sound name="chime" at={smart + 0.04} volume={0.45} rate={1.15} />
    </>
  );
};
