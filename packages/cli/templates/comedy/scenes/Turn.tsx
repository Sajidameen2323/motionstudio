import { Burst, Camera, Character, Environment, groundOf, Particles, Sound, SpeechBubble, Stage, useFormat, useNarration, useStyle } from "@motionstudio/engine";

/** Three alarms in a row. The calm voice is the joke, so nothing else moves while it speaks. */
const ALARMS = [0.5, 0.85, 1.15];

export const Turn = () => {
  const { width, height } = useFormat();
  const { palette } = useStyle();
  const size = Math.min(width, height) / 1080;
  const ground = groundOf({ width, height }) + 12 * size;
  const line = useNarration()[0];
  const after = (line?.at ?? 1.6) + (line?.seconds ?? 1.5);
  const desk = { x: width * 0.68, y: ground - 330 * size };
  return (
    <>
      <Camera shots={[{ at: 0 }, { at: after, zoom: 1 }, { at: after + 0.6, x: width * 0.42, y: ground - 420 * size, zoom: width > height ? 1.25 : 1.04 }]} shake={ALARMS.map((at) => ({ at, strength: 16 }))}>
        <Stage>
          <Environment place="room" time="sunset">
            <g transform={`translate(${desk.x} ${ground}) scale(${size})`} stroke={palette.ink} strokeWidth={8} strokeLinejoin="round">
              <path d="M -190 -170 H 190 M -160 -170 V 0 M 160 -170 V 0" fill="none" strokeWidth={22} />
              <rect x={-150} y={-390} width={300} height={196} rx={16} fill="#39324F" />
              <path d="M -40 -190 H 40" />
              <text x={0} y={-262} textAnchor="middle" fontSize={96} stroke="none" fill={palette.accent}>:(</text>
            </g>
            {ALARMS.map((at, i) => (
              <Burst key={at} x={desk.x + (i - 1) * 120 * size} y={desk.y - 90 * size} at={at} kind="lines" color={palette.accent} />
            ))}
            <Particles kind="smoke" x={desk.x} y={desk.y - 60 * size} at={0.9} duration={4} />
            <Character
              design="juno" x={width * 0.36} y={ground} scale={0.9 * size} speaker="juno"
              acting={[
                { at: 0, expression: "happy", gesture: "relaxed", look: "right" },
                { at: 0.5, expression: "surprised", gesture: "startle", look: "right" },
                { at: 1.5, expression: "bored", gesture: "relaxed", look: "ahead" },
                { at: after + 0.8, expression: "worried", look: "right" },
              ]}
            />
          </Environment>
        </Stage>
      </Camera>
      <SpeechBubble x={width * 0.58} y={height * 0.33} at={after + 0.9} thought>{"It worked\nyesterday."}</SpeechBubble>
      {ALARMS.map((at) => <Sound key={at} name="thud" at={at} volume={0.7} />)}
      <Sound name="pop" at={after + 0.9} />
    </>
  );
};
