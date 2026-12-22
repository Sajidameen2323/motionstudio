import { AddEquation, BufferGeometry, Color, CustomBlending, Float32BufferAttribute, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, Scene, ShaderMaterial, SrcAlphaFactor, Vector2, Vector3, ZeroFactor, type PerspectiveCamera, type Texture } from "three";
import type { Vec3 as V } from "./view";

/** One soft ball of steam, smoke or dust. Many of them together make a cloud. */
export interface Puff { at: V; size: number; seed: number; /** 0 to 1. */ much: number; light: string; dark: string; /** Turn of the ball, in radians. */ turn?: number }
interface Air { depth: Texture | null; sun: Vector3; haze: Vector3; thick: number; time: number; size: Vector2 }

const CLOUD = new ShaderMaterial({
  glslVersion: GLSL3, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  // Colour is laid over the picture. Alpha keeps the blur of the lens that is stored there.
  blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  uniforms: { uDepth: { value: null }, uSun: { value: new Vector3() }, uHaze: { value: new Vector3() }, uThick: { value: 0 }, uTime: { value: 0 }, uSize: { value: new Vector2() }, uNear: { value: 0 }, uFar: { value: 0 } },
  vertexShader: "in vec4 puff; in vec3 lit; in vec3 dim; out vec4 vPuff; out vec2 vQ; out vec3 vLit, vDim; out float vAway; void main() { vPuff = puff; vQ = uv; vLit = lit; vDim = dim; vec4 p = viewMatrix * vec4(position, 1.0); vAway = -p.z; gl_Position = projectionMatrix * p; }",
  fragmentShader: `precision highp float; in vec4 vPuff; in vec2 vQ; in vec3 vLit, vDim; in float vAway; out vec4 result;
    uniform sampler2D uDepth; uniform vec3 uSun, uHaze; uniform float uThick, uTime, uNear, uFar; uniform vec2 uSize;
    float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return v; }
    void main() {
      float r = length(vQ); if (r > 1.0 || vAway < 0.2) discard;
      float c = cos(vPuff.z), s = sin(vPuff.z); vec2 q = mat2(c, -s, s, c) * vQ;
      vec2 home = q * 1.7 + vPuff.x * vec2(7.3, 3.9);
      float n = fbm(home + 0.6 * fbm(home * 1.7 + uTime * 0.08));
      float thick = smoothstep(0.98, 0.25, r + (0.5 - n) * 1.15);
      // Bulges: the noise is also the height of the surface, lit from the side of the sun.
      float e = 0.09; vec2 slope = vec2(fbm(home + vec2(e, 0.0)) - n, fbm(home + vec2(0.0, e)) - n) / e; slope = mat2(c, s, -s, c) * slope;
      vec3 bulge = normalize(vec3(vQ * 0.85 - slope * 0.5, 0.75));
      float lit = clamp(dot(bulge, uSun) * 0.62 + 0.42, 0.0, 1.0) * (0.7 + 0.5 * n);
      float d = texture(uDepth, gl_FragCoord.xy / uSize).r; float there = uNear * uFar / (uFar - d * (uFar - uNear));
      float soft = clamp((there - vAway) / vPuff.w, 0.0, 1.0) * smoothstep(0.25, 1.2, vAway);
      vec3 color = mix(mix(vDim, vLit, lit), uHaze, 1.0 - exp(-uThick * vAway));
      result = vec4(color, clamp(thick * vPuff.y * soft, 0.0, 1.0));
    }`,
});

const linear = new Map<string, Color>();
const paint = (c: string) => { let k = linear.get(c); if (!k) { k = new Color(c); linear.set(c, k); } return k; };

/** Everything in the air, far ones first. Call `done` after drawing. */
export const smokeOf = (puffs: readonly Puff[], camera: PerspectiveCamera, { depth, sun, haze, thick, time, size }: Air) => {
  const [right, up, eye] = [new Vector3().setFromMatrixColumn(camera.matrixWorld, 0), new Vector3().setFromMatrixColumn(camera.matrixWorld, 1), camera.position];
  const sorted = puffs.filter((p) => p.much > 0.003 && p.size > 0).map((p) => ({ p, away: Math.hypot(p.at[0] - eye.x, p.at[1] - eye.y, p.at[2] - eye.z) })).sort((a, b) => b.away - a.away);
  const [position, uv, puff, lit, dim, index]: [number[], number[], number[], number[], number[], number[]] = [[], [], [], [], [], []];
  sorted.forEach(({ p }, i) => {
    const [l, d] = [paint(p.light), paint(p.dark)];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      position.push(p.at[0] + (right.x * x + up.x * y) * p.size, p.at[1] + (right.y * x + up.y * y) * p.size, p.at[2] + (right.z * x + up.z * y) * p.size);
      uv.push(x, y); puff.push(p.seed, p.much, p.turn ?? 0, p.size * 0.7); lit.push(l.r, l.g, l.b); dim.push(d.r, d.g, d.b);
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3)); g.setAttribute("uv", new Float32BufferAttribute(uv, 2)); g.setAttribute("puff", new Float32BufferAttribute(puff, 4)); g.setAttribute("lit", new Float32BufferAttribute(lit, 3)); g.setAttribute("dim", new Float32BufferAttribute(dim, 3)); g.setIndex(index);
  const seen = sun.clone().transformDirection(camera.matrixWorldInverse);
  for (const [name, value] of Object.entries({ uDepth: depth, uSun: seen, uHaze: haze, uThick: thick, uTime: time, uSize: size, uNear: camera.near, uFar: camera.far })) { const u = CLOUD.uniforms[name]; if (u) u.value = value; }
  const mesh = new Mesh(g, CLOUD); mesh.frustumCulled = false;
  return { scene: new Scene().add(mesh), done: () => { g.dispose(); } };
};

const wave = (x: number) => { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
/**
 * A column that never stops: puffs leave `from` at a steady pace, rise, drift and grow, and are gone after `life` seconds. Give the list to `smoke` of `Film3D`.
 * @capability 3d
 * @preview film-lights
 * @example <Film3D smoke={smokeColumn(time, { from: [0, 2, 0], rise: [0.3, 1, 0], every: 0.2, life: 3, size: [0.3, 1.5], much: 0.4, light: "#EDEAE2", dark: "#8E8F90", seed: 1 })} />
 */
export const smokeColumn = (time: number, o: { from: V; rise: V; every: number; life: number; size: readonly [number, number]; much: number; light: string; dark: string; seed: number; wild?: number; move?: V }): Puff[] => {
  const list: Puff[] = [];
  const last = Math.floor(time / o.every), first = Math.ceil((time - o.life) / o.every);
  for (let i = first; i <= last; i++) {
    const age = time - i * o.every, k = age / o.life, w = o.wild ?? 0.3, h = (n: number) => wave(i * 1.37 + n * 9.1 + o.seed) - 0.5;
    const born = i * o.every, slow = o.life * (1 - Math.exp(-k * 1.6)) / 1.6; // it slows down as it rises
    const m = o.move ?? [0, 0, 0];
    const size = o.size[0] + (o.size[1] - o.size[0]) * Math.pow(k, 0.7);
    list.push({ at: [0, 1, 2].map((q) => (o.from[q] ?? 0) + (m[q] ?? 0) * born + (o.rise[q] ?? 0) * slow + h(q) * w * size * 2) as unknown as V, size: size * (0.8 + 0.5 * (h(4) + 0.5)), seed: (h(5) + 0.5) * 40, turn: h(6) * 5 + age * h(7) * 0.5, much: o.much * Math.min(1, k * 12) * Math.pow(1 - k, 0.8), light: o.light, dark: o.dark });
  }
  return list;
};
