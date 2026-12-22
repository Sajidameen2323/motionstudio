import { Camera, Character, Environment, motionAt, Sound, Stage, useClock, useCue } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { percival } from "../../../cast/percival";
import { Counter, cup, FEET, KETTLE, kitchen, KettleFace, Notice, PLACES, SmartKettle, Words } from "../parts";

const DEMANDS = ["1 capital letter", "1 number", "1 hieroglyph"];

export const Terms = () => {
  const { time } = useClock();
  const password = useCue("password");
  const have = useCue("i have not");
  const mother = useCue("mother");
  const also = useCue("it also");
  const glyph = useCue("hieroglyph");
  const rows = [password + 0.2, password + 0.4, glyph];
  const close = have - 0.1;
  const wide = { x: 965, y: 560, zoom: 1.14 };
  return (
    <>
      <Camera shots={[{ at: 0, ...wide }, { at: close, ...wide }, { at: close + 0.001, x: 660, y: 530, zoom: 1.7 }, { at: also - 0.1, x: 660, y: 520, zoom: 1.95 }, { at: also - 0.099, ...wide }, { at: glyph + 0.9, x: 975, y: 540, zoom: 1.24 }]}>
        <Stage>
          <Environment place={kitchen} time="sunset" ground={FEET}>
            <Character
              design={percival} x={PLACES.percival - 30} y={FEET} scale={0.95} speaker="percival" shadow={false} holding={{ right: cup(0) }}
              acting={[
                { at: 0, expression: "bored", facing: "right", look: "right", doing: { do: "hold" } },
                { at: password, expression: "surprised", look: { x: 0.8, y: -0.4 } },
                { at: have - 0.15, expression: "angry", look: "right" },
                { at: mother - 0.1, expression: "angry", look: "ahead", facing: 0.15, pose: { handL: { x: 10, y: -236 }, shapeL: "open" }, duration: 0.3 },
                { at: also, expression: "bored", look: "right", facing: "right" },
                { at: glyph + 0.15, expression: "surprised", look: { x: 0.8, y: -0.4 } },
              ]}
            />
            <Character
              design={dave} x={PLACES.dave + 85} y={FEET} scale={0.95} speaker="dave" shadow={false}
              acting={[
                { at: 0, expression: "worried", facing: "left", look: "left", gesture: "relaxed" },
                { at: password - 0.35, doing: { do: "point", at: { x: KETTLE.x, y: 310 } } },
                { at: also - 0.3, expression: "worried", doing: null, look: "up-left", gesture: "think" },
                { at: glyph - 0.1, expression: "happy", gesture: "shrug", look: "left" },
              ]}
            />
            <Counter />
            <g transform={`translate(${KETTLE.x} ${KETTLE.y})`}>
              <SmartKettle><KettleFace blink={time % 2.3 > 2.15} /></SmartKettle>
              <g transform="translate(0 -342)">
                <Notice at={password} width={500} height={270}>
                  <Words y={-88} size={44} color="#7DF9E1">Your password needs</Words>
                  {DEMANDS.map((text, i) => {
                    const grow = motionAt(time, { from: 0, to: 1, at: rows[i] ?? 0, duration: 0.25, ease: "overshoot" });
                    return (
                      <g key={text} transform={`translate(-190 ${-28 + i * 62}) scale(${grow})`}>
                        <rect x={-14} y={-16} width={30} height={30} rx={6} fill="none" stroke="#FFD23F" strokeWidth={6} />
                        <Words x={40} y={14} size={42} weight={700} anchor="start" color="#FFFFFF">{text}</Words>
                      </g>
                    );
                  })}
                </Notice>
              </g>
            </g>
          </Environment>
        </Stage>
      </Camera>
      <Sound name="pop" at={password} volume={0.5} />
      {rows.map((at, i) => <Sound key={at} name={i === 2 ? "chime" : "tick"} at={at} volume={0.4} rate={1 + i * 0.12} />)}
    </>
  );
};
