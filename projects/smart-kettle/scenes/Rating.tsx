import { Camera, Character, Environment, motionAt, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { percival } from "../../../cast/percival";
import { Counter, cup, FEET, KETTLE, kitchen, KettleFace, Notice, PLACES, SmartKettle, Words } from "../parts";

const STAR = "M 0 -38 L 11 -13 L 38 -10 L 18 9 L 24 36 L 0 22 L -24 36 L -18 9 L -38 -10 L -11 -13 Z";

export const Rating = () => {
  const { time } = useClock();
  const bliss = useCue("magnificent");
  const wants = useCue("it wants");
  const rate = useCue("rate");
  const verdict = useCue("one star");
  const asks = wants - 0.4;
  const given = verdict + 0.8;
  const star = motionAt(time, { from: 0, to: 1, at: given, duration: 0.3, ease: "overshoot" });
  const wide = { x: 900, y: 545, zoom: 1.2 };
  return (
    <>
      <Camera shots={[{ at: 0, x: 660, y: 520, zoom: 1.9 }, { at: asks - 0.02, x: 670, y: 520, zoom: 1.75 }, { at: asks, ...wide }, { at: verdict - 0.35, ...wide }, { at: verdict - 0.349, x: 660, y: 510, zoom: 1.9 }, { at: given - 0.12, x: 660, y: 510, zoom: 1.98 }, { at: given - 0.119, x: 985, y: 520, zoom: 1.6 }]}>
        <Stage>
          <Environment place={kitchen} time="night" ground={FEET} light={false}>
            <Character
              design={isla} x={PLACES.isla} y={FEET} scale={0.95} shadow={false}
              acting={[{ at: 0, expression: "smug", gesture: "hips", look: "right", facing: "right" }, { at: rate, expression: "bored" }, { at: verdict + 0.5, expression: "happy" }]}
            />
            <Character
              design={percival} x={PLACES.percival} y={FEET} scale={0.95} speaker="percival" shadow={false} holding={{ right: cup(time < 1 ? 0.85 : 0.6) }}
              acting={[
                // Already sipping as the scene opens.
                { at: -1, expression: "neutral", facing: "right", doing: { do: "drink", seconds: 1 } },
                { at: bliss - 0.2, expression: "happy", look: "ahead", facing: 0.25, pose: { lidL: 0.03, lidR: 0.03, nod: -0.25 } },
                { at: wants + 0.3, expression: "bored", look: "right", facing: "right" },
                { at: verdict - 0.3, expression: "bored", look: "ahead", facing: 0.2, duration: 0.25 },
              ]}
            />
            <Character
              design={dave} x={PLACES.dave} y={FEET} scale={0.95} speaker="dave" shadow={false}
              acting={[
                { at: 0, expression: "worried", look: "left", facing: "left" },
                { at: asks + 0.1, expression: "surprised", look: "up-left" },
                { at: wants, expression: "worried", gesture: "shrug", look: "left" },
                { at: given, expression: "sad", gesture: "relaxed", look: "down-left" },
              ]}
            />
            <Counter />
            <g transform={`translate(${KETTLE.x} ${KETTLE.y})`}>
              <SmartKettle><KettleFace sad={time > given + 0.3} /></SmartKettle>
              <g transform="translate(0 -342)">
                <Notice at={asks} width={470} height={170}>
                  <Words y={-26} size={46} color="#7DF9E1">Rate your tea!</Words>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <g key={i} transform={`translate(${(i - 2) * 84} 42)`}>
                      <path d={STAR} fill="none" stroke="#B9D7E8" strokeWidth={6} strokeLinejoin="round" />
                      {i === 0 ? <path d={STAR} transform={`scale(${star})`} fill="#FFD23F" stroke="#FFD23F" strokeWidth={6} strokeLinejoin="round" /> : null}
                    </g>
                  ))}
                </Notice>
              </g>
            </g>
          </Environment>
        </Stage>
      </Camera>
      <Sound name="sip" at={0.1} volume={0.55} />
      <Sound name="clink" at={1.3} volume={0.2} />
      <Sound name="chime" at={asks} volume={0.45} rate={1.15} />
      <Sound name="tick" at={given} volume={0.6} />
      <Sound name="sting" at={given + 0.3} volume={0.7} />
    </>
  );
};
