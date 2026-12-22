import { Builder, createRandom, Film3D, filmLights, motionAt, surface, useClock, useCue, useStyle, Water3D, type FilmLight } from "@motionstudio/engine";
import { useMemo } from "react";
import { Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { Note, SHADOW, shown, Spoken, Veil } from "./Words";

const NIGHT: FilmLight = { ...filmLights.night, power: 0.7, fill: 0.7, horizon: "#22364A", zenith: "#060D1A", haze: "#142334", clouds: 0.25, thick: 0.0035, exposure: 1.15 };
const makeLamp = () => {
  const cup = new Builder(), light = new Builder();
  cup.tube([[0, 0.0, 0], [0, 0.05, 0]], 0.2, "#6A4A2E", 14);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; cup.tri([0.12 * Math.cos(a), 0.04, 0.12 * Math.sin(a)], [0.12 * Math.cos(a + 0.6), 0.04, 0.12 * Math.sin(a + 0.6)], [0.3 * Math.cos(a + 0.3), 0.14, 0.3 * Math.sin(a + 0.3)], "#C98F6A"); }
  light.tube([[0, 0.06, 0], [0, 0.13, 0], [0, 0.2, 0]], 0.06, "#FFB65C", 8);
  return { cup: cup.build(), light: light.build() };
};
const LAMPS = (() => {
  const r = createRandom("lamps");
  return Array.from({ length: 900 }, (_, i) => { const far = 5 + 135 * r.range(`d${i}`, 0, 1) ** 1.75; return { x: r.range(`x${i}`, -1, 1) * (3 + far * 0.52), z: 6 - far, turn: r.range(`t${i}`, 0, 6), seed: r.range(`s${i}`, 0, 6.28), size: r.range(`k${i}`, 0.8, 1.15) }; });
})();

/** The film develops its picture before effects of a parent run, so the places are handed over while drawing. */
const setPlaces = (meshes: readonly InstancedMesh[], places: readonly Matrix4[]) => {
  for (const mesh of meshes) { places.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.instanceMatrix.needsUpdate = true; }
};

/** One small light after the other, and no end to them. */
export const Loss = () => {
  const { time } = useClock();
  const { type } = useStyle();
  const thirty = useCue("thirty five");
  const lamp = useMemo(() => makeLamp(), []);
  const meshes = useMemo(() => {
    const many = [
      new InstancedMesh(lamp.cup, surface("cup", { painted: true, hold: "self", double: true, bump: 0, glow: "#FF9A45", glowing: 0.12 }), LAMPS.length),
      new InstancedMesh(lamp.light, surface("#FFC070", { hold: "self", bump: 0, glow: "#FF9A3C", glowing: 9 }), LAMPS.length),
    ];
    for (const mesh of many) mesh.frustumCulled = false;
    return many;
  }, [lamp]);
  const places = LAMPS.map((l) => new Matrix4().compose(
    new Vector3(l.x + 0.1 * Math.sin(time * 0.4 + l.seed) + 0.09 * time, 0.012 * Math.sin(time * 1.3 + l.seed * 3), l.z + 0.08 * Math.cos(time * 0.33 + l.seed)),
    new Quaternion().setFromEuler(new Euler(0.05 * Math.sin(time * 1.1 + l.seed), l.turn + 0.1 * time, 0.05 * Math.cos(time * 0.9 + l.seed))), new Vector3(l.size, l.size, l.size),
  ));
  setPlaces(meshes, places);
  const up = motionAt(time, { from: 0, to: 1, at: 0, duration: 7.6, ease: "move" });
  return (
    <>
      <Film3D time={time} light={NIGHT} water={0} area={12} middle={[0, 0, -4]} lens={{ eye: [0, 0.85 + 4.6 * up, 5.2 + 1.2 * up], look: [0, 0.35 + 0.2 * up, -6 - 8 * up], fov: 46, focus: 8 + 14 * up, blur: 0.14 }}>
        <Water3D height={0} />
        {meshes.map((mesh, i) => <primitive key={i} object={mesh} />)}
      </Film3D>
      <Veil />
      <div style={{ position: "absolute", left: 0, right: 0, top: 250, textAlign: "center", opacity: shown(time, thirty, 99), color: "#FFFFFF", fontFamily: `"${type.display}"`, textShadow: SHADOW }}>
        <div style={{ fontWeight: 800, fontSize: 176, lineHeight: 0.95, letterSpacing: "-0.04em" }}>35,000+</div>
        <div style={{ fontWeight: 600, fontSize: 40, marginTop: 14 }}>people in Sri Lanka</div>
      </div>
      <Spoken />
      <Note>Symbolic picture</Note>
    </>
  );
};
