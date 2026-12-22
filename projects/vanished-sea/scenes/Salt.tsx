import { Ambience, asset, motionAt, Scene3D, screenPointAt, useClock, useCue, useFormat, useStyle, viewAt, type Shot3D } from "@motionstudio/engine";
import { useMemo } from "react";
import { GLSL3, Shape, ShaderMaterial, Vector3 } from "three";
import { Frame, shown, Source, Spoken } from "./Overlay";
import { setUniforms } from "./Relief";
import { shaders } from "./shaders";

/** The Eiffel Tower in outline, in kilometres: 330 metres high and 125 wide. */
const tower = () => {
  const half: [number, number][] = [[0.0625, 0], [0.052, 0.03], [0.04, 0.057], [0.04, 0.066], [0.027, 0.115], [0.027, 0.122], [0.014, 0.19], [0.0075, 0.276], [0.009, 0.282], [0.003, 0.296], [0.0012, 0.33]];
  const shape = new Shape();
  shape.moveTo(-0.0625, 0);
  for (const [x, y] of half) shape.lineTo(-x, y);
  for (const [x, y] of half.toReversed()) shape.lineTo(x, y);
  shape.lineTo(0.037, 0);
  shape.absarc(0, 0, 0.037, 0, Math.PI, false);
  shape.lineTo(-0.0625, 0);
  return shape;
};

export const Salt = () => {
  const { time } = useClock();
  const frame = useFormat();
  const { type, palette } = useStyle();
  const three = useCue("three");
  const shots: Shot3D[] = [
    { at: 0, position: [0.55, 0.14, 1.95], target: [0.03, 0.14, 0.1], fov: 30 },
    { at: three - 0.9, position: [0.55, 0.15, 2.15], target: [0.03, 0.16, 0.1], fov: 30 },
    { at: three + 0.75, position: [0.9, 0.5, 14.1], target: [0.05, 1, 0], fov: 33, ease: "move" },
    { at: 4.5, position: [0.85, 0.52, 14.6], target: [0.05, 1, 0], fov: 33 },
  ];
  const { position } = viewAt(time, shots);
  const parts = useMemo(() => {
    const shared = { uTime: { value: 0 }, uDusk: { value: 1 }, uEye: { value: new Vector3() }, uSun: { value: new Vector3(0.75, 0.3, 0.5).normalize() } };
    const make = (ground: number) => new ShaderMaterial({ ...shaders.salt, glslVersion: GLSL3, uniforms: { ...shared, uGround: { value: ground } } });
    return { shared, wall: make(0), ground: make(1), tower: tower(), iron: new ShaderMaterial({ ...shaders.tower, glslVersion: GLSL3, uniforms: shared }) };
  }, []);
  setUniforms(parts.shared, { uTime: time }, position);
  const spot = (x: number, y: number, z = 0.02) => screenPointAt(time, shots, [x, y, z], frame);
  const grown = motionAt(time, { from: 0, to: 3, at: three - 0.55, duration: 1.3, ease: "glide" });
  const [low, high, label] = [spot(-1.25, 0), spot(-1.25, grown), spot(0, 0.36, 0.5)];
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#171A33 0%, #5A3B45 22%, #C77A48 60%)" }} />
      <Scene3D shots={shots}>
        <mesh material={parts.wall} position={[0, 1.5, 0]}><planeGeometry args={[60, 3]} /></mesh>
        <mesh material={parts.ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 15]}><planeGeometry args={[80, 30]} /></mesh>
        <mesh position={[0, 0, 0.5]} material={parts.iron}><shapeGeometry args={[parts.tower]} /></mesh>
      </Scene3D>
      <Frame>
        <svg width={frame.width} height={frame.height} style={{ position: "absolute", opacity: grown > 0.02 ? 1 : 0 }}>
          <g stroke={palette.accent} strokeWidth={7} strokeLinecap="round" fill="none">
            <path d={`M ${low.x} ${low.y} L ${high.x} ${high.y}`} />
            {[0, 1, 2, 3].filter((km) => km <= grown + 0.01).map((km) => {
              const { x, y } = spot(-1.25, km);
              return <path key={km} d={`M ${x - 20} ${y} h 40`} />;
            })}
          </g>
        </svg>
        <div style={{ position: "absolute", left: 0, right: 0, top: 265, textAlign: "center", opacity: shown(time, three, 9), color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 190, lineHeight: 0.95, letterSpacing: "-0.045em", textShadow: "0 3px 22px rgba(0,10,20,0.6)" }}>
          {grown.toFixed(grown > 2.99 ? 0 : 1)}<span style={{ fontSize: 92 }}> km</span>
          <div style={{ fontWeight: 600, fontSize: 40, marginTop: 14, letterSpacing: 0 }}>of salt, in places</div>
        </div>
        <div style={{ position: "absolute", left: label.x, top: label.y, transform: "translate(-50%, -100%)", color: "#FFFFFF", fontFamily: `"${type.body}"`, fontWeight: 700, fontSize: 30, letterSpacing: "0.12em", textAlign: "center", whiteSpace: "nowrap", textShadow: "0 2px 14px rgba(0,0,0,0.8)" }}>EIFFEL TOWER</div>
        <Source opacity={shown(time, three, 9)}>The tower is to scale.</Source>
        <Spoken gold={["salt", "three"]} />
      </Frame>
      <Ambience src={asset("wind.wav")} seconds={4.5} volume={0.2} />
    </>
  );
};
