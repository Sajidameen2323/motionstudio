import { keyframesAt, motionAt, Scene3D, screenPointAt, useClock, useCue, useFormat, useStyle, viewAt, type Shot3D } from "@motionstudio/engine";
import { OceanWorld, placed } from "./OceanWorld";
import { Name, Note, SHADOW, shown, Spoken, Veil } from "./Words";

/** The edge of the sea floor jumps, and the ocean above it with it. */
export const Quake = () => {
  const { time } = useClock();
  const frame = useFormat();
  const { type } = useStyle();
  const lifts = useCue("lifts"), nine = useCue("magnitude");
  const shots: Shot3D[] = [
    { at: 0, position: [-2.6, 4.7, 5.0], target: [5.9, -0.9, 0.2], fov: 42 },
    { at: lifts + 0.1, position: [0.1, 2.9, 4.4], target: [5.6, -0.5, -0.4], fov: 42 },
    { at: 10.5, position: [-0.7, 3.4, 4.7], target: [5.4, -0.6, -0.4], fov: 42 },
  ];
  const eye = viewAt(time, shots).position;
  const run = motionAt(time, { from: 0, to: 1, at: lifts - 0.1, duration: 1.5, ease: "enter" });
  const lift = keyframesAt(time, [{ at: lifts - 0.12, value: 0 }, { at: lifts + 0.4, value: 0.3, ease: "fall" }, { at: lifts + 2.4, value: 0.26 }]);
  const shake = time < lifts - 0.05 ? 0 : 15 * Math.exp(-(time - lifts + 0.05) * 1.7);
  const { x, y } = screenPointAt(time, shots, placed(95.6, 5.0, eye, 0.42), frame);
  return (
    <>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${Math.sin(time * 83) * shake}px, ${Math.cos(time * 71) * shake}px) scale(${1 + shake * 0.0022})` }}>
        <Scene3D shots={shots} background="#0B1B2B"><OceanWorld time={time} eye={eye} gone={0} lift={lift} run={run} /></Scene3D>
      </div>
      <Veil />
      <div style={{ opacity: shown(time, -1, lifts - 0.4) }}><Name x={Math.min(x, 900)} y={y}>SUMATRA</Name></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 235, textAlign: "center", opacity: shown(time, nine - 0.05, 99), color: "#FFFFFF", fontFamily: `"${type.display}"`, textShadow: SHADOW }}>
        <div style={{ fontWeight: 600, fontSize: 44 }}>Magnitude</div>
        <div style={{ fontWeight: 800, fontSize: 200, lineHeight: 0.95, letterSpacing: "-0.04em" }}>9.1</div>
      </div>
      <Spoken gold={["lifts", "nine", "one"]} />
      <Note>Heights exaggerated</Note>
    </>
  );
};
