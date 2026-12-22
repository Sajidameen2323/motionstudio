import { Builder, Film3D, filmLights, keyframesAt, motionAt, surface, useClock, useCue, useStyle, vectors, type FilmLens, type FilmLight } from "@motionstudio/engine";
import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial } from "three";
import { makeWater, waterValues } from "./ShoreWorld";
import { setUniforms } from "./uniforms";
import { Note, SHADOW, shown, Spoken, Veil } from "./Words";

const { noise } = vectors;
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The sea floor from left (deep) to right (land). Distances are squeezed. */
const floorAt = (x: number) => (x < 14 ? -34 * smooth(14, -190, x) ** 0.8 - 0.4 : -0.4 + 1.6 * smooth(14, 22, x));
const DEEP = 40; // of the block, away from the viewer

/** The block of ground, cut open towards the viewer. */
const makeGround = () => {
  const b = new Builder();
  for (let x = -240; x < 90; x += 1.5) {
    const [a, c] = [floorAt(x), floorAt(x + 1.5)];
    b.quad([x, -60, 0], [x + 1.5, -60, 0], [x + 1.5, c, 0], [x, a, 0], "#5B4A39", 0.85 + 0.2 * noise(x * 0.2, 1, 1));
    b.quad([x, a - 1.1, 0.02], [x + 1.5, c - 1.1, 0.02], [x + 1.5, c, 0.02], [x, a, 0.02], "#A08C66");
    for (let z = 0; z > -DEEP * 4; z -= 8) b.quad([x, a, z], [x + 1.5, c, z], [x + 1.5, c, z - 8], [x, a, z - 8], x > 21 ? "#6E7B45" : "#BFAA82", 0.88 + 0.24 * noise(x * 0.25, z * 0.2, 3));
  }
  return b.build();
};
/** An ordinary house with two floors, to show the size. Its ridge is 7.6 metres above the sea. */
const makeHouse = () => {
  const b = new Builder(), wall = "#E3D6B8";
  b.box([0, 2.7, 0], [6.4, 5.4, 7], wall).box([0, 2.75, 0], [6.6, 0.14, 7.2], "#C8B894").box([0, 0.1, 0], [6.9, 0.35, 7.5], "#A89A82");
  b.tiles([0, 7.0, 4.1], [0, 0, -8.2], [4.1, -1.95, 0], "#A5563A", 3, false).tiles([0, 7.0, -4.1], [0, 0, 8.2], [-4.1, -1.95, 0], "#A5563A", 5, false);
  b.tri([-3.2, 5.4, 3.5], [3.2, 5.4, 3.5], [0, 6.9, 3.5], wall);
  for (const y of [1.55, 4.15]) for (const x of [-1.9, 1.9]) { b.box([x, y, 3.52], [1.35, 1.35, 0.08], "#F3EEDF").box([x, y, 3.55], [1.1, 1.1, 0.08], "#35464C").box([x, y, 3.6], [0.07, 1.1, 0.05], "#F3EEDF"); }
  b.box([0, 1.2, 3.53], [1.05, 2.15, 0.1], "#3E6A5B").box([0, 4.15, 3.52], [1.1, 1.3, 0.08], "#35464C");
  for (const z of [-1.8, 1.8]) for (const y of [1.55, 4.15]) b.box([-3.22, y, z], [0.08, 1.2, 1.3], "#35464C");
  return b.build();
};
const LIGHT: FilmLight = { ...filmLights.morning, sun: [-3, 6, 7], color: "#FFF0D8", power: 3.6, horizon: "#B4C6CE", zenith: "#2C5F8C", halo: "#2A2620", haze: "#A6B7BF", clouds: 0.35, thick: 0.0009, exposure: 0.8, shine: "#F6F4EC" };

/** The same wave, seen from the side: the front has to slow down, and what follows catches up and climbs. */
export const Rising = () => {
  const { time } = useClock();
  const { type } = useStyle();
  const piles = useCue("piles up"), ten = useCue("ten metres"), slows = useCue("slows down");
  const parts = useMemo(() => ({ ground: makeGround(), house: makeHouse(), water: makeWater(), cut: new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }) }), []);
  const front = keyframesAt(time, [{ at: 0, value: -118 }, { at: slows, value: -52, ease: "linear" }, { at: piles + 0.3, value: -22 }, { at: ten + 0.35, value: 9.5, ease: "exit" }, { at: 9.4, value: 10.5, ease: "linear" }]);
  const high = keyframesAt(time, [{ at: 0, value: 0.9 }, { at: slows, value: 1.7 }, { at: piles, value: 3.2 }, { at: ten + 0.35, value: 10 }]);
  const long = 12 + 0.42 * Math.max(0, 14 - front); // the wave gets shorter as it slows
  const steep = 0.3 * smooth(3, 10, high);
  const sea = (x: number, z: number) => {
    const s = front + 1.4 * noise(z * 0.12, 4, 2) - x, calm = 0.12 * Math.sin(x * 0.5 + time * 1.3 + z * 0.08) + 0.07 * Math.sin(x * 1.1 - time * 1.7);
    if (s < 0) return calm;
    const rise = smooth(0, long * (0.5 - steep * 0.55), s), after = 1 - 0.35 * smooth(long, long * 5, s);
    return calm + high * rise * after * (1 + 0.035 * smooth(4, 10, high) * Math.sin(x * 0.9 + z * 0.5 + time * 2));
  };
  const surfaceMesh = (() => {
    // The engine of the beach makes rows along z. Here the wave runs along x, so the sheet is a plain grid.
    const p: number[] = [], info: number[] = [], faces: number[] = [], columns = 420, rows = 34;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const x = front - 130 + 175 * (i / columns), z = -DEEP * 4 * (j / rows) ** 1.7, y = sea(x, z), s = front - x;
      p.push(x, y, z); info.push(high > 6 ? (s > -0.3 && s < 7 ? Math.max(0.2, s) : -1) : -1, y - floorAt(x));
      if (i < columns && j < rows) { const a = j * (columns + 1) + i, b = a + columns + 1; faces.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setAttribute("info", new Float32BufferAttribute(info, 2)); g.setIndex(faces); g.computeVertexNormals();
    return g;
  })();
  const cutMesh = (() => {
    const p: number[] = [], c: number[] = [], faces: number[] = [], columns = 420, rows = 12;
    for (let i = 0; i <= columns; i++) {
      const x = front - 130 + 175 * (i / columns), top = sea(x, 0), low = floorAt(x), dry = top < low;
      for (let j = 0; j <= rows; j++) {
        const y = dry ? low : top + (low - top) * (j / rows), d = Math.max(0, top - y);
        p.push(x, y, 0.05);
        const k = Math.exp(-d * 0.11), wave = smooth(0.3, 3, top) * smooth(0.5, 0, (y - 0) / -14), shaft = 0.88 + 0.24 * noise(x * 0.35 - time * 0.4 + y * 0.12, 2, 6);
        c.push((0.012 + 0.05 * k + 0.03 * wave) * shaft, (0.075 + 0.15 * k + 0.04 * wave) * shaft, (0.115 + 0.15 * k + 0.03 * wave) * shaft);
        if (i < columns && j < rows) { const a = i * (rows + 1) + j, b = a + rows + 1; faces.push(a, a + 1, b, b, a + 1, b + 1); }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setAttribute("color", new Float32BufferAttribute(c, 3)); g.setIndex(faces);
    return g;
  })();
  const lead = front + 7 - 15.4; // the camera goes with the front, and stops softly where the house comes in
  const follow = 15.4 + (lead > -6 ? -6 + 6 * Math.tanh((lead + 6) / 6) : lead);
  const away = keyframesAt(time, [{ at: 0, value: 58 }, { at: piles, value: 58 }, { at: ten, value: 66 }, { at: 9.4, value: 64, ease: "linear" }]);
  const lens: FilmLens = { eye: [follow - 1.5, 7.5, away], look: [follow, 7.6, 0], fov: 46, focus: away, blur: 0 };
  setUniforms(parts.water.uniforms, waterValues(lens, LIGHT, time, front));
  const number = Math.min(10, Math.round(high));
  return (
    <>
      <Film3D time={time} light={LIGHT} lens={lens} area={26} middle={[follow, 0, -4]}>
        <mesh geometry={parts.ground} material={surface("ground", { painted: true, grain: 0.12, stain: 0.2, soft: 0 })} receiveShadow />
        <mesh geometry={surfaceMesh} material={parts.water} frustumCulled={false} />
        <mesh geometry={cutMesh} material={parts.cut} frustumCulled={false} />
        <mesh geometry={parts.house} position={[24.2, 1.0, -5]} rotation={[0, -0.12, 0]} material={surface("house", { painted: true, grain: 0.06, stain: 0.2, soft: 0 })} castShadow receiveShadow />
      </Film3D>
      <Veil />
      <div style={{ position: "absolute", left: 0, right: 0, top: 240, textAlign: "center", opacity: shown(time, piles - 0.1, 99), color: "#FFFFFF", fontFamily: `"${type.display}"`, textShadow: SHADOW, transform: `scale(${1 + 0.05 * motionAt(time, { from: 0, to: 1, at: ten, duration: 0.3 })})` }}>
        <div style={{ fontWeight: 800, fontSize: 200, lineHeight: 0.95, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>{number}<span style={{ fontSize: 96, letterSpacing: 0 }}> m</span></div>
        <div style={{ fontWeight: 600, fontSize: 40, marginTop: 10 }}>in places</div>
      </div>
      <Spoken gold={["slows", "ten"]} />
      <Note>Simplified. Distances not to scale.</Note>
    </>
  );
};

