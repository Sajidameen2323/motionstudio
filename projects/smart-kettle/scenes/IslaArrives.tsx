import { Camera, Character, Environment, motionAt, Sound, Stage, things, useClock, useCue } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { isla } from "../../../cast/isla";
import { percival } from "../../../cast/percival";
import { BUTTON, Counter, cup, FEET, KETTLE, kitchen, KettleFace, PLACES, SmartKettle } from "../parts";

/** Where Percival holds out his cup, and the middle of its rim, where the tea goes in. */
const CUP = { x: 432, y: 738 };
const RIM = { x: CUP.x, y: CUP.y - 44 };

export const IslaArrives = () => {
  const { time } = useClock();
  const still = useCue("still at it");
  const here = useCue("here");
  const used = useCue("used a kettle");
  const pour = here - 1.65;
  const full = motionAt(time, { from: 0, to: 0.85, at: pour + 0.9, duration: 1.1, ease: "linear" });
  return (
    <>
      <Camera shots={[{ at: 0, x: 700, y: 560, zoom: 1.12 }, { at: pour, x: 660, y: 560, zoom: 1.2 }, { at: pour + 0.7, x: 470, y: 600, zoom: 1.62 }, { at: here + 0.1, x: 470, y: 600, zoom: 1.66 }, { at: used, x: 560, y: 560, zoom: 1.3 }]}>
        <Stage>
          <Environment place={kitchen} time="night" ground={FEET} light={false}>
            <Character
              design={dave} x={PLACES.dave} y={FEET} scale={0.95} shadow={false}
              acting={[
                { at: 0, expression: "confused", facing: "left", doing: { do: "press", at: BUTTON } },
                { at: 1.1, expression: "surprised", doing: null, look: "left" },
                { at: used + 0.2, expression: "sad", look: "down-left" },
              ]}
            />
            <Character
              design={isla} x={-230} y={FEET} scale={0.95} speaker="isla" shadow={false} holding={{ right: things.kettle() }}
              acting={[
                { at: 0, walkTo: PLACES.isla, speed: 400, expression: "bored", look: "right", doing: { do: "hold" } },
                { at: still, expression: "bored", look: "right", facing: "right" },
                { at: pour, expression: "neutral", doing: { do: "pour", at: RIM, seconds: 1.2 } },
                { at: used, expression: "smug", look: "right" },
              ]}
            />
            <Character
              design={percival} x={PLACES.percival + 70} y={FEET} scale={0.95} shadow={false} holding={{ right: cup(full) }}
              acting={[
                { at: 0, expression: "bored", look: "right", facing: "right", doing: { do: "hold" } },
                { at: 0.8, expression: "surprised", look: "left", facing: "left" },
                { at: pour - 0.35, expression: "inspired", facing: "left", doing: { do: "give", at: CUP }, look: "down-left" },
                { at: used, expression: "delighted", look: "left" },
              ]}
            />
            <Counter />
            <g transform={`translate(${KETTLE.x} ${KETTLE.y})`}><SmartKettle><KettleFace blink={time > 1.2 && time < 1.35} /></SmartKettle></g>
          </Environment>
        </Stage>
      </Camera>
      {[0.2, 0.45, 0.7, 0.95].map((at) => <Sound key={at} name="step" at={at} volume={0.5} />)}
      <Sound name="clink" at={pour + 0.65} volume={0.35} />
      <Sound name="pour" at={pour + 0.85} volume={0.6} rate={1.2} />
    </>
  );
};
