import { asset, Scene3D, useFormat } from "@motionstudio/engine";
import { useEffect, useMemo, useState } from "react";
import { useDelayRender } from "remotion";
import { BufferGeometry, ClampToEdgeWrapping, DataTexture, Float32BufferAttribute, FloatType, GLSL3, LinearFilter, RedFormat, ShaderMaterial, TextureLoader, Vector2, Vector3, type Texture } from "three";
import { VERTEX } from "./fieldShader";

/** What every painted picture shares: noise, a camera, and the print of the film. */
const PRELUDE = /* glsl */ `
precision highp float;
in vec2 vClip; out vec4 result;
uniform vec2 uFrame, uTan; uniform vec3 uEye, uRight, uUp, uAhead; uniform float uTime, uGrain;
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) / 4294967295.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float noise3(vec3 p) { float i = floor(p.z), f = fract(p.z); f = f * f * (3.0 - 2.0 * f); return mix(noise(p.xy + i * vec2(37.0, 17.0)), noise(p.xy + (i + 1.0) * vec2(37.0, 17.0)), f); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.3; a *= 0.5; } return v; }
float fbm3(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise3(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
vec3 rayAt(vec2 clip) { return normalize(uAhead + uRight * clip.x * uTan.x + uUp * clip.y * uTan.y); }
vec4 print(vec3 color, vec2 clip) {
  color *= 1.0 - 0.30 * smoothstep(0.55, 1.45, length(clip * vec2(0.85, 0.95)));
  color = max(color, 0.0) * 1.05; color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  return vec4(color + (hash(gl_FragCoord.xy + floor(uTime * 30.0) * vec2(131.0, 71.0)) - 0.5) * uGrain, 1.0);
}
`;

type Three = readonly [number, number, number];
export interface PaintedProps {
  /** GLSL with a `void main()`. Keep it a constant outside the component. */
  fragment: string;
  time: number;
  /** x to the right, y ahead, z up. */
  camera?: { eye: Three; look: Three; fov: number };
  values?: Record<string, number>;
  /** Pictures by uniform name. Raw 16 bit heights need their size. */
  maps?: Record<string, { file: string; size?: readonly [number, number] }>;
}

const NONE = {};
/** Drawn in bands, so that no single step keeps a small graphics chip busy for too long. */
const BANDS = 16;
const bands = Array.from({ length: BANDS }, (_, i) => {
  const [low, high] = [-1 + (2 * i) / BANDS, -1 + (2 * (i + 1)) / BANDS];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([-1, low, 0, 1, low, 0, 1, high, 0, -1, low, 0, 1, high, 0, -1, high, 0], 3));
  return geometry;
});

const load = async ({ file, size }: { file: string; size?: readonly [number, number] }) => {
  const map = size
    ? new DataTexture(Float32Array.from(new Uint16Array(await (await fetch(asset(file))).arrayBuffer())), size[0], size[1], RedFormat, FloatType)
    : await new TextureLoader().loadAsync(asset(file));
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = map.magFilter = LinearFilter;
  map.wrapS = map.wrapT = ClampToEdgeWrapping;
  map.needsUpdate = true;
  return map;
};

const Picture = ({ fragment, time, camera, values = NONE, maps = NONE as NonNullable<PaintedProps["maps"]> }: PaintedProps) => {
  const { width, height } = useFormat();
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading a picture"));
  const [pictures, setPictures] = useState<Record<string, Texture> | null>(null);
  useEffect(() => {
    Promise.all(Object.entries(maps).map(async ([name, map]) => [name, await load(map)] as const)).then((all) => { setPictures(Object.fromEntries(all)); }).catch(cancelRender);
  }, [maps, cancelRender]);
  useEffect(() => {
    if (pictures) continueRender(handle);
  }, [pictures, handle, continueRender]);
  const names = Object.keys(values).join();
  const material = useMemo(() => {
    if (!pictures) return null;
    const numbers = names ? names.split(",") : [];
    return new ShaderMaterial({
      vertexShader: VERTEX, glslVersion: GLSL3, depthTest: false, depthWrite: false,
      fragmentShader: `${PRELUDE}${numbers.filter((name) => !["uBreak", "uCrack"].includes(name)).map((name) => `uniform float ${name};\n`).join("")}${Object.keys(pictures).map((name) => `uniform sampler2D ${name};\n`).join("")}${fragment}`,
      uniforms: {
        uTime: { value: 0 }, uGrain: { value: 0.035 }, uFrame: { value: new Vector2(width, height) }, uTan: { value: new Vector2() },
        uEye: { value: new Vector3() }, uRight: { value: new Vector3() }, uUp: { value: new Vector3() }, uAhead: { value: new Vector3() },
        ...Object.fromEntries(numbers.map((name) => [name, { value: 0 }])), ...Object.fromEntries(Object.entries(pictures).map(([name, value]) => [name, { value }])),
      },
    });
  }, [pictures, names, fragment, width, height]);
  if (!material) return null;
  const { eye, look, fov } = camera ?? { eye: [0, 0, 0] as const, look: [0, 1, 0] as const, fov: 45 };
  const ahead = new Vector3(...look).sub(new Vector3(...eye)).normalize();
  const right = ahead.clone().cross(new Vector3(0, 0, 1)).normalize();
  const tangent = Math.tan((fov * Math.PI) / 360);
  const all: Record<string, unknown> = {
    uTime: time, uTan: new Vector2((tangent * width) / height, tangent), uEye: new Vector3(...eye), uAhead: ahead, uRight: right, uUp: right.clone().cross(ahead), ...values,
  };
  const set = Object.fromEntries(Object.entries(all).map(([name, value]) => [`material-uniforms-${name}-value`, value]));
  return <>{bands.map((geometry, i) => <mesh key={i} geometry={geometry} material={material} frustumCulled={false} {...(i === 0 ? set : {})} />)}</>;
};

/** A full frame made by a shader, ray by ray. */
export const Painted = (props: PaintedProps) => <Scene3D background="#000000"><Picture {...props} /></Scene3D>;
