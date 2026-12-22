import {
  Animate, Character, Environment, Move3D, places, Scene3D, screenPointAt, Solid, Sound, Stage, useClock, useCue, useFormat,
  useNarration, useStyle, type PlaceDrawing, type Shot3D, type Vec3,
} from "@motionstudio/engine";
import { dave } from "../../../cast/dave";
import { marcus } from "../../../cast/marcus";

/** The built-in space without its painted planets, because these are real 3D ones. */
const emptySpace: PlaceDrawing = (setting) => places.space(setting).filter(({ depth }) => depth !== 0.2);

const SUN: Vec3 = [-1.2, 2, 0];
const SATURN: Vec3 = [7.4, 2.1, 0.5];

const Label = ({ point, shots, text, at, out, lift }: { point: Vec3; shots: readonly Shot3D[]; text: string; at: number; out?: number; lift: number }) => {
  const { palette } = useStyle();
  const { time } = useClock();
  const { x, y } = screenPointAt(time, shots, point, useFormat());
  return (
    <Animate enter="pop" at={at} {...(out === undefined ? {} : { out })}>
      <g transform={`translate(${x} ${y})`} stroke={palette.surface} strokeWidth={6} strokeLinecap="round">
        <path d={`M 0 0 L 44 ${-lift} L 74 ${-lift}`} fill="none" />
        <text x={90} y={-lift + 18} fontSize={54} stroke="none" fill={palette.surface}>{text}</text>
      </g>
    </Animate>
  );
};

/** 2D characters on the moon, looking at a 3D solar system. Sizes and distances are not to scale. */
export const Planets = () => {
  const { time } = useClock();
  const format = useFormat();
  const lines = useNarration();
  const [sun, earths, ring] = [useCue("sun"), useCue("earths"), useCue("ring")];
  const asked = lines[1]?.at ?? 0;
  const told = lines[2]?.at ?? 0;
  const shots: Shot3D[] = [
    { at: 0, position: [1.6, 1.8, 17], target: [1.8, 0.9, 0] },
    { at: asked, position: [1.9, 1.8, 15.6], target: [2, 0.95, 0] },
    { at: told + 0.2, position: [6, 2.4, 8], target: [5.9, 1.15, 0] },
    { at: told + 4, position: [6.4, 2.6, 7.6], target: [6.1, 1.2, 0] },
  ];
  const orbit = (radius: number, start: number, speed: number): Vec3 => {
    const angle = start + time * speed;
    return [SUN[0] + Math.cos(angle) * radius, SUN[1] - 0.15, Math.sin(angle) * radius * 0.8];
  };
  const earth = orbit(4.7, 0.3, 0.03);
  const glow = screenPointAt(time, shots, SUN, format);
  return (
    <>
      <Stage>
        <Environment place={emptySpace} ground={880} />
        <radialGradient id="corona"><stop offset="0.3" stopColor="#FFB62E" stopOpacity="0.75" /><stop offset="1" stopColor="#FF7A2E" stopOpacity="0" /></radialGradient>
        <circle cx={glow.x} cy={glow.y} r={glow.size * (3.5 + Math.sin(time * 1.4) * 0.08)} fill="url(#corona)" />
      </Stage>
      <Scene3D shots={shots} lighting="space">
        <Solid shape="ball" size={3.6} position={SUN} finish="glow" color="#FFC53D" />
        <Solid shape="ball" size={0.42} position={orbit(2.8, -0.35, 0.08)} finish="matte" color="#B7A99A" />
        <Solid shape="ball" size={0.62} position={orbit(3.7, -0.25, 0.05)} finish="matte" color="#E9B36A" />
        <Solid shape="ball" size={0.7} position={earth} finish="plastic" color="#3F8FE0" />
        <Solid shape="ball" size={0.5} position={orbit(6, -0.28, 0.028)} finish="matte" color="#D9603B" />
        <Move3D position={SATURN} rotation={[18, 0, -14]}>
          <Solid shape="ball" size={[1.5, 1.4, 1.5]} finish="matte" color="#E8C27A" />
          <Solid shape="ring" size={[2.9, 2.9, 0.22]} rotation={[90, 0, 0]} finish="matte" color="#CDA768" />
          <Solid shape="ring" size={[3.7, 3.7, 0.16]} rotation={[90, 0, 0]} finish="matte" color="#F3DFB0" />
        </Move3D>
      </Scene3D>
      <Stage background="transparent">
        <Label point={[SUN[0] + 1.2, SUN[1] + 1.35, 0]} shots={shots} text="Sun" at={sun} out={asked + 0.2} lift={50} />
        <Label point={[earth[0] + 0.15, earth[1] + 0.3, earth[2]]} shots={shots} text="Earth" at={earths} out={asked + 0.2} lift={120} />
        <Label point={[SATURN[0] + 0.3, SATURN[1] + 0.62, SATURN[2]]} shots={shots} text="Saturn" at={told} lift={70} />
        <Character
          design={marcus} x={250} y={1010} scale={0.6} speaker="marcus"
          acting={[
            { at: 0, expression: "smug", gesture: "relaxed", look: "up-right" },
            { at: sun - 0.3, expression: "happy", gesture: "point-right", look: "up-right" },
            { at: earths + 0.2, expression: "smug", gesture: "explain", look: "right" },
            { at: told - 0.1, expression: "happy", gesture: "point-right", look: "up-right" },
            { at: told + 1.6, expression: "smug", gesture: "peace", look: "right" },
          ]}
        />
        <Character
          design={dave} x={640} y={1020} scale={0.6} speaker="dave"
          acting={[
            { at: 0, expression: "delighted", gesture: "startle", look: "up" },
            { at: 0.9, expression: "inspired", gesture: "relaxed", look: "up" },
            { at: earths + 0.3, expression: "surprised", look: "up-right" },
            { at: ring - 0.5, expression: "confused", gesture: "point-right", look: "up-right" },
            { at: told + 0.3, expression: "neutral", gesture: "relaxed", look: "up-right" },
            { at: told + 2, expression: "suspicious", gesture: "think", look: "up-right" },
          ]}
        />
      </Stage>
      <Sound name="pop" at={sun} />
      <Sound name="pop" at={earths} />
      <Sound name="pop" at={told} />
    </>
  );
};
