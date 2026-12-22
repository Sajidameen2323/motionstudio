import { Character, Draw, oscillate, Sound, Stage, Text, useClock, useCue } from "@motionstudio/engine";
import { marcus } from "../../../cast/marcus";
import { Astronaut, Sky } from "../parts";

export const Belief = () => {
  const { time } = useClock();
  const most = useCue("most");
  const none = useCue("no gravity");
  const nope = useCue("nope");
  return (
    <>
      <Sky>
        <g transform={`translate(1310 ${610 + oscillate(time, { period: 5, amplitude: 26 })}) rotate(${12 + oscillate(time, { period: 7, amplitude: 7 })}) scale(0.92)`}><Astronaut /></g>
        <Character
          design={marcus} x={520} y={1330} scale={1.45} speaker="narrator" shadow={false}
          acting={[
            { at: 0, expression: "neutral", gesture: "relaxed", look: "ahead" },
            { at: 0.4, gesture: "present", look: "right" },
            { at: most, expression: "bored", gesture: "shrug", look: "ahead" },
            { at: none + 0.6, expression: "suspicious", gesture: "relaxed", look: "up-right" },
            { at: nope, expression: "smug", look: "ahead", action: "shake" },
          ]}
        />
      </Sky>
      <Text x={1310} y={150} size={120} width={900} by="all" reveal="pop" at={none}>No gravity?</Text>
      <Stage background="transparent">
        <Draw d="M 960 176 C 1120 140 1420 150 1668 124" at={nope} duration="quick" stroke="#FF6B6B" strokeWidth={22} />
      </Stage>
      <Sound name="pop" at={none} volume={0.35} />
      <Sound name="thud" at={nope + 0.05} volume={0.6} />
    </>
  );
};
