import { asset, createRandom } from "@motionstudio/engine";
import { useEffect, useMemo, useState } from "react";
import { useDelayRender } from "remotion";
import { BackSide, BufferGeometry, CatmullRomCurve3, ClampToEdgeWrapping, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, GLSL3, LinearFilter, PlaneGeometry, RedFormat, RGFormat, ShaderMaterial, TextureLoader, Vector2, Vector3, Vector4, type IUniform, type Texture } from "three";
import relief from "../relief.json";
import { shaders } from "./shaders";

const { med, gap, flow } = relief;
export const COS = 0.7986;
/** Degrees on the map to the 3D scene: east is +x, north is -z, and the strait is at 0. */
export const at = (lon: number, lat: number): [x: number, z: number] => [(lon + 5.6) * COS, 35.96 - lat];
const box = (b: typeof med | typeof gap) => new Vector4(b.west, b.north, b.east, b.south);

interface Maps { uMed: Texture; uGap: Texture; uFlow: Texture; uMedLight: Texture; uGapLight: Texture }

const numbers = async (file: string, width: number, height: number, kind: "heights" | "flow") => {
  const buffer = await (await fetch(asset(file))).arrayBuffer();
  const data = kind === "flow" ? new Float32Array(buffer) : Float32Array.from(new Int16Array(buffer));
  const map = new DataTexture(data, width, height, kind === "flow" ? RGFormat : RedFormat, FloatType);
  map.minFilter = map.magFilter = LinearFilter;
  map.wrapS = map.wrapT = ClampToEdgeWrapping;
  map.needsUpdate = true;
  return map;
};
const picture = async (file: string) => {
  const map = await new TextureLoader().loadAsync(asset(file));
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = LinearFilter;
  return map;
};

/** The heights and shadows of the Mediterranean. Null while they load: the frame waits for them. */
export const useMaps = (): Maps | null => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading the relief"));
  const [maps, setMaps] = useState<Maps | null>(null);
  useEffect(() => {
    Promise.all([numbers("med.bin", med.w, med.h, "heights"), numbers("gap.bin", gap.w, gap.h, "heights"), numbers("flow.bin", flow.w, flow.h, "flow"), picture("med.png"), picture("gap.png")])
      .then(([uMed, uGap, uFlow, uMedLight, uGapLight]) => setMaps({ uMed, uGap, uFlow, uMedLight, uGapLight }))
      .catch(cancelRender);
  }, [cancelRender]);
  useEffect(() => {
    if (maps) continueRender(handle);
  }, [maps, handle, continueRender]);
  return maps;
};

export interface World {
  time: number;
  eye: readonly [number, number, number];
  /** How much heights are exaggerated. */
  exaggeration: number;
  /** Water level in metres, west and east of Sicily. */
  west: number;
  east: number;
  /** 0: the strait is open. 1: a ridge closes it. */
  door: number;
  /** 0 to 1: how far the ridge has broken. */
  broken: number;
  /** How far the white water has come, in degrees from the strait, and how strong it is. */
  front: number;
  stream: number;
  /** 0 is day, 1 is a low red sun. */
  dusk: number;
  /** Water rising into the air, 0 to 1, and how much of the rivers is drawn. */
  vapour?: number;
  rivers?: number;
}

/** The large rivers, roughly, from far inland to the sea. */
const RIVERS: [lon: number, lat: number][][] = [
  [[-3.2, 42.7], [-1.9, 42.2], [-0.9, 41.65], [0.2, 41.3], [0.5, 40.9], [0.8, 40.7]],
  [[6.2, 46.2], [4.85, 45.75], [4.8, 45.0], [4.75, 44.3], [4.65, 43.8], [4.8, 43.35]],
  [[7.6, 45.0], [9.0, 45.05], [10.3, 45.0], [11.6, 44.9], [12.5, 44.95]],
  [[32.7, 29.6], [31.25, 30.0], [31.1, 30.6], [30.7, 31.0], [30.4, 31.45]],
  [[-1.5, 39.9], [-1.1, 39.3], [-0.6, 39.1], [-0.25, 39.15]],
];
const riverSheet = () => {
  const positions: number[] = [];
  const bands: number[] = [];
  const faces: number[] = [];
  for (const river of RIVERS) {
    const points = new CatmullRomCurve3(river.map(([lon, lat]) => { const [x, z] = at(lon, lat); return new Vector3(x, 0, z); })).getPoints(90);
    points.forEach((point, i) => {
      const along = (points[i + 1] ?? point).clone().sub(points[i - 1] ?? point).normalize();
      for (const side of [-1, 1]) {
        positions.push(point.x - along.z * side * 0.1, 0, point.z + along.x * side * 0.1);
        bands.push(i / 90, side);
      }
      const n = positions.length / 3;
      if (i > 0) faces.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("band", new Float32BufferAttribute(bands, 2));
  geometry.setIndex(faces);
  return geometry;
};
const vapourCloud = () => {
  const random = createRandom("vapour");
  const positions: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < 2600; i++) {
    const [x, z] = at(random.range(`lon${i}`, -5, 22), random.range(`lat${i}`, 33, 44));
    positions.push(x, 0, z);
    seeds.push(random.range(`seed${i}`, 0, 1));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new Float32BufferAttribute(seeds, 1));
  return geometry;
};

/** A sheet with more points where it is needed. `box` is west, north, east, south. */
const sheet = (west: number, north: number, east: number, south: number, columns: number, rows: number) => {
  const [x0, z0] = at(west, north);
  const [x1, z1] = at(east, south);
  const geometry = new PlaneGeometry(x1 - x0, z1 - z0, columns, rows);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  return geometry;
};

/** Hands this frame's values to the shaders. They are read when the frame is drawn, right after this. */
export const setUniforms = (shared: Record<string, { value: unknown }>, values: Record<string, number>, eye: readonly [number, number, number]) => {
  for (const [name, value] of Object.entries(values)) {
    const uniform = shared[name];
    if (uniform) uniform.value = value;
  }
  (shared.uEye?.value as Vector3).set(...eye);
};

export const Relief = ({ maps, world }: { maps: Maps; world: World }) => {
  const parts = useMemo(() => {
    const shared: Record<string, IUniform> = {
      ...Object.fromEntries(Object.entries(maps).map(([name, value]: [string, unknown]) => [name, { value }])),
      uMedBox: { value: box(med) }, uGapBox: { value: box(gap) },
      uMedSize: { value: new Vector2(med.w, med.h) }, uGapSize: { value: new Vector2(gap.w, gap.h) },
      uSun: { value: new Vector3(Math.cos(0.9) * Math.cos(0.5), Math.sin(0.5), Math.sin(0.9) * Math.cos(0.5)).normalize() },
      uEye: { value: new Vector3() },
      ...Object.fromEntries(["uTime", "uExag", "uWest", "uEast", "uDoor", "uFront", "uFlood", "uDusk", "uStream", "uGrown", "uAmount"].map((name) => [name, { value: 0 }])),
    };
    const material = (kind: keyof typeof shaders, own: Record<string, IUniform> = {}, options = {}) =>
      new ShaderMaterial({ ...shaders[kind], glslVersion: GLSL3, uniforms: { ...shared, ...own }, ...options });
    return {
      shared,
      far: sheet(med.west + 0.02, med.north - 0.02, med.east - 0.02, med.south + 0.02, 1400, 520),
      near: sheet(gap.west, gap.north, gap.east, gap.south, 1000, 640),
      sea: sheet(med.west + 0.02, 46, med.east - 0.02, med.south + 0.02, 700, 260),
      strait: sheet(-6.4, 37.4, -0.4, 34.9, 1300, 620),
      landFar: material("land", { uIsGap: { value: 0 }, uIsWater: { value: 0 } }),
      landNear: material("land", { uIsGap: { value: 1 }, uIsWater: { value: 0 } }),
      water: material("water", { uIsGap: { value: 0 }, uIsWater: { value: 1 } }),
      waterNear: material("water", { uIsGap: { value: 1 }, uIsWater: { value: 1 } }),
      rivers: riverSheet(),
      vapour: vapourCloud(),
      riverLight: material("ribbon", {}, { transparent: true, depthWrite: false, side: DoubleSide }),
      vapourLight: material("vapour", {}, { transparent: true, depthWrite: false }),
      sky: material("sky", {}, { side: BackSide, depthWrite: false }),
    };
  }, [maps]);
  const values: Record<string, number> = {
    uTime: world.time, uExag: world.exaggeration, uWest: world.west, uEast: world.east, uDoor: world.door, uFront: world.front, uFlood: world.broken, uDusk: world.dusk, uStream: world.stream, uGrown: world.rivers ?? 0, uAmount: world.vapour ?? 0,
  };
  setUniforms(parts.shared, values, world.eye);
  return (
    <>
      <mesh material={parts.sky} position={[...world.eye]} frustumCulled={false} renderOrder={-1}><sphereGeometry args={[200, 48, 32]} /></mesh>
      <mesh geometry={parts.far} material={parts.landFar} frustumCulled={false} />
      <mesh geometry={parts.near} material={parts.landNear} frustumCulled={false} />
      <mesh geometry={parts.sea} material={parts.water} frustumCulled={false} renderOrder={1} />
      <mesh geometry={parts.strait} material={parts.waterNear} frustumCulled={false} renderOrder={1} />
      {world.rivers ? <mesh geometry={parts.rivers} material={parts.riverLight} frustumCulled={false} renderOrder={2} /> : null}
      {world.vapour ? <points geometry={parts.vapour} material={parts.vapourLight} frustumCulled={false} renderOrder={3} /> : null}
    </>
  );
};
