import { createPortal, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, type ReactNode } from "react";
import {
  BufferGeometry, Color, DepthTexture, Float32BufferAttribute, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, MeshDepthMaterial, NearestFilter, NoToneMapping, OrthographicCamera,
  PerspectiveCamera, Plane, PlaneGeometry, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type IUniform, type WebGLRenderer,
} from "three";
import { useFormat } from "../timeline/context";
import type { FilmLight } from "./lights";
import { Scene3D } from "./scene";
import type { Vec3 as V } from "./view";
import { smokeOf, type Puff } from "./smoke";

export interface FilmLens {
  eye: V;
  look: V;
  fov: number;
  /** Distance in focus, and size of the blur. 0 is sharp everywhere. */
  focus: number;
  blur: number;
}
export interface Film3DProps {
  /** Where the camera is, where it looks, and what is sharp. Move it by making it depend on the time. */
  lens: FilmLens;
  /** One of `filmLights`, or your own. */
  light: FilmLight;
  /** Half the width of the area with shadows, in metres. Smaller is sharper. Default 9. */
  area?: number;
  /** Middle of the area with shadows. Default [0, 0, 0]. */
  middle?: V;
  /** Seconds into the scene, from `useClock`. */
  time: number;
  /** Height of still water that mirrors the scene. Draw it with `Water3D`. */
  water?: number;
  /** A white flash over everything, 0 to 1. */
  flash?: number;
  /** Something fast, such as a streetcar: the box around it, and how far it moves, seen from the camera, while the shutter is open. */
  rush?: { low: V; high: V; by: V };
  /** Steam, smoke and dust in the air, drawn over the finished picture with soft edges. */
  smoke?: readonly Puff[];
  /** Dust right in front of the lens: its colour, and 0 none to 1 everything covered. */
  dust?: { color: string; much: number };
  /** 1 is a normal print, below 1 the light goes down. */
  dim?: number;
  children: ReactNode;
}

const VERTEX = "out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const HEAD = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 result;
uniform sampler2D uColor, uDepth, uAir, uGlow, uLamp; uniform mat4 uToWorld, uToLamp; uniform vec3 uEye, uSun, uAhead; uniform vec2 uSize; uniform float uTime, uNear, uFar;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return v; }
vec3 world(vec2 uv, float d) { vec4 p = uToWorld * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float far(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }
`;
/** Contact shadows in corners, and light in the air. */
const AIR = /* glsl */ `${HEAD}
uniform float uReach, uAirFar;
void main() {
  float d = texture(uDepth, vUv).r; vec3 p = world(vUv, d);
  ivec2 g = ivec2(gl_FragCoord.xy) & 3; int m = g.x ^ g.y; float noise = (float(((m & 1) << 3) | ((g.y & 1) << 2) | (m & 2) | ((g.y & 2) >> 1)) + 0.5) / 16.0;
  float open = 1.0;
  if (d < 1.0) {
    vec2 e = 1.5 / uSize;
    vec3 a = world(vUv + vec2(e.x, 0), texture(uDepth, vUv + vec2(e.x, 0)).r) - p, b = p - world(vUv - vec2(e.x, 0), texture(uDepth, vUv - vec2(e.x, 0)).r);
    vec3 c = world(vUv + vec2(0, e.y), texture(uDepth, vUv + vec2(0, e.y)).r) - p, f = p - world(vUv - vec2(0, e.y), texture(uDepth, vUv - vec2(0, e.y)).r);
    vec3 n = normalize(cross(dot(a, a) < dot(b, b) ? a : b, dot(c, c) < dot(f, f) ? c : f));
    float away = far(d), size = uReach / away * uSize.y; float dark = 0.0;
    for (int i = 0; i < 18; i++) {
      float t = (float(i) + noise) / 18.0, turn = float(i) * 2.39996 + noise * 6.283;
      vec2 at = vUv + vec2(cos(turn), sin(turn)) * t * size / uSize;
      vec3 q = world(at, texture(uDepth, at).r) - p; float l = length(q);
      dark += max(0.0, dot(q, n) / (l + 0.001) - 0.12) * smoothstep(uReach * 1.6, uReach * 0.2, l);
    }
    open = clamp(1.0 - dark / 18.0 * 2.3, 0.0, 1.0);
  }
  vec3 ray = p - uEye; float span = min(length(ray), uAirFar); ray = normalize(ray); float beam = 0.0;
  for (int i = 0; i < 40; i++) {
    float t = pow((float(i) + noise) / 40.0, 1.5) * span; vec4 s = uToLamp * vec4(uEye + ray * t, 1.0); vec3 l = s.xyz * 0.5 + 0.5;
    float lit = (l.x < 0.0 || l.x > 1.0 || l.y < 0.0 || l.y > 1.0) ? 1.0 : step(l.z - 0.002, texture(uLamp, l.xy).r);
    beam += lit * 1.5 * pow((float(i) + noise) / 40.0, 0.5) * span / 40.0;
  }
  result = vec4(open, beam, 0.0, 1.0);
}`;
/** Haze, sky and beams over the lit picture. Alpha carries how much each point is out of focus. */
const JOIN = /* glsl */ `${HEAD}
uniform vec3 uHorizon, uZenith, uHalo, uHaze, uLampColor; uniform float uThick, uThin, uBeams, uClouds, uFocus, uBlur;
void main() {
  float d = texture(uDepth, vUv).r; vec3 p = world(vUv, d), ray = p - uEye; float span = length(ray); ray /= span;
  vec2 air = vec2(0.0); float sum = 0.0, here = far(d);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    vec2 at = vUv + (vec2(x, y) - 1.5) * 2.0 / uSize; float w = exp(-abs(far(texture(uDepth, at).r) - here) * 6.0 / (0.3 + here * 0.15)) + 0.0001;
    air += texture(uAir, at).rg * w; sum += w;
  }
  air /= sum;
  float sun = max(dot(ray, uSun), 0.0);
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(ray.y * 1.35 + 0.02, 0.0, 1.0), 0.6)) + uHalo * (pow(sun, 6.0) * 0.35 + pow(sun, 40.0) * 0.8 + pow(sun, 900.0) * 6.0);
  vec2 lift = ray.xz / max(ray.y + 0.12, 0.05); float cloud = smoothstep(0.45, 0.85, fbm(lift * vec2(0.9, 2.2) + vec2(uTime * 0.01, 4.0)));
  sky = mix(sky, mix(uHorizon, vec3(1.0), 0.35) * 1.05 + uHalo * pow(sun, 5.0) * 0.6, cloud * uClouds * smoothstep(0.0, 0.18, ray.y));
  vec3 lit = texture(uColor, vUv).rgb * mix(1.0, air.x, 0.85);
  float rise = ray.y * uThin; float depth = uThick * exp(-max(uEye.y, 0.0) * uThin) * (abs(rise) < 0.0001 ? span : (1.0 - exp(-span * rise)) / rise);
  float veil = 1.0 - exp(-max(depth, 0.0));
  vec3 haze = uHaze + uHalo * pow(sun, 5.0) * 0.45;
  vec3 color = d >= 1.0 ? mix(sky, haze, 0.6 * smoothstep(0.16, -0.02, ray.y)) : mix(lit, haze, veil);
  color += uLampColor * uBeams * air.y * (0.25 + 1.1 * pow(sun, 3.0));
  float away = here; float soft = uBlur * abs(away - uFocus) / max(away, 0.05) * (d >= 1.0 ? 1.0 : 1.0);
  result = vec4(min(color, vec3(14.0)), clamp(soft, 0.0, 1.0));
}`;
const GLOW = /* glsl */ `${HEAD}
uniform vec2 uWay; uniform float uCut;
void main() {
  vec3 sum = vec3(0.0); float all = 0.0;
  for (int i = -14; i <= 14; i++) { float w = exp(-float(i * i) / 70.0); vec3 c = texture(uColor, vUv + uWay * float(i) / uSize).rgb; sum += (uCut > 0.0 ? c * smoothstep(uCut, uCut * 2.4, dot(c, vec3(0.3, 0.6, 0.1))) : c) * w; all += w; }
  result = vec4(sum / all, 1.0);
}`;
/** Smears whatever is inside the moving box along its way. What stands in front of it stays sharp. */
const RUSH = /* glsl */ `${HEAD}
uniform vec3 uLow, uHigh, uBy; uniform mat4 uFromWorld;
bool inBox(vec3 p) { return all(greaterThan(p, uLow)) && all(lessThan(p, uHigh)); }
vec2 seen(vec3 p) { vec4 q = uFromWorld * vec4(p, 1.0); return q.xy / max(q.w, 0.05) * 0.5 + 0.5; }
void main() {
  vec4 mid = texture(uColor, vUv); float d = texture(uDepth, vUv).r; vec3 p = world(vUv, d); bool own = d < 1.0 && inBox(p); vec3 q = p;
  if (!own) { vec3 ray = world(vUv, 0.5) - uEye; ray = normalize(ray); float t = (uLow.x - uEye.x) / (abs(ray.x) < 0.0001 ? 0.0001 : ray.x); q = uEye + ray * t; if (t < 0.0 || length(p - uEye) < t || q.z < uLow.z - 0.6 || q.z > uHigh.z + 0.6 || q.y < uLow.y || q.y > uHigh.y) { result = mid; return; } }
  vec2 way = seen(q + uBy * 0.5) - seen(q - uBy * 0.5); float here = far(d); vec3 sum = vec3(0.0); float turn = h2(gl_FragCoord.xy) - 0.5;
  for (int i = 0; i < 14; i++) {
    vec2 at = vUv + way * ((float(i) + 0.5 + turn * 0.9) / 14.0 - 0.5); float e = texture(uDepth, at).r; bool theirs = e < 1.0 && inBox(world(at, e));
    sum += min((own ? (theirs || far(e) > here - 0.3) : (theirs && far(e) < here)) ? texture(uColor, at).rgb : mid.rgb, vec3(8.0));
  }
  result = vec4(sum / 14.0, mid.a);
}`;
/** The lens, and the print. */
const PRINT = /* glsl */ `${HEAD}
uniform float uExposure, uColour, uFlash, uContrast, uDust, uDim; uniform vec3 uShade, uShine, uDustColor;
void main() {
  vec4 mid = texture(uColor, vUv); float here = far(texture(uDepth, vUv).r); vec3 sum = mid.rgb; float all = 1.0; float most = 26.0 * uSize.x / 1080.0; float turn0 = h2(gl_FragCoord.xy) * 6.283;
  for (int i = 1; i <= 90; i++) {
    float r = sqrt(float(i) / 90.0) * most, turn = float(i) * 2.39996 + turn0 * 0.08; vec2 at = vUv + vec2(cos(turn), sin(turn)) * r / uSize;
    vec4 c = texture(uColor, at); float there = far(texture(uDepth, at).r); float soft = there > here + 0.05 ? min(c.a, mid.a) : c.a;
    float w = smoothstep(r - 1.5, r + 1.5, soft * most); sum += min(c.rgb, vec3(5.0)) * w; all += w;
  }
  vec3 c = sum / all; c += texture(uGlow, vUv).rgb * 0.32; c *= uExposure;
  vec2 q = vUv - 0.5; c *= 1.0 - 0.55 * smoothstep(0.32, 0.86, length(q * vec2(0.82, 0.95)));
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, uColour); c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
  c = c * mix(uShade, vec3(1.0), smoothstep(0.0, 0.55, l)) * mix(vec3(1.0), uShine, smoothstep(0.35, 1.0, l)) + (uShade - 0.5) * 0.045 * (1.0 - smoothstep(0.0, 0.4, l));
  if (uDust > 0.0) { float cloud = fbm(vUv * vec2(2.2, 3.4) + vec2(uTime * 0.7, -uTime * 1.1)); c = mix(c, uDustColor * (0.86 + 0.28 * cloud), smoothstep(1.08 - uDust * 1.25, 1.42 - uDust * 1.25, cloud + 0.28)); }
  if (uFlash > 0.0) {
    // White, and in it only thin grey outlines of what stands there.
    float near = min(here, 40.0), edge = 0.0; for (int i = 0; i < 4; i++) { vec2 o = (i < 2 ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) * (i % 2 == 0 ? 2.0 : -2.0) * uSize.x / 1080.0; edge = max(edge, abs(min(far(texture(uDepth, vUv + o / uSize).r), 40.0) - near) / near); }
    c = mix(c, vec3(1.0, 0.985, 0.95) - 0.34 * smoothstep(0.05, 0.3, edge), uFlash);
  }
  c *= uDim;
  result = vec4(c + (h2(gl_FragCoord.xy + floor(uTime * 24.0) * 17.3) - 0.5) * 0.035, 1.0);
}`;

/** Quiet water: a mirror that small waves pull apart. */
const WATER = new ShaderMaterial({
  glslVersion: GLSL3, uniforms: { uMirror: { value: null }, uView: { value: new Matrix4() }, uEye: { value: new Vector3() }, uTime: { value: 0 }, uHorizon: { value: new Vector3() }, uZenith: { value: new Vector3() } },
  vertexShader: "out vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
  fragmentShader: `precision highp float; in vec3 vP; out vec4 result; uniform sampler2D uMirror; uniform mat4 uView; uniform vec3 uEye, uHorizon, uZenith; uniform float uTime;
    float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float wave(vec2 p) { return n2(p * vec2(1.6, 3.6) + uTime * vec2(0.13, 0.3)) * 0.6 + n2(p * vec2(4.2, 9.5) - uTime * vec2(0.25, 0.5)) * 0.26 + n2(p * vec2(11.0, 24.0) + uTime * vec2(0.7, -0.6)) * 0.1; }
    void main() {
      vec3 ray = vP - uEye; float away = length(ray); ray /= away; float e = 0.02 + away * 0.003;
      vec2 slope = vec2(wave(vP.xz + vec2(e, 0)) - wave(vP.xz - vec2(e, 0)), wave(vP.xz + vec2(0, e)) - wave(vP.xz - vec2(0, e))) / (2.0 * e) * 0.028;
      vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
      vec4 c = uView * vec4(vP, 1.0); vec2 uv = c.xy / c.w * 0.5 + 0.5;
      vec4 seen = texture(uMirror, uv + vec2(slope.x, slope.y * 1.7) * vec2(0.55, 0.9));
      vec3 back = reflect(ray, n); vec3 sky = mix(uHorizon, uZenith, pow(clamp(back.y * 1.35, 0.0, 1.0), 0.6));
      float edge = 0.04 + 0.96 * pow(1.0 - max(dot(-ray, n), 0.0), 4.0);
      result = vec4(vec3(0.004, 0.009, 0.012) + mix(sky, seen.rgb, clamp(seen.a, 0.0, 1.0)) * clamp(edge * 1.25 + 0.12, 0.0, 1.0), 1.0);
    }`,
});
const SHEET = new PlaneGeometry(900, 900).rotateX(-Math.PI / 2);
export interface Water3DProps {
  /** Height of the surface in metres. The same number as `water` of `Film3D`. */
  height: number;
}

/**
 * Still water with small waves that mirrors the scene. Give `Film3D` the same height as `water`.
 * @capability 3d
 * @preview film-lights
 * @example <Film3D water={0} ...><Water3D height={0} /></Film3D>
 */
export const Water3D = ({ height }: Water3DProps) => <mesh name="water" geometry={SHEET} material={WATER} position={[0, height, -300]} />;

const plate = () => { const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
const vec = (c: string) => { const { r, g, b } = new Color(c); return new Vector3(r, g, b); };

/** A colour as it looks on the screen, for what is mixed in after the print. */
const seen = (c: string) => { const k = new Color(c).convertLinearToSRGB(); return new Vector3(k.r, k.g, k.b); };

const make = (width: number, height: number) => {
  const target = (w: number, h: number, samples = 0) => new WebGLRenderTarget(w, h, { type: HalfFloatType, samples, minFilter: LinearFilter, magFilter: LinearFilter });
  const deep = (t: WebGLRenderTarget) => { t.depthTexture = new DepthTexture(t.width, t.height, UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = NearestFilter; return t; };
  const [picture, lamp] = [deep(target(width, height, 4)), deep(target(2048, 2048))];
  const [air, joined, glowA, glowB] = [target(width >> 1, height >> 1), target(width, height), target(width >> 2, height >> 2), target(width >> 2, height >> 2)];
  const mirror = target(width, height, 4), rushed = target(width, height);
  const common: Record<string, IUniform> = {};
  for (const name of ["uColor", "uDepth", "uAir", "uGlow", "uLamp", "uToWorld", "uToLamp", "uEye", "uSun", "uAhead", "uTime", "uNear", "uFar"]) common[name] = { value: null };
  const pass = (fragmentShader: string, own: string[]) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...common, uSize: { value: new Vector2(width, height) }, uColor: { value: null }, ...Object.fromEntries(own.map((name) => [name, { value: null }])) } });
  const mesh = new Mesh(plate()); mesh.frustumCulled = false;
  return {
    picture, lamp, air, joined, glowA, glowB, mirror, rushed, common, mesh, quad: new OrthographicCamera(), flat: new Scene().add(mesh), depth: new MeshDepthMaterial(),
    passes: {
      air: pass(AIR, ["uReach", "uAirFar"]), join: pass(JOIN, ["uHorizon", "uZenith", "uHalo", "uHaze", "uLampColor", "uThick", "uThin", "uBeams", "uClouds", "uFocus", "uBlur"]),
      rush: pass(RUSH, ["uLow", "uHigh", "uBy", "uFromWorld"]), glow: pass(GLOW, ["uWay", "uCut"]), print: pass(PRINT, ["uExposure", "uColour", "uFlash", "uContrast", "uShade", "uShine", "uDust", "uDustColor", "uDim"]),
    },
  };
};

const sunOf = (light: FilmLight, middle: V) => { const sun = new Vector3(...light.sun).normalize(); return { sun, from: new Vector3(...middle).addScaledVector(sun, 60) }; };

/** Develops one frame: the scene, its shadows and air, haze, glow, lens and print. Nothing is kept from the frame before. */
const develop = (gl: WebGLRenderer, room: ReturnType<typeof make>, world: Scene, camera: PerspectiveCamera, props: Omit<Film3DProps, "children">) => {
    const { passes, common, mesh, flat, quad } = room;
    const { lens, light, area = 9, middle = [0, 0, 0], time, flash = 0, water, rush, smoke, dust, dim = 1 } = props;
    const { sun, from } = sunOf(light, middle);
    camera.fov = lens.fov; camera.position.set(...lens.eye); camera.lookAt(...lens.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const lampView = new OrthographicCamera(-area, area, area, -area, 1, 130);
    lampView.position.copy(from); lampView.lookAt(...middle); lampView.updateMatrixWorld(); lampView.updateProjectionMatrix();
    const mapping = gl.toneMapping; gl.toneMapping = NoToneMapping;
    const auto = gl.shadowMap.autoUpdate;
    if (water !== undefined) {
      // The same scene, seen by an eye below the water.
      const below = camera.clone();
      below.position.set(lens.eye[0], 2 * water - lens.eye[1], lens.eye[2]); below.up.set(0, -1, 0); below.lookAt(lens.look[0], 2 * water - lens.look[1], lens.look[2]); below.updateMatrixWorld();
      const sheet = world.getObjectByName("water");
      if (sheet) sheet.visible = false;
      gl.clippingPlanes = [new Plane(new Vector3(0, 1, 0), -water)];
      gl.setRenderTarget(room.mirror); gl.setClearColor("#000000", 0); gl.clear(); gl.render(world, below);
      gl.clippingPlanes = [];
      if (sheet) sheet.visible = true;
      const u = WATER.uniforms;
      for (const [name, value] of Object.entries({ uMirror: room.mirror.texture, uView: new Matrix4().multiplyMatrices(below.projectionMatrix, below.matrixWorldInverse), uEye: camera.position.clone(), uTime: time, uHorizon: vec(light.horizon), uZenith: vec(light.zenith) })) { const at = u[name]; if (at) at.value = value; }
    }
    gl.setRenderTarget(room.picture); gl.setClearColor("#000000", 1); gl.clear(); gl.render(world, camera);
    gl.shadowMap.autoUpdate = false;
    world.overrideMaterial = room.depth; gl.setRenderTarget(room.lamp); gl.clear(); gl.render(world, lampView); world.overrideMaterial = null;
    const set = (name: string, value: unknown) => { const u = common[name]; if (u) u.value = value; };
    set("uDepth", room.picture.depthTexture); set("uLamp", room.lamp.depthTexture); set("uAir", room.air.texture); set("uGlow", room.glowA.texture);
    set("uToWorld", new Matrix4().multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)); set("uToLamp", new Matrix4().multiplyMatrices(lampView.projectionMatrix, lampView.matrixWorldInverse));
    set("uEye", camera.position); set("uSun", sun); set("uTime", time); set("uNear", camera.near); set("uFar", camera.far);
    const run = (material: ShaderMaterial, target: WebGLRenderTarget, values: Record<string, unknown>) => {
      for (const [name, value] of Object.entries(values)) { const u = material.uniforms[name]; if (u) u.value = value; }
      mesh.material = material; gl.setRenderTarget(target); gl.render(flat, quad);
    };
    run(passes.air, room.air, { uReach: 0.55, uAirFar: light.air ?? 70 });
    run(passes.join, room.joined, { uColor: room.picture.texture, uHorizon: vec(light.horizon), uZenith: vec(light.zenith), uHalo: vec(light.halo), uHaze: vec(light.haze), uLampColor: vec(light.color), uThick: light.thick, uThin: light.thin, uBeams: light.beams, uClouds: light.clouds ?? 0, uFocus: lens.focus, uBlur: lens.blur });
    if (smoke && smoke.length > 0) {
      const cloud = smokeOf(smoke, camera, { depth: room.picture.depthTexture, sun, haze: vec(light.haze), thick: light.thick, time, size: new Vector2(room.picture.width, room.picture.height) });
      const clears = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(room.joined); gl.render(cloud.scene, camera); gl.autoClear = clears; cloud.done();
    }
    const joined = rush ? room.rushed : room.joined;
    if (rush) run(passes.rush, room.rushed, { uColor: room.joined.texture, uLow: new Vector3(...rush.low), uHigh: new Vector3(...rush.high), uBy: new Vector3(...rush.by), uFromWorld: new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse) });
    run(passes.glow, room.glowB, { uColor: joined.texture, uWay: new Vector2(5, 0), uCut: 0.85 / light.exposure });
    run(passes.glow, room.glowA, { uColor: room.glowB.texture, uWay: new Vector2(0, 5), uCut: 0 });
    const last = passes.print.uniforms;
    for (const [name, value] of Object.entries({ uColor: joined.texture, uExposure: light.exposure, uColour: light.colour, uFlash: flash, uContrast: light.contrast ?? 0.35, uShade: vec(light.shade), uShine: vec(light.shine), uDust: dust?.much ?? 0, uDustColor: seen(dust?.color ?? "#ffffff"), uDim: dim })) { const u = last[name]; if (u) u.value = value; }
    gl.setRenderTarget(null); gl.toneMapping = mapping; gl.shadowMap.autoUpdate = auto;
};

const Darkroom = ({ children, ...props }: Film3DProps) => {
  const { light, area = 9, middle = [0, 0, 0] } = props;
  const { width, height } = useFormat();
  const get = useThree((state) => state.get);
  const world = useMemo(() => new Scene(), []);
  const room = useMemo(() => make(width, height), [width, height]);
  const camera = useMemo(() => new PerspectiveCamera(35, width / height, 0.15, 900), [width, height]);
  useEffect(() => () => { for (const t of [room.picture, room.lamp, room.air, room.joined, room.glowA, room.glowB, room.mirror, room.rushed]) t.dispose(); }, [room]);
  const { from } = sunOf(light, middle);
  // Runs after the children are in place and before the canvas draws, so every frame is complete on its own.
  useLayoutEffect(() => { develop(get().gl, room, world, camera, props); });
  return (
    <>
      {createPortal(
        <>
          <hemisphereLight args={[light.above, light.below, light.fill]} />
          <directionalLight castShadow position={from} target-position={[...middle]} color={light.color} intensity={light.power} shadow-mapSize={[4096, 4096]} shadow-radius={3.2} shadow-bias={-0.0003} shadow-normalBias={0.025}>
            <orthographicCamera attach="shadow-camera" args={[-area, area, area, -area, 1, 130]} />
          </directionalLight>
          {children}
        </>, world,
      )}
      <mesh geometry={room.mesh.geometry} material={room.passes.print} frustumCulled={false} />
    </>
  );
};

/**
 * A full-frame 3D picture that looks filmed: sun and sky, soft shadows, haze, beams of light, a lens that blurs what is out of focus, and a colour grade.
 * For serious and cinematic films. Put meshes, `Figure` and `Crowd` inside. One unit is a metre, and `time` is that of the scene.
 * Bright, friendly 3D and objects that float over 2D belong in `Scene3D`.
 * @capability 3d
 * @preview film-lights
 * @example <Film3D time={time} light={filmLights.morning} lens={{ eye: [0, 1.5, 5], look: [0, 1.1, 0], fov: 40, focus: 5, blur: 0.2 }}><Figure /></Film3D>
 */
export const Film3D = (props: Film3DProps) => <Scene3D background="#000000" lighting="space"><Darkroom {...props} /></Scene3D>;
export const Shot = (props: Film3DProps) => <Scene3D background="#000000" lighting="space"><Darkroom {...props} /></Scene3D>;
