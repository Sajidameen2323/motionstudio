import { Film3D, filmLights, surface, vectors, type FilmLens, type FilmLight } from "@motionstudio/engine";
import { useMemo } from "react";
import { BufferGeometry, Color, Float32BufferAttribute, GLSL3, ShaderMaterial, Vector3 } from "three";
import { setUniforms } from "./uniforms";
import { makeBoat, makePalm, makeSand, makeTower, sandAt } from "./shoreParts";

const { noise } = vectors;
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const HIGH = 4.4; // of the wave on the beach, in metres

/** How far a place is behind the front of the wave, in metres. Below 0 it has not come yet. */
const behind = (x: number, z: number, front: number) => front + 2.6 * noise(x * 0.09, 3, 1) + 0.9 * noise(x * 0.42, 7, 2) - 1.7 - z;
/** Height of the water, in metres above the sea. */
export const waterAt = (x: number, z: number, time: number, front: number, level = 0) => {
  const calm = 1 - smooth(-2, -120, z) * 0.4;
  let y = level + 0.07 * calm * Math.sin(z * 0.42 + time * 1.1 + 1.6 * noise(x * 0.05, 1, 1)) + 0.05 * Math.sin(z * 0.19 + x * 0.05 + time * 0.7);
  y += 0.15 * smooth(-14, -1, z) * (level < -0.05 ? 0 : 1) * Math.sin(time * 0.75 + x * 0.05); // it breathes on the sand
  const s = behind(x, z, front);
  if (s <= 0) return y;
  const rough = noise(x * 0.32, (z - front) * 0.3, 4 + time * 0.9) - 0.5, small = noise(x * 1.1, (z - front) * 0.9, 9 + time * 1.7) - 0.5;
  return y + HIGH * (0.36 * smooth(0, 1.6, s) + 0.34 * smooth(1, 16, s) + 0.3 * smooth(10, 60, s)) + (rough * 1.0 + small * 0.55) * smooth(0, 3, s) * (1 - 0.6 * smooth(20, 90, s));
};

const COLUMNS = 150, ROWS = 330;
const rowAt = (j: number) => 34 - 62 * (j / ROWS) - 830 * (j / ROWS) ** 5;
/** A sheet of water with rows that get longer towards the horizon. `info` is metres behind the front of the wave, and depth. */
export const waterMesh = (heightAt: (x: number, z: number) => number, info_: (x: number, z: number, y: number) => readonly [number, number], near = 34) => {
  const p = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 3), info = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 2);
  for (let j = 0, k = 0; j <= ROWS; j++) {
    const z = rowAt(j) + near - 34, wide = 34 + Math.max(0, near - z) * 0.75;
    for (let i = 0; i <= COLUMNS; i++, k++) {
      const x = -wide + (2 * wide * i) / COLUMNS, y = heightAt(x, z);
      p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = z;
      const [s, deep] = info_(x, z, y); info[k * 2] = s; info[k * 2 + 1] = deep;
    }
  }
  const faces = new Uint32Array(COLUMNS * ROWS * 6);
  for (let j = 0, k = 0; j < ROWS; j++) for (let i = 0; i < COLUMNS; i++) { const a = j * (COLUMNS + 1) + i, b = a + COLUMNS + 1; faces.set([a, a + 1, b, a + 1, b + 1, b], k); k += 6; }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setAttribute("info", new Float32BufferAttribute(info, 2));
  g.setIndex(Array.from(faces)); g.computeVertexNormals();
  return g;
};

export const makeWater = () => new ShaderMaterial({
  glslVersion: GLSL3,
  uniforms: Object.fromEntries(["uEye", "uSun", "uSunColor", "uHorizon", "uZenith", "uTime", "uFront"].map((name) => [name, { value: name === "uTime" || name === "uFront" ? 0 : new Vector3() }])),
  vertexShader: "in vec2 info; out vec3 vP, vN; out vec2 vInfo; void main() { vP = position; vN = normal; vInfo = info; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: /* glsl */ `precision highp float; in vec3 vP, vN; in vec2 vInfo; out vec4 result;
    uniform vec3 uEye, uSun, uSunColor, uHorizon, uZenith; uniform float uTime, uFront;
    float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return v; }
    float ripple(vec2 p) { return n2(p * vec2(0.55, 1.5) + uTime * vec2(0.12, 0.42)) * 0.55 + n2(p * vec2(1.7, 4.0) - uTime * vec2(0.25, -0.7)) * 0.3 + n2(p * vec2(5.0, 10.0) + uTime * vec2(0.6, 1.1)) * 0.11; }
    void main() {
      float s = vInfo.x, deep = vInfo.y; if (deep < 0.0) discard;
      vec3 ray = vP - uEye; float away = length(ray); ray /= away; float flood = smoothstep(0.0, 1.5, s);
      vec2 q = flood > 0.0 ? vec2(vP.x, vP.z - uFront * 0.93) : vP.xz; float e = 0.03 + away * 0.0035;
      vec2 slope = vec2(ripple(q + vec2(e, 0)) - ripple(q - vec2(e, 0)), ripple(q + vec2(0, e)) - ripple(q - vec2(0, e))) / (2.0 * e) * mix(0.12, 0.55, flood);
      vec3 n = normalize(normalize(vN) + vec3(-slope.x, 0.0, -slope.y));
      float facing = max(dot(-ray, n), 0.0), edge = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
      vec3 back = reflect(ray, n); back.y = abs(back.y);
      float sunny = max(dot(back, uSun), 0.0);
      vec3 sky = mix(uHorizon, uZenith, pow(clamp(back.y * 1.35, 0.0, 1.0), 0.6));
      vec3 clear = mix(vec3(0.10, 0.17, 0.15), vec3(0.012, 0.065, 0.085), smoothstep(0.1, 2.2, deep)); // shallow over sand, then deep
      vec3 muddy = mix(vec3(0.115, 0.088, 0.056), vec3(0.045, 0.058, 0.052), smoothstep(15.0, 110.0, s)) * (0.7 + 0.6 * n2(q * vec2(0.5, 0.25)));
      vec3 body = mix(clear, muddy, flood) * (0.75 + 0.6 * max(dot(n, uSun), 0.0));
      vec3 color = mix(body, sky, edge * mix(0.85, 0.6, flood)) + uSunColor * (pow(sunny, 420.0) * 1.6 + pow(sunny, 60.0) * 0.07);
      // Foam: a thin lace where the calm sea ends, and a torn white front that thins out behind.
      float lace = smoothstep(0.22, 0.02, deep) * smoothstep(0.3, 0.62, fbm(vP.xz * vec2(1.6, 3.0) + uTime * 0.1)) * (1.0 - flood);
      vec2 f = vec2(q.x * 0.75, q.y * 0.5 + vP.y * 1.3) + vec2(0.0, uTime * 0.35); float warp = fbm(f * 0.8 + uTime * 0.15), torn = 1.0 - abs(2.0 * fbm(f * 1.5 + 2.2 * warp) - 1.0) * 1.9, fine = fbm(vec2(q.x * 5.0, q.y * 3.4 + vP.y * 7.0) + uTime * vec2(0.3, 1.1));
      float much = mix(0.80, 0.34, smoothstep(0.5, 9.0, s)) * mix(1.0, 0.55, smoothstep(15.0, 80.0, s));
      float foam = flood * smoothstep(1.12 - much, 1.36 - much, torn * 0.62 + fine * 0.72) * (0.55 + 0.6 * fine);
      foam = clamp(max(foam, lace * 0.8), 0.0, 1.0);
      vec3 white = vec3(0.62, 0.62, 0.59) * (0.52 + 0.7 * max(dot(n, uSun), 0.0)) * (0.35 + 1.1 * fine);
      result = vec4(mix(color, white, foam), 1.0);
    }`,
});
export const vec = (c: string) => { const { r, g, b } = new Color(c); return new Vector3(r, g, b); };

/** Early light over the sea, and the harder light of two hours later. */
export const EARLY: FilmLight = { ...filmLights.morning, sun: [2.6, 2.5, -9], color: "#FFD3A0", power: 4.6, horizon: "#DDBFA0", zenith: "#2F6C9E", halo: "#6A3E20", haze: "#C2B6A8", clouds: 0.25, exposure: 0.74, thick: 0.0016 };
export const LATER: FilmLight = { ...filmLights.morning, sun: [6.5, 6.4, -7], color: "#FFF0D8", power: 4.6, horizon: "#A9BDC9", zenith: "#2F638F", halo: "#33302A", haze: "#9FB0B8", clouds: 0.45, shine: "#F6F4EC", exposure: 0.76, thick: 0.0018 };

export const waterValues = (lens: FilmLens, light: FilmLight, time: number, front = -9999) => ({
  uEye: new Vector3(...lens.eye), uSun: new Vector3(...light.sun).normalize(), uSunColor: vec(light.color).multiplyScalar(light.power), uHorizon: vec(light.horizon), uZenith: vec(light.zenith), uTime: time, uFront: front,
});

const PALMS = [
  { seed: "a", tall: 8.3, lean: 0.9, at: [-4.3, 8.5], turn: -0.15 }, { seed: "b", tall: 7.2, lean: -0.7, at: [-6.6, 2.6], turn: 0.3 },
  { seed: "c", tall: 7.6, lean: 0.9, at: [4.9, 3.6], turn: 0.25 }, { seed: "d", tall: 8.4, lean: -1.4, at: [11, 3.5], turn: 0.1 }, { seed: "e", tall: 9, lean: 1.5, at: [-12, 4], turn: 0.2 },
] as const;

/** The same beach for the calm, the wave, and today. `front` is where the wave has come to, on the z axis. */
export const ShoreWorld = ({ time, lens, light, front = -9999, cover = 0, level = 0, tower = false, tremble = 0 }: { time: number; lens: FilmLens; light: FilmLight; front?: number; cover?: number; level?: number; tower?: boolean; tremble?: number }) => {
  const parts = useMemo(() => ({ sand: makeSand(), boat: makeBoat(), tower: makeTower(), palms: PALMS.map((p) => ({ ...p, ...makePalm(p.seed, p.tall, p.lean) })), water: makeWater() }), []);
  const sea = useMemo(() => waterMesh((x, z) => waterAt(x, z, time, front, level), (x, z, y) => [behind(x, z, front), y - sandAt(x, z)]), [time, front, level]);
  setUniforms(parts.water.uniforms, waterValues(lens, light, time, front));

  const [bx, bz] = [-0.35, 6.2], ground = sandAt(bx, bz) - 0.16;
  const afloat = behind(bx, bz, front), lifted = smooth(0.4, 5, afloat), pushed = Math.max(0, afloat - 1) * 0.55;
  const surfaceHere = waterAt(bx, bz + pushed, time, front) - 0.8;
  const wind = 1 + 1.6 * smooth(-30, 5, front - 5);
  return (
    <Film3D time={time} light={light} lens={lens} area={17} middle={[0, 2, 7]} dust={{ color: "#A9AEA6", much: cover }}>
      <mesh geometry={parts.sand} material={surface("sand", { painted: true, grain: 0.035, stain: 0.2, bump: 0.4, soft: 0 })} receiveShadow />
      <mesh geometry={sea} material={parts.water} frustumCulled={false} />
      <group position={[bx, Math.max(ground, ground + (surfaceHere - ground) * lifted), bz + pushed]} rotation={[-0.055 + lifted * 0.3 * Math.sin(afloat * 0.35 + 0.4), 0.95 + lifted * 0.05 * afloat, -0.05 + lifted * 0.22 * Math.sin(afloat * 0.5)]}>
        <mesh geometry={parts.boat} material={surface("boat", { painted: true, hold: "self", grain: 0.03, stain: 0.3, double: true })} castShadow receiveShadow />
      </group>
      {tower ? <mesh geometry={parts.tower} position={[2.7, sandAt(2.7, 1.5) - 0.1, 1.5]} material={surface("tower", { painted: true, hold: "self", rough: 0.6 })} castShadow receiveShadow /> : null}
      {parts.palms.map((p, i) => {
        const sway = 0.012 * wind * (Math.sin(time * 1.1 + i * 1.7) + 0.5 * Math.sin(time * 2.3 + i)) + tremble * 0.02 * Math.sin(time * 41 + i * 2);
        return (
          <group key={p.seed} position={[p.at[0], sandAt(p.at[0], p.at[1]) - 0.1, p.at[1]]} rotation={[sway * 0.5, p.turn, sway]}>
            <mesh geometry={p.trunk} material={surface("trunk", { painted: true, hold: "self", grain: 0.05, stain: 0.3 })} castShadow receiveShadow />
            <group position={[...p.top]} rotation={[sway * 2.2, 0.03 * Math.sin(time * 1.4 + i), sway * 3]}>
              <mesh position={[-p.top[0], -p.top[1], -p.top[2]]} geometry={p.crown} material={surface("crown", { painted: true, hold: "self", double: true, soft: 0.6, rough: 0.6 })} castShadow receiveShadow />
            </group>
          </group>
        );
      })}
    </Film3D>
  );
};
