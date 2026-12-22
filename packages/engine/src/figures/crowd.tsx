import { useEffect, useMemo } from "react";
import { InstancedMesh, Matrix4, Quaternion, Euler, Vector3, type BufferGeometry } from "three";
import { surface } from "../three/surface";
import { sculpt, sculptHead, type FigureDress, type FigurePart, type FigurePose } from "./design";
import { breathAt } from "./gait";
import type { V } from "./sculpt";

export interface CrowdKind { pose: FigurePose; dress: FigureDress; cloth: Partial<Record<FigurePart, string>> }
export interface CrowdPerson { at: V; turn: number; kind: number; size: number }
const PLAIN: Record<FigurePart, string> = { skin: "#A98C74", shirt: "#8E8878", trousers: "#5A5549", hair: "#1C1815", shoes: "#2C231B", dark: "#1A120E", cap: "#6B664C", bag: "#6B5E40", bandage: "#D8D0BE", white: "#CFCAC0", belt: "#33241A" };

const moved = (meshes: readonly InstancedMesh[]) => { for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true; };

export interface CrowdProps {
  /** Everyone: place, turn, size (about 0.9 to 1.05) and which of `kinds`. Keep the list in a constant or `useMemo`. */
  people: readonly CrowdPerson[];
  /** Four to six kinds are enough. Each is sculpted once. */
  kinds: readonly CrowdKind[];
  /** Seconds into the scene, from `useClock`. */
  time: number;
  /** Metres per cell. Default 0.022, for people more than 4 m away. */
  cell?: number;
  /** How much they move. Default 1. */
  alive?: number;
}

/**
 * Hundreds of people from a few sculpted ones. Each stands in a place of its own, breathes, and shifts its weight. Nobody walks. Use it inside `Film3D`, a few metres from the camera.
 * @capability figures
 * @preview figure-crowd
 * @example <Crowd people={people} kinds={kinds} time={time} />
 */
export const Crowd = ({ people, kinds, time, cell = 0.022, alive = 1 }: CrowdProps) => {
  const groups = useMemo(() => kinds.map(({ pose, dress, cloth }, k) => {
    const here = people.filter((p) => p.kind === k);
    const { body, head } = sculpt(pose, dress, cell);
    const { r, u, f } = head.frame;
    const nod = new Matrix4().makeBasis(new Vector3(...r), new Vector3(...u), new Vector3(...f)).setPosition(...head.at);
    const face = sculptHead(dress, 0.6, Math.max(cell, 0.013));
    for (const g of Object.values(face)) { g.applyMatrix4(nod); g.setAttribute("rest", g.getAttribute("position")); }
    const meshes = [body, face].flatMap((some) => (Object.entries(some) as [FigurePart, BufferGeometry][]).map(([part, g]) => {
      const mesh = new InstancedMesh(g, surface(cloth[part] ?? PLAIN[part], { hold: "rest", grain: 0.02, stain: 0.2, bump: 0.05, soft: 0.5 }), here.length);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      return mesh;
    }));
    return { here, meshes };
  }), [people, kinds, cell]);
  useEffect(() => () => { for (const { meshes } of groups) for (const m of meshes) { m.geometry.dispose(); m.dispose(); } }, [groups]);
  const [m, q, at, size] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()];
  for (const { here, meshes } of groups) {
    here.forEach((p, i) => {
      const seed = p.at[0] * 3.1 + p.at[2] * 7.7;
      q.setFromEuler(new Euler(0.011 * alive * breathAt(time * 0.8, seed), p.turn + 0.03 * alive * breathAt(time * 0.5, seed + 4), 0.016 * alive * breathAt(time * 0.7, seed + 9)));
      m.compose(at.set(...p.at), q, size.set(p.size, p.size * (1 + 0.004 * alive * Math.sin(time * 1.7 + seed)), p.size));
      for (const mesh of meshes) mesh.setMatrixAt(i, m);
    });
    moved(meshes);
  }
  return <>{groups.flatMap(({ meshes }) => meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />))}</>;
};
