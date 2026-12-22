import { Camera, Character, Environment, Sound, Stage, useCue, useNarration } from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { marcus } from "../../../cast/marcus";

/** A wet street at night. The camera then rises, out of the rain. */
export const Street = () => {
  const lines = useNarration();
  const answer = lines[1]?.at ?? 0;
  const above = useCue("above");
  const leave = answer + (lines[1]?.seconds ?? 0) - 0.1;
  return (
    <Camera
      shots={[
        { at: 0, x: 900, y: 540, zoom: 1.08 }, { at: answer, x: 985, y: 570, zoom: 1.16 },
        { at: leave, x: 985, y: 570, zoom: 1.16 }, { at: leave + 1.5, x: 985, y: -900, zoom: 1.1, ease: "move" },
      ]}
    >
      <Stage background="transparent">
        <Environment place="city" time="night" weather="rain">
          <Character
            design={dave} x={690} y={940} scale={0.86} speaker="dave"
            acting={[
              { at: 0, expression: "sad", gesture: "relaxed", look: "up" },
              { at: 0.7, expression: "worried", gesture: "shrug", look: "right" },
              { at: answer, expression: "confused", gesture: "relaxed", look: "right" },
              { at: above + 0.3, expression: "surprised", look: "up", glasses: "down" },
            ]}
          />
          <Character
            design={marcus} x={1270} y={940} scale={0.86} speaker="marcus"
            acting={[
              { at: 0, expression: "smug", gesture: "relaxed", look: "ahead" },
              { at: 1.6, expression: "smug", look: "left" },
              { at: answer - 0.1, expression: "smug", gesture: "peace", look: "left" },
              { at: above - 0.15, expression: "happy", gesture: "point-up", look: "up" },
            ]}
          />
        </Environment>
      </Stage>
      <Sound name="whoosh" at={leave + 0.45} />
    </Camera>
  );
};
