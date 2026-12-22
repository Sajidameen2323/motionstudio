import { breathAt, Builder, createRandom, Figure, Film3D, standing, surface, vectors, walkAt, type FilmLens, type FilmLight, type Vec3 } from "@motionstudio/engine";
import { useMemo } from "react";
import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { EARLY, makeWater, waterMesh, waterValues } from "./ShoreWorld";
import { setUniforms } from "./uniforms";

const { noise } = vectors;
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const TOP = -20;
const pathX = (z: number) => 0.5 * Math.sin((z - TOP) * 0.16);
/** Slope of the path is even where people walk, so that their feet meet it. */
const along = (z: number) => (z > TOP ? 17 - 0.17 * (z - TOP) : 17 - 0.04 * (TOP - z) - 17 * smooth(TOP - 5, TOP - 34, z));
/** A headland by the sea. */
export const hillAt = (x: number, z: number) => {
  const side = Math.abs(x - pathX(z)), off = smooth(0.9, 3, side);
  const hill = along(z) - 0.012 * Math.max(0, side - 1.5) ** 2.1 + off * (0.7 * noise(x * 0.18, z * 0.18, 3) + 0.2 * noise(x * 0.8, z * 0.8, 5) - 0.25);
  return Math.max(hill, -3);
};
const makeHill = () => {
  const p: number[] = [], c: number[] = [], faces: number[] = [], columns = 260, rows = 300;
  const [grass, dry, path, sand] = ["#5E7A38", "#8B9150", "#B39A70", "#CDB98F"].map((k) => new Color(k)) as [Color, Color, Color, Color];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const u = (i / columns) * 2 - 1, v = j / rows, x = 26 * u + 120 * u ** 5, z = 26 - 60 * v - 330 * v ** 4;
    const y = hillAt(x, z); p.push(x, y, z);
    const col = grass.clone().lerp(dry, 0.75 * noise(x * 0.22, z * 0.22, 7)).lerp(path, z > TOP - 2 ? 1 - smooth(0.45, 0.95, Math.abs(x - pathX(z)) + 0.3 * noise(x * 2, z * 2, 1)) : 0).lerp(sand, 1 - smooth(1.2, 2.3, y));
    c.push(col.r, col.g, col.b);
    if (i < columns && j < rows) { const a = j * (columns + 1) + i, b = a + columns + 1; faces.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setAttribute("color", new Float32BufferAttribute(c, 3)); g.setIndex(faces); g.computeVertexNormals();
  return g;
};
const makeGrass = () => {
  const b = new Builder(), r = createRandom("grass");
  for (let i = 0; i < 15000; i++) {
    const z = r.range(`z${i}`, -27, 19), x = pathX(z) + r.pick(`s${i}`, [-1, 1]) * (0.85 + 9 * r.range(`x${i}`, 0, 1) ** 1.6), y = hillAt(x, z) - 0.03;
    const turn = r.range(`t${i}`, 0, 6.28), high = r.range(`h${i}`, 0.08, 0.27), w = 0.011, [cx, cz] = [Math.cos(turn), Math.sin(turn)];
    for (const k of [-1, 0, 1]) {
      // Both sides, each with light from above. One sheet seen from behind would be black.
      const p: Vec3 = [x - cx * w + k * 0.03, y, z - cz * w], q: Vec3 = [x + cx * w + k * 0.03, y, z + cz * w], tip: Vec3 = [x + k * 0.06 + 0.07 * cz, y + high * (1 - 0.2 * Math.abs(k)), z + 0.07 * cx];
      const color = r.pick(`c${i}${k}`, ["#6B8A3E", "#7F9A4B", "#A3A35C", "#5F7E3A"]), shade = r.range(`b${i}`, 0.85, 1.12), up: Vec3 = [0, 1, 0];
      b.tri(p, q, tip, color, [up, up, up], shade); b.tri(q, p, tip, color, [up, up, up], shade);
    }
  }
  return b.build();
};
const MORNING: FilmLight = { ...EARLY, sun: [-6, 4.6, -6.5], color: "#FFE2B8", power: 5, horizon: "#C3CDD0", zenith: "#2F72AA", halo: "#46341F", haze: "#C4CBCB", thick: 0.0011, clouds: 0.4, exposure: 0.8 };
const REST = standing;

/** Two people, seen from behind, on their way up. `top` is the later moment: they have arrived. */
export const Hill = ({ time, top }: { time: number; top: boolean }) => {
  const parts = useMemo(() => {
    return { hill: makeHill(), grass: makeGrass(), water: makeWater() };
  }, []);
  const lens: FilmLens = top
    ? { eye: [0.9 - 0.05 * time, hillAt(0, -13) + 2.9 + 0.28 * time, -11.5 + 0.12 * time], look: [0.0, 16.9 - 0.05 * time, TOP - 6], fov: 44, focus: 9, blur: 0.06 }
    : { eye: [0.5, hillAt(0, 7) + 1.9 + 0.1 * time, 6.6 - 0.75 * time], look: [0.15, hillAt(0, -4) + 1.35, -5 - 0.75 * time], fov: 46, focus: 6, blur: 0.12 };
  const sea = useMemo(() => waterMesh((x, z) => 0.12 * Math.sin(z * 0.2 + time + x * 0.05) + 0.06 * Math.sin(x * 0.3 - time * 1.2), (x, z, y) => [-1, y - hillAt(x, z)], 40), [time]);
  setUniforms(parts.water.uniforms, waterValues(lens, MORNING, time));
  const person = (x: number, z: number, size: number, step: number, start: number) => {
    // The body is smaller, so it takes more and shorter steps for the same way.
    const gait = { step, speed: 1.08 / size, start, lean: 0.12, arms: 0.85, ground: (_: number, ahead: number) => 0.17 * ahead };
    const { at, ...body } = walkAt(time, { turn: Math.PI, ...gait });
    // `ground` already lifts the feet and hips with the slope, so the figure itself stays at the height where it began.
    const gone = -at[2] * size;
    return { ...body, size, at: [x, along(z) + 0.01, z - gone] as Vec3 };
  };
  const still = (x: number, z: number, size: number, seed: number, turn: number) => ({
    at: [x, hillAt(x, z) + 0.01, z] as Vec3, size, turn: Math.PI + turn, rest: REST,
    pose: { ...standing, chest: [0.02 * breathAt(time, seed + 3), 0.05 + 0.014 * breathAt(time, seed), 0] as Vec3, head: [0.05 * breathAt(time * 0.6, seed + 1), 0.06, 0.02 * breathAt(time, seed + 5)] as Vec3 },
  });
  const [adult, child] = top ? [still(-0.25, TOP + 0.4, 0.97, 1, -0.05), still(0.42, TOP + 0.55, 0.68, 4, 0.12)] : [person(-0.3, 1.6, 0.97, 0.56, 0.1), person(0.4, 1.1, 0.68, 0.62, 0.55)];
  return (
    <Film3D time={time} light={MORNING} lens={lens} area={13} middle={top ? [0, 16, TOP + 2] : [0, 14, -2]}>
      <mesh geometry={parts.hill} material={surface("hill", { painted: true, grain: 0.05, stain: 0.25, soft: 0 })} receiveShadow />
      <mesh geometry={parts.grass} material={surface("grass", { painted: true, bump: 0, soft: 0.5 })} receiveShadow />
      <mesh geometry={sea} material={parts.water} frustumCulled={false} />
      <Figure {...adult} dress={{ woman: true, sleeve: "rolled" }} cloth={{ shirt: "#A8443C", trousers: "#5B5F6B", skin: "#7A5238", hair: "#1B1614", belt: "#5B5F6B" }} cell={0.012} />
      <Figure {...child} dress={{ sleeve: "rolled" }} cloth={{ shirt: "#D9C06A", trousers: "#38506B", skin: "#7A5238", hair: "#1B1614" }} cell={0.012} />
    </Film3D>
  );
};
