import { Builder, createRandom, Film3D, filmLights, surface, vectors, Water3D, type FilmLight, type Vec3 } from "@motionstudio/engine";
import { useMemo } from "react";
import { makePalm } from "./shoreParts";

const GREY: FilmLight = { ...filmLights.overcast, horizon: "#A9B0B2", zenith: "#6D7A82", haze: "#9CA5A8", clouds: 0.8, thick: 0.011, exposure: 0.98, shine: "#F1F2EC", colour: 0.78 };
/** An ordinary passenger coach, 16 metres long, along z. Painted rust red. Not a copy of the real one. */
const makeCoach = (seed: string) => {
  const b = new Builder(), r = createRandom(seed), L = 8;
  for (const s of [-1, 1]) {
    b.box([s * 1.4, 1.5, 0], [0.09, 0.95, 2 * L], "#7C3B2C").box([s * 1.4, 2.95, 0], [0.09, 0.42, 2 * L], "#7C3B2C").box([s * 1.45, 1.96, 0], [0.05, 0.07, 2 * L], "#C9B27C");
    for (let i = 0; i <= 12; i++) b.box([s * 1.4, 2.35, -L + 0.1 + (i * (2 * L - 0.2)) / 12], [0.09, 0.85, 0.42], "#7C3B2C", undefined, r.range(`p${i}${s}`, 0.85, 1.1));
    for (const z of [-L + 0.75, L - 0.75]) b.box([s * 1.42, 1.98, z], [0.1, 1.9, 0.85], "#4A2820");
  }
  for (const s of [-1, 1]) b.box([0, 2.1, s * L], [2.8, 2.1, 0.09], "#6F3527").box([0, 1.95, s * (L + 0.03)], [0.8, 1.8, 0.08], "#33211C");
  const n = 12; // the round roof
  for (let i = 0; i < n; i++) { const p = (k: number, z: number): Vec3 => { const a = Math.PI * (k / n); return [1.5 * Math.cos(a), 3.12 + 0.6 * Math.sin(a), z]; }; b.quad(p(i, -L - 0.1), p(i + 1, -L - 0.1), p(i + 1, L + 0.1), p(i, L + 0.1), "#8C8B84"); b.quad(p(i, L + 0.1), p(i + 1, L + 0.1), p(i + 1, -L - 0.1), p(i, -L - 0.1), "#5E5D58"); }
  b.box([0, 0.98, 0], [2.7, 0.16, 2 * L], "#3A3430").box([0, 0.75, 0], [0.5, 0.35, 2 * L - 1], "#2E2A27");
  for (const z of [-5.4, 5.4]) { b.box([0, 0.55, z], [2.0, 0.3, 2.6], "#2A2725"); for (const w of [-0.9, 0.9]) for (const s of [-1, 1]) b.tube([[s * 0.66, 0.45, z + w], [s * 0.8, 0.45, z + w]], 0.45, "#3B3734", 18); }
  return b.build();
};
const makeLand = () => {
  const b = new Builder(), r = createRandom("mud");
  for (let x = -40; x < 40; x += 1.4) for (let z = -75; z < 26; z += 1.4) {
    const h = (u: number, v: number) => -0.18 + 0.52 * (vectors.noise(u * 0.13, v * 0.1, 3) - 0.35) + 0.16 * vectors.noise(u * 0.6, v * 0.6, 9);
    b.quad([x, h(x, z + 1.4), z + 1.4], [x + 1.4, h(x + 1.4, z + 1.4), z + 1.4], [x + 1.4, h(x + 1.4, z), z], [x, h(x, z), z], "#7D7159", 0.85 + 0.25 * vectors.noise(x * 0.4, z * 0.4, 5));
  }
  // Rails that no longer run straight, and their sleepers.
  const way = (t: number, s: number): Vec3 => [1.9 + 2.4 * Math.sin(t * 2.6) * t + s * 0.8, 0.24 + 0.9 * Math.max(0, Math.sin(t * 5.2 - 1.2)) * t * t * (s > 0 ? 1 : 0.45), 21 - 38 * t];
  for (const s of [-1, 1]) b.tube(Array.from({ length: 70 }, (_, i) => way(i / 69, s)), 0.07, "#5A453A", 6);
  for (let i = 0; i < 34; i++) { if (r.range(`g${i}`, 0, 1) < 0.2) continue; const t = i / 34, m = vectors.mix(way(t, -1), way(t, 1), 0.5); b.place([m[0] + r.range(`x${i}`, -0.5, 0.5) * t, 0.12, m[2]], r.range(`a${i}`, -0.5, 0.5) * t).box([0, 0, 0], [2.5, 0.14, 0.24], "#4E4133"); }
  b.place([0, 0, 0]);
  for (let i = 0; i < 150; i++) { const x = r.range(`px${i}`, -14, 14), z = r.range(`pz${i}`, -40, 14); b.place([x, 0.12, z], r.range(`py${i}`, 0, 6.3), r.range(`pr${i}`, -0.15, 0.15)).box([0, 0, 0], [r.range(`pl${i}`, 0.5, 2.6), 0.05, r.range(`pw${i}`, 0.08, 0.24)], r.pick(`pc${i}`, ["#6E5D47", "#8A7A62", "#544636"])); }
  return b.build();
};
const PALMS = [[-6.5, -4, 9, 1.8], [7.8, -9, 10.5, -1.4], [-9, -16, 10, 0.8], [5.6, -24, 9.5, 1.2], [-4, -31, 11, -1], [11.5, -19, 10, -2.2], [-13, -27, 9, 1.4], [1, -42, 10, 0.6], [14, -36, 11, -0.8], [-9, -46, 10, 1]] as const;
const COACHES: { at: Vec3; turn: Vec3 }[] = [
  { at: [-1.5, 0.35, -9.5], turn: [0.03, 1.02, 0.42] }, { at: [4.6, 1.5, -23], turn: [-0.03, -0.7, 1.45] }, { at: [-3.4, 0.15, -34], turn: [0.02, 1.0, -0.22] },
];

/** After the water: coaches beside their rails, among palms. Nobody is shown. */
export const Train = ({ time }: { time: number }) => {
  const parts = useMemo(() => ({ land: makeLand(), coaches: COACHES.map((c, i) => ({ ...c, mesh: makeCoach(`c${i}`) })), palms: PALMS.map(([x, z, tall, lean], i) => ({ x, z, turn: i * 1.3, ...makePalm(`t${i}`, tall, lean) })) }), []);
  return (
    <Film3D time={time} light={GREY} water={0} area={24} middle={[0, 2, -12]} lens={{ eye: [2.6 - 0.32 * time, 3.1, 15.5 - 0.25 * time], look: [0.2 - 0.1 * time, 2.9, -14], fov: 46, focus: 25, blur: 0.08 }}>
      <Water3D height={0} />
      <mesh geometry={parts.land} material={surface("mud", { painted: true, grain: 0.05, stain: 0.35, rough: 0.7, soft: 0 })} receiveShadow castShadow />
      {parts.coaches.map((c, i) => <mesh key={i} geometry={c.mesh} position={[...c.at]} rotation={[...c.turn]} material={surface("coach", { painted: true, hold: "self", grain: 0.05, stain: 0.45, soot: 0.25, double: true })} castShadow receiveShadow />)}
      {parts.palms.map((p, i) => (
        <group key={i} position={[p.x, -0.1, p.z]} rotation={[0, p.turn, 0.006 * Math.sin(time * 1.2 + i)]}>
          <mesh geometry={p.trunk} material={surface("trunk", { painted: true, hold: "self", grain: 0.05, stain: 0.3 })} castShadow receiveShadow />
          <mesh geometry={p.crown} material={surface("crown", { painted: true, hold: "self", double: true, soft: 0.6, rough: 0.6 })} castShadow receiveShadow />
        </group>
      ))}
    </Film3D>
  );
};
