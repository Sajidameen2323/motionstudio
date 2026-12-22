import { Camera, Character, Environment, keyframesAt, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { percival } from "../../../cast/percival";
import { Counter, cup, FEET, KETTLE, kitchen, PLACES, SmartKettle, Words } from "../parts";

export const Update = () => {
  const { time } = useClock();
  const boiling = useCue("boiling");
  const updating = useCue("updating");
  const line = useCue("it's a kettle");
  // The bar nearly arrives. Then it thinks again.
  const back = updating + 0.5;
  const done = keyframesAt(time, [
    { at: 0, value: 0.12 }, { at: 0.5, value: 0.31 }, { at: boiling + 0.2, value: 0.42 }, { at: back - 0.1, value: 0.97 }, { at: back, value: 0.97 }, { at: back + 0.15, value: 0.02, ease: "snap" },
  ]);
  const face = line - 0.25;
  const screen = { x: KETTLE.x, y: KETTLE.y - 148 };
  return (
    <>
      <Camera shots={[{ at: 0, x: 900, y: 600, zoom: 1.7 }, { at: updating - 0.3, x: 900, y: 600, zoom: 1.7 }, { at: updating, ...screen, zoom: 3 }, { at: face, ...screen, zoom: 3.2 }, { at: face + 0.001, x: 690, y: 540, zoom: 1.75 }, { at: line + 1, x: 690, y: 530, zoom: 1.9 }]}>
        <Stage>
          <Environment place={kitchen} ground={FEET}>
            <Character
              design={percival} x={PLACES.percival} y={FEET} scale={0.95} speaker="percival" shadow={false} holding={{ right: cup(0) }}
              acting={[
                { at: 0, expression: "neutral", facing: "right", look: { x: 0.9, y: 0.3 }, doing: { do: "hold" } },
                { at: line - 0.35, expression: "bored", look: "right" },
                { at: line + 0.5, expression: "bored", look: "ahead", facing: 0.3 },
              ]}
            />
            <Character
              design={dave} x={PLACES.dave} y={FEET} scale={0.95} speaker="dave" shadow={false}
              acting={[{ at: 0, expression: "delighted", gesture: "hips", facing: "left", look: { x: -0.9, y: 0.35 } }, { at: line - 0.4, expression: "worried" }]}
            />
            <Counter />
            <g transform={`translate(${KETTLE.x} ${KETTLE.y})`}>
              <SmartKettle>
                <Words y={-28} size={25} color="#7DF9E1">{time < back + 0.1 ? "Update 1 of 47" : "Update 1 of 48"}</Words>
                <rect x={-76} y={-6} width={152} height={22} rx={11} fill="#0A1C2F" />
                <rect x={-72} y={-2} width={Math.max(14, 144 * done)} height={14} rx={7} fill="#3BCEAC" />
                <Words y={46} size={20} weight={600} color="#B9D7E8">Do not unplug</Words>
              </SmartKettle>
            </g>
          </Environment>
        </Stage>
      </Camera>
      <Sound name="whoosh" at={updating - 0.1} volume={0.3} />
      {[0, 0.12, 0.24, 0.36].map((after, i) => <Sound key={after} name="tick" at={updating + after} volume={0.35} rate={1 + i * 0.12} />)}
      <Sound name="sting" at={back + 0.05} volume={0.6} />
    </>
  );
};
