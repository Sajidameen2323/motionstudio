import { asset, BigWords, Camera, Character, motionAt, oscillate, Sound, Stage, Text, useClock, useCue, useStyle } from "@motionstudio/engine";
import { Burp, COUNTER, DOUGH, DOUGH_SHADE, Kitchen } from "../parts";

const BOWL = { x: 735, y: COUNTER };

export const Claim = () => {
  const { time } = useClock();
  const { palette } = useStyle();
  const burps = useCue("burps");
  const because = useCue("Because");
  const kick = motionAt(time, { from: 0, to: 1, at: burps - 0.25, duration: 0.25, ease: "move" }) - motionAt(time, { from: 0, to: 1, at: burps, duration: 0.7, ease: "bouncy" });
  const top = -245 - time * 34 - kick * 46 + oscillate(time, { period: 1.3, amplitude: 5 });
  const wide = 188 + time * 6 - kick * 14;
  return (
    <>
      <Camera shots={[{ at: 0 }, { at: burps + 0.65 }, { at: burps + 1.5, x: 640, y: 1010, zoom: 1.5, ease: "move" }]}>
        <Stage>
          <Kitchen
            onCounter={
              <g transform={`translate(${BOWL.x} ${BOWL.y + 26})`} stroke={palette.ink} strokeWidth={8} strokeLinejoin="round">
                <path d={`M ${-wide} -150 C ${-wide - 30} ${top + 10} ${-wide * 0.5} ${top} 0 ${top} C ${wide * 0.5} ${top} ${wide + 30} ${top + 10} ${wide} -150 Z`} fill={DOUGH} />
                <path d={`M ${-wide * 0.55} ${top + 64} Q ${-wide * 0.3} ${top + 34} -20 ${top + 34}`} fill="none" stroke="#FFF3D2" strokeWidth={16} strokeLinecap="round" />
                <path d={`M -60 ${top + 92} q 12 12 24 0 M 70 ${top + 80} q 12 12 24 0`} fill="none" stroke={DOUGH_SHADE} />
                <path d="M -205 -170 H 205 C 200 -50 130 0 80 0 H -80 C -130 0 -200 -50 -205 -170 Z" fill={palette.series[2]} />
                <path d="M -222 -186 H 222 V -142 H -222 Z" fill="#7C2AA0" />
              </g>
            }
          >
            <Character
              design="bea" x={290} y={1490} scale={1.1} speaker="bea" shadow={false}
              acting={[
                { at: 0, expression: "neutral", gesture: "present", look: "right" },
                { at: because - 0.15, look: "ahead" },
                { at: because, expression: "neutral", gesture: "relaxed" },
                { at: burps + 0.55, look: "right" },
                { at: burps + 0.8, expression: "smug" },
              ]}
            />
          </Kitchen>
          <Burp x={BOWL.x} y={BOWL.y + 20 + top} at={burps} to={[810, 690]} r={84} />
        </Stage>
      </Camera>
      <Text y={350} size={128} at={-0.6} duration="quick" out={because - 0.1}>{"Why does\ndough rise?"}</Text>
      <BigWords at={burps - 0.08} y={365} height={240} width={800} out={burps + 0.8}>Burps.</BigWords>
      <Sound src={asset("burp.wav")} at={burps} volume={0.6} />
    </>
  );
};
