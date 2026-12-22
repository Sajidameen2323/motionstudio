import { asset } from "@motionstudio/engine";
import { useEffect, useMemo, useState } from "react";
import { useDelayRender } from "remotion";
import { BackSide, ClampToEdgeWrapping, DataTexture, FloatType, GLSL3, LinearFilter, PlaneGeometry, RedFormat, ShaderMaterial, TextureLoader, Vector2, Vector3, Vector4, type Texture } from "three";
import relief from "../relief.json";
import { setUniforms } from "./uniforms";

/** Degrees on the map to the 3D scene: east is +x, north is -z, and the middle of the way is at 0. */
export const at = (lon: number, lat: number): [x: number, z: number] => [(lon - 88) * 0.993, 6 - lat];

interface Maps { uLand: Texture; uHours: Texture; uLight: Texture }
const numbers = async (file: string, w: number, h: number, whole: boolean) => {
  const buffer = await (await fetch(asset(file))).arrayBuffer();
  const map = new DataTexture(whole ? Float32Array.from(new Int16Array(buffer)) : new Float32Array(buffer), w, h, RedFormat, FloatType);
  map.minFilter = map.magFilter = LinearFilter; map.wrapS = map.wrapT = ClampToEdgeWrapping; map.needsUpdate = true;
  return map;
};
const useMaps = () => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading the ocean floor"));
  const [maps, setMaps] = useState<Maps | null>(null);
  useEffect(() => {
    Promise.all([numbers("io.bin", relief.w, relief.h, true), numbers("hours.bin", relief.hw, relief.hh, false), new TextureLoader().loadAsync(asset("io.png"))])
      .then(([uLand, uHours, uLight]) => { uLight.flipY = false; uLight.generateMipmaps = false; uLight.minFilter = LinearFilter; setMaps({ uLand, uHours, uLight }); })
      .catch(cancelRender);
  }, [cancelRender]);
  useEffect(() => { if (maps) continueRender(handle); }, [maps, handle, continueRender]);
  return maps;
};

const COMMON = /* glsl */ `precision highp float;
uniform sampler2D uLand, uHours, uLight; uniform vec4 uBox; uniform vec2 uSize, uSizeHours; uniform vec3 uEye, uSun; uniform float uTime, uExag, uGone, uSwell, uLift, uRun, uGlow;
vec2 uvOf(vec2 xz) { vec2 p = vec2(88.0 + xz.x / 0.993, 6.0 - xz.y); return vec2((p.x - uBox.x) / (uBox.z - uBox.x), (uBox.y - p.y) / (uBox.y - uBox.w)); }
float smoothly(sampler2D map, vec2 uv, vec2 size) {
  vec2 p = uv * size - 0.5, f = fract(p); p -= f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (p - 0.5 + w1 / g0) / size, b = (p + 1.5 + w3 / g1) / size;
  return mix(mix(textureLod(map, vec2(b.x, b.y), 0.0).r, textureLod(map, vec2(a.x, b.y), 0.0).r, g0.x), mix(textureLod(map, vec2(b.x, a.y), 0.0).r, textureLod(map, vec2(a.x, a.y), 0.0).r, g0.x), g0.y);
}
/** The strip that broke: 1 on the line, and it breaks from south to north as uRun goes from 0 to 1. */
float brokenAt(vec2 xz) { float north = (6.0 - xz.y - 2.5) / 11.0; return exp(-pow(smoothly(uHours, uvOf(xz), uSizeHours) / 0.075, 2.0)) * smoothstep(-0.15, 0.1, uRun * 1.3 - north) * smoothstep(-0.12, 0.02, north); }
float landAt(vec2 xz) { return smoothly(uLand, uvOf(xz), uSize); }
/** The planet bends away from the eye. */
float bend(vec2 xz) { vec2 d = xz - uEye.xz; return dot(d, d) / 230.0; }
/** The wave: one crest where the front is now, and weaker ones behind it. Hours since it passed. */
float waveAt(vec2 xz) {
  float since = uGone - smoothly(uHours, uvOf(xz), uSizeHours);
  float born = smoothstep(0.0, 0.10, uGone);
  return born * (exp(-pow((since - 0.035) / 0.034, 2.0)) + smoothstep(0.02, 0.10, since) * exp(-since * 3.4) * 0.55 * cos((since - 0.035) * 46.0));
}
vec3 air(vec3 color, vec3 p) { float away = length(p - uEye); vec3 haze = vec3(0.13, 0.20, 0.27); return mix(color, haze, 1.0 - exp(-pow(away / 27.0, 2.6))); }
vec3 print(vec3 c) { c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
`;
const FLOOR = {
  vertexShader: `${COMMON} out vec3 vP; out float vLand; void main() { vLand = landAt(position.xz); vP = vec3(position.x, vLand * uExag / 111000.0 + brokenAt(position.xz) * uLift - bend(position.xz), position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
  fragmentShader: `${COMMON} in vec3 vP; in float vLand; out vec4 result;
    void main() {
      vec2 uv = uvOf(vP.xz); float e = 0.5 / 60.0, h = landAt(vP.xz);
      vec3 n = normalize(vec3(landAt(vP.xz - vec2(e, 0)) - landAt(vP.xz + vec2(e, 0)), 2.0 * e * 111000.0 / uExag, landAt(vP.xz - vec2(0, e)) - landAt(vP.xz + vec2(0, e))));
      vec3 l = texture(uLight, uv).rgb; float sun = max(dot(n, uSun), 0.0) * l.r;
      vec3 green = mix(vec3(0.13, 0.19, 0.085), vec3(0.33, 0.29, 0.18), smoothstep(150.0, 1800.0, h + 500.0 * (n2(vP.xz * 9.0) - 0.5)));
      vec3 rock = vec3(0.34, 0.33, 0.31);
      vec3 base = mix(rock, green, smoothstep(-8.0, 4.0, h));
      vec3 c = base * (vec3(2.7, 2.35, 1.85) * sun + vec3(0.42, 0.55, 0.72) * l.g * 0.75);
      if (h < 0.0) { float d = -h; c *= exp(-d * vec3(0.00085, 0.00028, 0.00017)) * vec3(0.55, 0.9, 1.0); c += vec3(0.004, 0.030, 0.050) * (1.0 - exp(-d / 900.0)); }
      float line = brokenAt(vP.xz); c += vec3(1.0, 0.52, 0.18) * (pow(line, 14.0) * 1.1 + pow(line, 3.0) * 0.16) * smoothstep(0.0, 0.05, uLift) * uGlow;
      result = vec4(print(air(c, vP)), 1.0);
    }`,
};
const SEA = {
  vertexShader: `${COMMON} out vec3 vP; void main() { float w = waveAt(position.xz); vP = vec3(position.x, 0.012 + w * uSwell + brokenAt(position.xz) * uLift * 1.25 - bend(position.xz), position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
  fragmentShader: `${COMMON} in vec3 vP; out vec4 result;
    void main() {
      float land = landAt(vP.xz); if (land > 0.0) discard;
      float e = 0.03, w = waveAt(vP.xz);
      vec2 slope = vec2(waveAt(vP.xz + vec2(e, 0)) - waveAt(vP.xz - vec2(e, 0)), waveAt(vP.xz + vec2(0, e)) - waveAt(vP.xz - vec2(0, e))) * uSwell / (2.0 * e);
      vec2 q = vP.xz * 26.0; vec2 small = vec2(n2(q + uTime * 0.2) - 0.5, n2(q + 40.0 - uTime * 0.2) - 0.5) * 0.05;
      vec3 n = normalize(vec3(-slope.x * 1.6 - small.x, 1.0, -slope.y * 1.6 - small.y)), ray = normalize(vP - uEye);
      float edge = 0.03 + 0.97 * pow(1.0 - max(dot(-ray, n), 0.0), 5.0), shine = max(dot(reflect(ray, n), uSun), 0.0);
      float crest = smoothstep(0.25, 1.0, w);
      vec3 c = vec3(0.10, 0.20, 0.28) * edge * 1.4 + vec3(1.0, 0.85, 0.62) * (pow(shine, 90.0) * 0.8 + pow(shine, 9.0) * 0.07) + vec3(0.62, 0.86, 0.95) * crest * 0.75 + vec3(0.02, 0.08, 0.11) * smoothstep(0.0, 0.5, w);
      float body = 0.30 + 0.45 * smoothstep(0.05, 0.9, w) + edge * 0.5 + shine * shine * 0.1;
      float shore = smoothstep(0.0, -60.0, land);
      result = vec4(print(air(c / max(body, 0.3), vP)), clamp(body, 0.0, 0.92) * (0.4 + 0.6 * shore));
    }`,
};
const SKY = {
  vertexShader: `${COMMON} out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `${COMMON} in vec3 vP; out vec4 result; void main() { vec3 d = normalize(vP); float s = max(dot(d, uSun), 0.0); result = vec4(print(mix(vec3(0.13, 0.20, 0.27), vec3(0.012, 0.03, 0.07), smoothstep(-0.12, 0.35, d.y)) + vec3(0.9, 0.55, 0.28) * (pow(s, 8.0) * 0.16 + pow(s, 60.0) * 0.3)), 1.0); }`,
};
const [WEST, NORTH] = at(relief.west + 0.05, relief.north - 0.05), [EAST, SOUTH] = at(relief.east - 0.05, relief.south + 0.05);
const sheet = (columns: number, rows: number) => new PlaneGeometry(EAST - WEST, SOUTH - NORTH, columns, rows).rotateX(-Math.PI / 2).translate((WEST + EAST) / 2, 0, (NORTH + SOUTH) / 2);

/** The real floor of the Indian Ocean under clear water. `gone` is the hours since the quake, `swell` the height of the drawn wave. */
export const OceanWorld = ({ time, eye, gone, exaggeration = 16, swell = 0.1, lift = 0, run = 1, glow = 1 }: { time: number; eye: readonly [number, number, number]; gone: number; exaggeration?: number; swell?: number; lift?: number; run?: number; glow?: number }) => {
  const maps = useMaps();
  const parts = useMemo(() => {
    if (!maps) return null;
    const uniforms = {
      uLand: { value: maps.uLand }, uHours: { value: maps.uHours }, uLight: { value: maps.uLight }, uBox: { value: new Vector4(relief.west, relief.north, relief.east, relief.south) },
      uSize: { value: new Vector2(relief.w, relief.h) }, uSizeHours: { value: new Vector2(relief.hw, relief.hh) }, uEye: { value: new Vector3() }, uSun: { value: new Vector3(0.8, 0.45, 0.42).normalize() },
      uTime: { value: 0 }, uExag: { value: 1 }, uGone: { value: 0 }, uSwell: { value: 0 }, uLift: { value: 0 }, uRun: { value: 1 }, uGlow: { value: 1 },
    };
    const material = (kind: { vertexShader: string; fragmentShader: string }, options = {}) => new ShaderMaterial({ ...kind, glslVersion: GLSL3, uniforms, toneMapped: false, ...options });
    return { uniforms, ground: sheet(1500, 1240), surface: sheet(900, 740), land: material(FLOOR), sea: material(SEA, { transparent: true, depthWrite: false }), sky: material(SKY, { side: BackSide, depthWrite: false }) };
  }, [maps]);
  if (!parts) return null;
  setUniforms(parts.uniforms, { uEye: new Vector3(...eye), uTime: time, uExag: exaggeration, uGone: gone, uSwell: swell, uLift: lift, uRun: run, uGlow: glow });
  return (
    <>
      <mesh material={parts.sky} position={[...eye]} frustumCulled={false} renderOrder={-1}><sphereGeometry args={[200, 40, 24]} /></mesh>
      <mesh geometry={parts.ground} material={parts.land} frustumCulled={false} />
      <mesh geometry={parts.surface} material={parts.sea} frustumCulled={false} renderOrder={1} />
    </>
  );
};
/** The same bend as in the shaders, for words that belong to a place. */
export const placed = (lon: number, lat: number, eye: readonly [number, number, number], up = 0): [number, number, number] => { const [x, z] = at(lon, lat); return [x, up - ((x - eye[0]) ** 2 + (z - eye[2]) ** 2) / 230, z]; };
