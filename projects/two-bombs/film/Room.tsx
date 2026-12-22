import { createRandom, filmLights } from "@motionstudio/engine";
import { useMemo } from "react";
import { PlaneGeometry } from "three";
import { crane, hills } from "./built";
import { add, Builder, frameOf, noise, surface, within, type Frame, type Light, type V } from "./short";

/** The drawing office of the shipyard, before and after. Late morning, a dim room, hard sun through tall windows and dust in the air. */
export const OFFICE: Light = filmLights.interior;
const WOOD = "#5B4230", DARK = "#3C2C21", WALL = "#A79B82", BACK = -3.1;
export const WINDOWS = [-2.05, -0.2, 1.65, 3.5] as const;

/** One sheet of paper with a soft bend. No writing: only thin lines of a drawing. */
export const sheet = (b: Builder, o: V, a: Frame, bend: number, size = 0.34, tone = 1) => {
  b.place([0, 0, 0]);
  const n = 5, [w, d] = [size, size * 0.72];
  const at = (i: number, j: number): V => { const [u, v] = [i / n - 0.5, j / n - 0.5]; return add(o, within([0, 0, 0], a, [u * w, bend * size * (u * u * 3 - v * v * 1.6 + u * v) , v * d])); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) b.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), "#E2DAC4", tone);
};

const useRoom = (wreck: boolean) => useMemo(() => {
  const b = new Builder();
  const { range } = createRandom("wreck");
  // Floor on a closed ground, so that no light comes up between the boards.
  b.box([0.5, -0.09, 0.4], [9.4, 0.06, 7.6], "#33261C");
  for (let i = 0; i < 46; i++) b.box([-4 + i * 0.2, -0.03, 0.4], [0.194, 0.06, 7.4], "#6A4D37", frameOf(0), 0.75 + 0.5 * noise(i * 3.7, 1, 2));
  const [w, sill, head] = [1.5, 0.92, 2.95];
  b.box([0.5, sill / 2, BACK], [9, sill, 0.22], WALL).box([0.5, 3.42, BACK], [9, 0.94, 0.22], WALL);
  for (let i = 0; i <= WINDOWS.length; i++) { const x = WINDOWS[0] - 0.925 + i * 1.85; b.box([x, (sill + head) / 2, BACK], [0.37, head - sill + 0.04, 0.22], WALL); }
  let q = 0;
  const gone = () => wreck && range(`g${q++}`, 0, 1) < 0.72;
  const bent = () => (wreck ? frameOf(range(`b${q++}`, -0.25, 0.25), 0, range(`b${q++}`, -0.16, 0.16)) : frameOf(0));
  for (const x of WINDOWS) {
    b.box([x, sill + 0.02, BACK + 0.1], [w + 0.1, 0.07, 0.3], WOOD);
    for (const y of [sill + 0.05, (sill + head) / 2 + 0.25, head]) if (y > 2.9 || !gone()) b.box([x, y, BACK], [w, 0.07, 0.07], WOOD, bent());
    for (const dx of [-w / 2, 0, w / 2]) if (dx !== 0 || !gone()) b.box([x + dx, (sill + head) / 2, BACK], [0.065, head - sill, 0.07], WOOD, dx === 0 ? bent() : frameOf(0));
    for (const dx of [-w / 4, w / 4]) if (!gone()) b.box([x + dx, (sill + head) / 2, BACK], [0.026, head - sill, 0.035], WOOD, bent());
    for (const y of [1.42, 1.9, 2.6]) if (!gone()) b.box([x, y, BACK], [w, 0.026, 0.035], WOOD, bent());
  }
  for (const [x, s] of [[-3.95, 1], [5.0, -1]] as const) b.box([x, 1.9, 0.4], [0.2, 4, 7.4], WALL).box([x + s * 0.13, 0.5, 0.4], [0.05, 1, 7.4], WOOD);
  if (!wreck) b.box([0.5, 3.9, 0.4], [9, 0.1, 7.4], "#8D8470");
  else {
    // Half of the ceiling is open. Its boards and two beams lie in the room, away from where he is.
    for (let i = 0; i < 45; i++) if (noise(i * 0.27, 4, 2) > 0.42) b.box([-3.9 + i * 0.2, 3.9, 0.4], [0.19, 0.05, 7.4], "#7C7260", frameOf(0, range(`c${i}`, -0.03, 0.03), range(`d${i}`, -0.1, 0.1)), 0.7 + 0.5 * noise(i, 1, 1));
    for (let i = 0; i < 7; i++) b.box([-3.4 + i * 1.3, 3.8, 0.4], [0.14, 0.2, 7.4], DARK);
    b.beam([0.5, 0.1, 0.5], [2.7, 2.9, -2.9], 0.15, 0.2, DARK).beam([3.4, 3.8, -1], [1.1, 0.75, -0.9], 0.13, 0.18, DARK);
    for (let i = 0; i < 26; i++) { const [x, z] = [range(`x${i}`, 0.1, 4.2), range(`z${i}`, -2.8, 1.4)]; b.beam([x, 0.05 + 0.02 * i, z], [x + range(`p${i}`, -1.1, 1.1), 0.08 + range(`h${i}`, 0, 0.5), z + range(`r${i}`, -0.8, 0.8)], 0.02, 0.15, i % 3 ? "#7C6A52" : DARK, 0.7 + 0.6 * noise(i, 6, 6)); }
    for (let i = 0; i < 900; i++) { const s = 0.006 + 0.05 * range(`s${i}`, 0, 1) ** 3; b.box([range(`u${i}`, -3.7, 4.6), s * 0.3, range(`v${i}`, -2.9, 2.6)], [s * 1.7, s * 0.6, s], i % 3 ? "#A89C86" : "#6E6356", frameOf(i, 0.3 * (i % 3), 0.2 * (i % 4)), 0.8 + 0.4 * range(`t${i}`, 0, 1)); }
    for (let i = 0; i < 70; i++) sheet(b, [range(`sx${i}`, -3.6, 3), 0.012 + 0.0015 * (i % 9), range(`sz${i}`, -2.7, 2.2)], frameOf(range(`sy${i}`, 0, 6.28), range(`sa${i}`, -0.04, 0.04), range(`sb${i}`, -0.04, 0.04)), range(`sc${i}`, 0.0, 0.14), 0.34, 0.85);
  }
  // The drawing table with a plan of a ship, its lines too fine to read anything.
  if (wreck) b.place([0.5, -0.12, -0.35], 0.35, 0.05, -0.42);
  b.box([0.55, 0.83, -0.2], [2.7, 0.05, 1.25], "#7A5A3E");
  for (const [x, z] of [[-0.7, -0.72], [1.8, -0.72], [-0.7, 0.32], [1.8, 0.32]] as const) b.box([x, 0.41, z], [0.08, 0.82, 0.08], DARK);
  b.box([0.55, 0.72, 0.36], [2.5, 0.12, 0.04], DARK);
  if (!wreck) {
    const paper = 0.8605;
    b.box([0.62, 0.858, -0.16], [1.75, 0.004, 0.82], "#D9D0B8");
    const hull = (t: number, s: number): V => [-0.12 + t * 1.45, paper, -0.16 + s * 0.17 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 3.2)), 0.6)];
    for (const s of [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]) for (let i = 0; i < 36; i++) b.beam(hull(i / 36, s), hull((i + 1) / 36, s), Math.abs(s) === 1 ? 0.0055 : 0.0028, 0.001, "#41545F");
    for (let i = 1; i < 12; i++) b.beam(hull(i / 12, -1), hull(i / 12, 1), 0.0024, 0.001, "#55666F");
    b.beam([-0.2, 0.872, 0.33], [0.75, 0.872, 0.16], 0.035, 0.018, "#B08A55").tube([[1.62, 0.9, 0.18], [1.62, 0.9, -0.5]], 0.032, "#CFC6AE", 12).tube([[1.71, 0.89, 0.2], [1.69, 0.89, -0.45]], 0.026, "#C7BDA2", 12);
  }
  const chair = (x: number, z: number, yaw: number, roll = 0) => { b.place([x, roll ? 0.2 : 0, z], yaw, 0, roll); for (const [a, c] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]] as const) b.box([a, 0.21, c], [0.04, 0.42, 0.04], DARK); b.box([0, 0.435, 0], [0.44, 0.04, 0.44], WOOD); for (const a of [-0.19, 0.19]) b.box([a, 0.68, -0.2], [0.04, 0.5, 0.035], DARK); b.box([0, 0.86, -0.2], [0.42, 0.13, 0.025], WOOD).box([0, 0.66, -0.2], [0.42, 0.05, 0.025], WOOD); b.place([0, 0, 0]); };
  chair(1.9, wreck ? 0.9 : -1.6, wreck ? 2 : 0, wreck ? 1.5 : 0);
  // The clock between two windows. 11:02.
  if (!wreck) {
    const c: V = [0.725, 2.2, BACK + 0.13];
    const p = (r: number, t: number, z = 0): V => [c[0] + r * Math.sin(t), c[1] + r * Math.cos(t), c[2] + z];
    for (let i = 0; i < 40; i++) { const [s, t] = [(i / 40) * 6.2832, ((i + 1) / 40) * 6.2832]; b.tri(p(0, 0, 0.03), p(0.175, t, 0.03), p(0.175, s, 0.03), "#EFE8D6"); b.beam(p(0.185, s, 0.03), p(0.185, t, 0.03), 0.03, 0.06, "#2E221A"); }
    for (let i = 0; i < 12; i++) b.beam(p(0.135, (i / 12) * 6.2832, 0.033), p(0.162, (i / 12) * 6.2832, 0.033), i % 3 ? 0.007 : 0.013, 0.003, "#221C18");
    const hour = ((11 + 2 / 60) / 12) * 6.2832, minute = (2 / 60) * 6.2832;
    b.beam(p(-0.02, hour, 0.037), p(0.09, hour, 0.037), 0.016, 0.004, "#1A1614").beam(p(-0.025, minute, 0.042), p(0.14, minute, 0.042), 0.01, 0.004, "#1A1614");
  }
  const outside = new Builder();
  if (!wreck) crane(outside, [-62, -14, -190], 0.5, "#4B5A60");
  outside.place([0, 0, 0]);
  for (let i = 0; i < 26; i++) { const x = -110 + i * 9 + 5 * noise(i, 3, 1); const [u, h] = [10 + 9 * noise(i, 1, 1), 6 + 9 * noise(i, 9, 4)]; outside.box([x, -14 + h / 2, -150 - 26 * noise(i, 4, 4)], [u, h, 14], "#66706F", frameOf(0), 0.7 + 0.5 * noise(i, 2, 8)).box([x, -14 + h + 0.7, -150 - 26 * noise(i, 4, 4)], [u + 1, 1.4, 15], "#4F5756"); }
  const far = new Builder();
  hills(far, 620, 150, 5, "#5B6E60"); hills(far, 900, 270, 11, "#647A70");
  return { room: b.build(), outside: outside.build(), far: far.build(), sea: new PlaneGeometry(1600, 1200).rotateX(-Math.PI / 2).translate(0, -14.5, -700) };
}, [wreck]);

export const Room = ({ wreck = false }: { wreck?: boolean }) => {
  const { room, outside, far, sea } = useRoom(wreck);
  return (
    <>
      <mesh geometry={room} material={surface("room", { painted: true, grain: 0.03, stain: 0.22, bump: 0.1, double: true, soot: wreck ? 0.35 : 0 })} castShadow receiveShadow />
      <mesh geometry={outside} material={surface("outside", { painted: true, grain: 2, stain: 0.2, bump: 0, double: true })} />
      <mesh geometry={far} material={surface("far", { painted: true, grain: 30, stain: 0.4, bump: 0, double: true })} />
      <mesh geometry={sea} material={surface("#7E97A2", { rough: 0.35, grain: 3, stain: 0.2, bump: 0.05 })} />
    </>
  );
};
