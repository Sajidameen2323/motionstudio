import {
  BufferAttribute, BufferGeometry, type Color, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NotEqualStencilFunc,
  type Material, type Texture,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MotionStudioError } from "../core/errors";

/** The file is a hundredth of the drawing. */
const UNITS = 100;

export interface SculptedPart { name: string; geometry: BufferGeometry; material: Material }
export interface SculptedModel {
  src: string;
  parts: ReadonlyMap<string, SculptedPart>;
  /** How far in front the skin is, at a place of the face seen straight on. Brows and lips lie on it. */
  face: (x: number, y: number) => number;
}

type Look = ConstructorParameters<typeof MeshPhysicalMaterial>[0];
/** How each kind of surface takes the light. Its colour is in the model. */
const LOOKS: Record<string, Look> = {
  skin: { roughness: 0.62, sheen: 0.06, sheenRoughness: 0.5, sheenColor: "#FFB79A" },
  cloth: { roughness: 0.95, sheen: 0.06, sheenRoughness: 0.5, sheenColor: "#FFFFFF" },
  hair: { roughness: 0.58, sheen: 0.1, sheenRoughness: 0.35, sheenColor: "#FFE9D6" },
  leather: { roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.25 },
  silk: { roughness: 0.4, sheen: 0.8, sheenRoughness: 0.3, sheenColor: "#FFFFFF" },
  shiny: { roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12 },
  metal: { roughness: 0.24, metalness: 1 },
  eye: { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04 },
  wet: { roughness: 0.25, clearcoat: 0.6 },
  print: { roughness: 0.85 },
  glass: { roughness: 0.03, transparent: true, opacity: 0.13, depthWrite: false, clearcoat: 1 },
  shades: { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 },
};

const materialOf = (kind: string, map: Texture | null, behindLips: boolean): Material => {
  if (kind === "glow") return new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const look = LOOKS[kind];
  if (!look) throw new MotionStudioError(`A sculpted character has a surface "${kind}" that the engine does not know. Run: cast`);
  const made = new MeshPhysicalMaterial({ ...look, vertexColors: map === null, map });
  if (behindLips) {
    // The skin leaves out the opening of the mouth, so that one looks into it.
    made.stencilWrite = true;
    made.stencilFunc = NotEqualStencilFunc;
    made.stencilRef = 1;
  }
  return made;
};

const FACE = { left: -130, bottom: -160, step: 2, across: 131, up: 141 };
/** Measures the face once: the foremost point of the skin for every place of a grid. */
const faceOf = ({ geometry }: SculptedPart): SculptedModel["face"] => {
  const { left, bottom, step, across, up } = FACE;
  const depth = new Float32Array(across * up).fill(-Infinity);
  const place = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index?.count ?? place.count;
  const corner = (i: number) => index?.getX(i) ?? i;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    const [ax, ay, bx, by, cx, cy] = [place.getX(a), place.getY(a), place.getX(b), place.getY(b), place.getX(c), place.getY(c)];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area <= 1e-6) continue;
    const from = (value: number, start: number) => Math.max(0, Math.ceil((value - start) / step));
    const to = (value: number, start: number, size: number) => Math.min(size - 1, Math.floor((value - start) / step));
    for (let row = from(Math.min(ay, by, cy), bottom); row <= to(Math.max(ay, by, cy), bottom, up); row++) {
      for (let column = from(Math.min(ax, bx, cx), left); column <= to(Math.max(ax, bx, cx), left, across); column++) {
        const [x, y] = [left + column * step, bottom + row * step];
        const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / area;
        const v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / area;
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        const z = u * place.getZ(a) + v * place.getZ(b) + (1 - u - v) * place.getZ(c);
        const cell = row * across + column;
        if (z > (depth[cell] ?? 0)) depth[cell] = z;
      }
    }
  }
  const at = (column: number, row: number) => {
    const z = depth[Math.min(up - 1, Math.max(0, row)) * across + Math.min(across - 1, Math.max(0, column))] ?? 0;
    return Number.isFinite(z) ? z : 0;
  };
  return (x, y) => {
    const [column, row] = [(x - left) / step, (y - bottom) / step];
    const [c, r] = [Math.floor(column), Math.floor(row)];
    const [u, v] = [column - c, row - r];
    return (at(c, r) * (1 - u) + at(c + 1, r) * u) * (1 - v) + (at(c, r + 1) * (1 - u) + at(c + 1, r + 1) * u) * v;
  };
};

const NEEDED = ["head_skull", "eye_white", "eye_iris", "eye_lid_upper", "eye_lid_lower", "brow", "torso_body", "arm_skin", "hand_relaxed", "mouth_tongue"];

const read = async (src: string): Promise<SculptedModel> => {
  const { scene } = await new GLTFLoader().loadAsync(src);
  scene.updateMatrixWorld(true);
  const parts = new Map<string, SculptedPart>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const { name } = node;
    const source = node.material as Material & { map?: Texture | null; color?: Color };
    const geometry = (node.geometry as BufferGeometry).clone().applyMatrix4(node.matrixWorld);
    geometry.scale(UNITS, UNITS, UNITS);
    parts.set(name, { name, geometry, material: materialOf(source.name.split("_")[0] ?? "", source.map ?? null, name === "head_skull" || name === "head_beard") });
  });
  const missing = NEEDED.filter((name) => !parts.has(name));
  const skull = parts.get("head_skull");
  if (missing.length > 0 || !skull) throw new MotionStudioError(`${src} is not a sculpted character: ${missing.join(", ")} missing. Make it with: cast`);
  return { src, parts, face: faceOf(skull) };
};

const loaded = new Map<string, SculptedModel>();
const loading = new Map<string, Promise<SculptedModel>>();
export const readyModel = (src: string): SculptedModel | undefined => loaded.get(src);
export const loadModel = (src: string): Promise<SculptedModel> => {
  const known = loading.get(src);
  if (known) return known;
  const wanted = read(src).then((model) => {
    loaded.set(src, model);
    return model;
  });
  loading.set(src, wanted);
  return wanted;
};

/** A geometry of `count` points in rows, whose places are written anew for every picture. */
export const sheet = (rows: number, columns: number, round = false): BufferGeometry => {
  const made = new BufferGeometry();
  for (const name of ["position", "normal"]) made.setAttribute(name, new BufferAttribute(new Float32Array(rows * columns * 3), 3));
  const faces: number[] = [];
  for (let r = 0; r + 1 < rows; r++) {
    for (let c = 0; c + (round ? 0 : 1) < columns; c++) {
      const next = (c + 1) % columns;
      const [a, b, d, e] = [r * columns + c, r * columns + next, (r + 1) * columns + c, (r + 1) * columns + next];
      faces.push(a, d, b, b, d, e);
    }
  }
  made.setIndex(faces);
  return made;
};
