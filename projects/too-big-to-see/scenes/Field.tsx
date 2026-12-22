import { asset } from "@motionstudio/engine";
import { useEffect, useMemo, useState } from "react";
import { useDelayRender } from "remotion";
import { AlwaysDepth, BufferGeometry, ClampToEdgeWrapping, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, RedFormat, ShaderMaterial, TextureLoader, Vector2, Vector3, Vector4, type Texture } from "three";
import terrain from "../terrain.json";
import { FRAGMENT, GRASS_FRAGMENT, GRASS_VERTEX, VERTEX } from "./fieldShader";
import { WAY } from "./truckWay";

export type Point = readonly [x: number, y: number, z: number];

/** The ripple field at one moment. Metres from the trough in which the camera lands: east, north, up. */
export interface FieldView {
  time: number;
  eye: Point;
  /** Degrees above the horizon. -90 looks straight down, with south at the top of the frame. */
  pitch: number;
  /** Degrees to the right of south. */
  turn: number;
  /** Height of the view in degrees. */
  fov: number;
  /** 0 is dry, 1 is the shine of wet sand. */
  wet: number;
  grass: number;
  truck: { x: number; y: number; dx: number; dy: number; lamps: number; dust: number };
  /** Height of the rising water. Below -5 there is none. */
  level: number;
  /** Height of muddy, running water seen from above. Below -90 there is none. */
  flood: number;
  /** A thin sheet of clear water over the frame, up to this height in it, and how far it has ever come. What it has touched is a beach, in colour. */
  sheet: number;
  reached: number;
  shell: number;
  /** Where the waterline crosses the lens: -1 is the bottom of the frame, 1 the top. Below -1.5 it does not. */
  lens: number;
}

/** The three directions of the camera. */
export const axesOf = ({ pitch, turn }: Pick<FieldView, "pitch" | "turn">) => {
  const p = (pitch * Math.PI) / 180;
  const t = (turn * Math.PI) / 180;
  const flat = new Vector3(-Math.sin(t), -Math.cos(t), 0);
  const ahead = flat.clone().multiplyScalar(Math.cos(p)).add(new Vector3(0, 0, Math.sin(p)));
  const up = flat.clone().multiplyScalar(-Math.sin(p)).add(new Vector3(0, 0, Math.cos(p)));
  return { ahead, up, right: ahead.clone().cross(up) };
};

/** Where a place in the field is in the frame, and how many pixels a metre covers there. */
export const inFrame = (view: Pick<FieldView, "eye" | "pitch" | "turn" | "fov">, point: Point, { width, height }: { width: number; height: number }) => {
  const { ahead, up, right } = axesOf(view);
  const to = new Vector3(...point).sub(new Vector3(...view.eye));
  const size = height / (2 * Math.tan((view.fov * Math.PI) / 360) * to.dot(ahead));
  return { x: width / 2 + to.dot(right) * size, y: height / 2 - to.dot(up) * size, size };
};

const useMaps = () => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading the ripple field"));
  const [maps, setMaps] = useState<{ heights: Texture; light: Texture } | null>(null);
  useEffect(() => {
    const load = async () => {
      const buffer = await (await fetch(asset("ripples.bin"))).arrayBuffer();
      const heights = new DataTexture(Float32Array.from(new Uint16Array(buffer)), terrain.size, terrain.size, RedFormat, FloatType);
      heights.minFilter = heights.magFilter = LinearFilter;
      heights.wrapS = heights.wrapT = ClampToEdgeWrapping;
      heights.needsUpdate = true;
      const light = await new TextureLoader().loadAsync(asset("ripples.png"));
      light.flipY = false;
      light.generateMipmaps = false;
      light.minFilter = LinearFilter;
      setMaps({ heights, light });
    };
    load().catch(cancelRender);
  }, [cancelRender]);
  useEffect(() => {
    if (maps) continueRender(handle);
  }, [maps, handle, continueRender]);
  return maps;
};

/** The picture is drawn in bands, so that no single step keeps a small graphics chip busy for too long. */
const BANDS = 24;
const band = (i: number) => {
  const [low, high] = [-1 + (2 * i) / BANDS, -1 + (2 * (i + 1)) / BANDS];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([-1, low, 0, 1, low, 0, 1, high, 0, -1, low, 0, 1, high, 0, -1, high, 0], 3));
  return geometry;
};

/** How far a place is from the way of the truck, in metres. */
const besideWay = (x: number, y: number) => Math.min(...WAY.slice(1).map(([bx, by], i) => {
  const [ax, ay] = WAY[i] ?? [0, 0];
  const [vx, vy] = [bx - ax, by - ay];
  const k = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - ax - vx * k, y - ay - vy * k);
}));

/** Dry grass in tufts, where the camera lands: fine near the lens, coarser towards the hill. */
const meadow = () => {
  // Three hundred thousand blades: a small generator with a fixed start, so that every tab grows the same meadow.
  let state = 20231;
  const pick = (from: number, to: number) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (to - from);
  };
  const root: number[] = [];
  const nature: number[] = [];
  const HOME = 8;
  // Metres from the lens (negative is behind it, where it comes from), east and west ends, tufts, blades in each, width of a blade.
  const rings = [
    [0.9, 5, -3.3, 3.3, 760, 26, 0.0042], [0, 6, -10, 24, 1800, 16, 0.006], [5, 14, -10, 26, 3400, 18, 0.0055], [14, 38, -26, 62, 9500, 10, 0.009], [-14, 14, 17, 58, 6500, 9, 0.011],
    [38, 104, -62, 78, 17000, 7, 0.018], [-14, 0, -8, 18, 5200, 14, 0.006], [-52, -14, -20, 38, 11000, 9, 0.011],
  ] as const;
  for (const [near, far, west, east, tufts, blades, width] of rings) {
    for (let i = 0; i < tufts; i++) {
      const away = pick(near, far);
      const cx = pick(west, east);
      const cy = HOME - away;
      const rut = Math.abs(besideWay(cx, cy) - 0.82);
      const size = (0.35 + 0.65 * pick(0, 1) ** 1.6) * (rut < 0.32 ? 0.3 : 1);
      const spread = (0.05 + 0.13 * size) * (away > 14 || away < 0 ? 2.6 : away > 5 ? 1.5 : 1);
      const tone = pick(0, 0.45);
      for (let k = 0; k < blades; k++) {
        const turn = pick(0, Math.PI * 2);
        const out = Math.sqrt(pick(0, 1));
        root.push(cx + Math.cos(turn) * out * spread, cy + Math.sin(turn) * out * spread, (0.16 + 0.44 * size) * pick(0.45, 1.1), (0.15 + 0.75 * out) * pick(0.4, 1.2));
        nature.push(turn, Math.min(1, tone + pick(0, 0.56)), width * pick(0.6, 1.3));
      }
    }
  }
  const STEPS = 6;
  const geometry = new InstancedBufferGeometry();
  const strip: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    strip.push(-1, i / STEPS, 0, 1, i / STEPS, 0);
    if (i > 0) faces.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  geometry.setAttribute("position", new Float32BufferAttribute(strip, 3));
  geometry.setIndex(faces);
  geometry.setAttribute("root", new InstancedBufferAttribute(new Float32Array(root), 4));
  geometry.setAttribute("nature", new InstancedBufferAttribute(new Float32Array(nature), 3));
  geometry.instanceCount = nature.length / 3;
  return geometry;
};

/** Goes inside a `Scene3D`. It fills the frame with a camera of its own. */
export const Field = ({ view, width, height, shellAt = [0, 0] }: { view: FieldView; width: number; height: number; /** Place of the shell: half frame heights to the right of the middle, and above it. */ shellAt?: readonly [number, number] }) => {
  const maps = useMaps();
  const parts = useMemo(() => {
    if (!maps) return null;
    const { size, cell, foot, base, higher, ground } = terrain;
    const azimuth = (158 * Math.PI) / 180;
    const altitude = (14 * Math.PI) / 180;
    const zero = ["uTime", "uWet", "uGrass", "uLamps", "uLevel", "uLens", "uDust", "uFlood", "uSheet", "uReached", "uShell"];
    const material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, glslVersion: GLSL3, depthFunc: AlwaysDepth, defines: { SAMPLES: 2 },
      uniforms: {
        uHeights: { value: maps.heights }, uLight: { value: maps.light },
        uSize: { value: size }, uCell: { value: cell }, uHigher: { value: higher }, uGround: { value: ground - base }, uFoot: { value: new Vector2(foot[0], foot[1]) },
        uSun: { value: new Vector3(Math.sin(azimuth) * Math.cos(altitude), Math.cos(azimuth) * Math.cos(altitude), Math.sin(altitude)) },
        uPath: { value: WAY.map(([x, y]) => new Vector2(x, y)) }, uGrain: { value: 0.035 },
        uFrame: { value: new Vector2(width, height) }, uTan: { value: new Vector2() }, uShellAt: { value: new Vector2() }, uTruck: { value: new Vector4() },
        uEye: { value: new Vector3() }, uRight: { value: new Vector3() }, uUp: { value: new Vector3() }, uAhead: { value: new Vector3() },
        ...Object.fromEntries(zero.map((name) => [name, { value: 0 }])),
      },
    });
    const grass = new ShaderMaterial({ vertexShader: GRASS_VERTEX, fragmentShader: GRASS_FRAGMENT, glslVersion: GLSL3, side: DoubleSide, uniforms: material.uniforms });
    return { material, grass, meadow: meadow(), bands: Array.from({ length: BANDS }, (_, i) => band(i)) };
  }, [maps, width, height]);
  if (!parts) return null;
  const { ahead, up, right } = axesOf(view);
  const { truck } = view;
  const tangent = Math.tan((view.fov * Math.PI) / 360);
  const values: Record<string, unknown> = {
    uTime: view.time, uWet: view.wet, uGrass: view.grass, uLamps: truck.lamps, uDust: truck.dust, uLevel: view.level, uLens: view.lens, uFlood: view.flood, uSheet: view.sheet, uReached: view.reached, uShell: view.shell,
    uTan: new Vector2((tangent * width) / height, tangent), uTruck: new Vector4(truck.x, truck.y, truck.dx, truck.dy),
    uShellAt: new Vector2(...shellAt), uEye: new Vector3(...view.eye), uAhead: ahead, uUp: up, uRight: right,
  };
  // All bands and the grass share these uniforms, so it is enough that one of them sets them.
  const set = Object.fromEntries(Object.entries(values).map(([name, value]) => [`material-uniforms-${name}-value`, value]));
  return (
    <>
      {parts.bands.map((geometry, i) => <mesh key={i} geometry={geometry} material={parts.material} frustumCulled={false} renderOrder={0} {...(i === 0 ? set : {})} />)}
      {view.grass > 0.01 ? <mesh geometry={parts.meadow} material={parts.grass} frustumCulled={false} renderOrder={1} /> : null}
    </>
  );
};
