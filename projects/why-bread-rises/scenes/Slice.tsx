import { asset, Camera, Character, motionAt, Particles, Sound, Stage, useClock, useCue, useStyle } from "@motionstudio/engine";
import { BreadSlice, Burp, COUNTER, CRUST, Kitchen } from "../parts";

export const Slice = () => {
  const { time } = useClock();
  const { palette } = useStyle();
  const holes = useCue("holes");
  const old = useCue("Old");
  const excuse = useCue("Excuse");
  const bite = old + 1.45;
  const burp = excuse - 0.75;
  const toMouth = motionAt(time, { from: 0, to: 1, at: bite - 0.35, duration: 0.35, ease: "move" }) - motionAt(time, { from: 0, to: 1, at: bite + 0.3, duration: 0.5, ease: "move" });
  return (
    <>
      <Camera shots={[{ at: 0 }]}>
        <Stage>
          <Kitchen
            onCounter={
              <g transform={`translate(190 ${COUNTER + 26}) scale(0.8)`} stroke={palette.ink} strokeWidth={8} strokeLinejoin="round">
                <rect x={-230} y={-26} width={460} height={34} rx={12} fill="#E8B27A" />
                <path d="M -150 -26 C -200 -90 -180 -180 20 -180 C 200 -180 215 -90 180 -26 Z" fill={CRUST} />
                <path d="M -60 -150 q 30 30 14 70 M 30 -158 q 30 30 14 70 M 116 -142 q 24 26 10 60" fill="none" stroke="#FFDFA8" strokeWidth={14} strokeLinecap="round" />
              </g>
            }
          >
            <Character
              design="bea" x={510} y={1560} scale={1.35} speaker="bea" shadow={false}
              holding={{ right: <g transform={`translate(${20 + toMouth * 80} ${-40 + toMouth * 70}) scale(0.88)`}><BreadSlice id="slice" bitten={time >= bite} /></g> }}
              acting={[
                { at: 0, expression: "neutral", gesture: "explain", look: "ahead" },
                { at: holes - 0.2, look: "right" },
                { at: old - 0.1, look: "ahead", expression: "neutral" },
                { at: bite - 0.35, gesture: "think", expression: "happy", look: "right" },
                { at: bite + 0.3, gesture: "explain", expression: "smug", look: "ahead" },
                { at: burp, expression: "surprised", duration: 0.12 },
                { at: excuse - 0.05, expression: "neutral", look: "ahead" },
                { at: excuse + 0.95, expression: "smug" },
              ]}
            />
          </Kitchen>
          <Particles kind="dust" x={540} y={1080} at={bite} count={14} colors={["#FFEBC2", CRUST]} />
          <Burp x={510} y={1040} at={burp} to={[760, 420]} r={100} seconds={2} />
        </Stage>
      </Camera>
      <Sound name="tick" at={bite} volume={0.5} rate={0.7} />
      <Sound src={asset("burp.wav")} at={burp} volume={0.6} rate={1.15} />
    </>
  );
};
