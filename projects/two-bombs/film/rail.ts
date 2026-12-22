import { frameOf, noise, type Builder, type V } from "./short";

/** Steam railway of the 1940s, simplified: no number, no badge, and no claim to be one special engine. Rails lie at y = 0, the front is +z. */
export const DRIVERS = [-1.9, 0, 1.9] as const;
export const DRIVER = 0.8;

const disc = (b: Builder, at: V, r0: number, r1: number, color: string, side: number, steps = 32) => {
  const p = (r: number, k: number): V => [at[0], at[1] + r * Math.cos((k / steps) * 6.2832), at[2] + r * Math.sin((k / steps) * 6.2832)];
  for (let i = 0; i < steps; i++) { if (side > 0) b.quad(p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1), color); else b.quad(p(r0, i + 1), p(r1, i + 1), p(r1, i), p(r0, i), color); }
};
/** One pair of wheels with spokes, around x. */
export const driver = (b: Builder, radius: number, spokes = 14) => {
  b.place([0, 0, 0]);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.66, 0, 0], [s * 0.76, 0, 0]], radius, "#6B675F", 36);
    disc(b, [s * 0.765, 0, 0], radius * 0.86, radius, "#8B867B", s); disc(b, [s * 0.77, 0, 0], 0, radius * 0.2, "#4B4844", s);
    for (let i = 0; i < spokes; i++) { const t = (i / spokes) * 6.2832; b.beam([s * 0.76, 0.1 * Math.cos(t), 0.1 * Math.sin(t)], [s * 0.76, radius * 0.88 * Math.cos(t), radius * 0.88 * Math.sin(t)], 0.05, 0.035, "#54504A"); }
    b.box([s * 0.775, -radius * 0.45, 0], [0.03, radius * 0.42, radius * 0.95], "#3E3C39");
  }
  b.tube([[-0.66, 0, 0], [0.66, 0, 0]], 0.08, "#2B2A28", 8);
};
export const engine = (b: Builder) => {
  b.place([0, 0, 0]);
  const [black, edge, steel] = ["#35373A", "#4A4D50", "#807D75"];
  // Boiler, smoke box, chimney and domes.
  b.tube([[0, 2.35, -3.2], [0, 2.35, 3.6]], 0.78, black, 40).tube([[0, 2.35, 3.6], [0, 2.35, 5.1]], 0.82, "#2A2B2D", 40);
  for (const z of [-2.2, -0.7, 0.9, 2.4, 3.6]) b.tube([[0, 2.35, z], [0, 2.35, z + 0.07]], 0.8, edge, 40);
  disc3(b, [0, 2.35, 5.1], 0.82, "#3A3C3F"); disc3(b, [0, 2.35, 5.16], 0.6, "#45484B"); b.tube([[0, 2.35, 5.1], [0, 2.35, 5.16]], 0.6, "#2F3133", 32);
  b.box([0, 2.35, 5.2], [0.9, 0.07, 0.05], steel).tube([[0, 2.35, 5.16], [0, 2.35, 5.28]], 0.07, steel, 12);
  b.tube([[0, 3.05, 4.4], [0, 3.85, 4.4]], 0.24, "#222325", 20).tube([[0, 3.8, 4.4], [0, 3.9, 4.4]], 0.29, edge, 20);
  b.tube([[0, 3.0, 2.0], [0, 3.42, 2.0]], 0.36, black, 24).tube([[0, 3.0, 0.2], [0, 3.36, 0.2]], 0.33, black, 24).tube([[0, 3.42, 2.0], [0, 3.5, 2.0]], 0.26, edge, 24).tube([[0, 3.36, 0.2], [0, 3.44, 0.2]], 0.22, edge, 24);
  // Lamp, buffer beam, coupling, steps.
  b.tube([[0, 3.35, 5.0], [0, 3.35, 5.3]], 0.19, "#2A2B2D", 20).box([0, 3.13, 5.05], [0.2, 0.2, 0.2], black);
  b.box([0, 1.1, 5.7], [2.5, 0.42, 0.14], "#54443C").box([0, 0.95, 5.95], [0.2, 0.26, 0.4], "#2C2B2A").box([0, 1.33, 4.9], [2.3, 0.06, 1.5], edge);
  for (const s of [-1, 1]) {
    b.box([s * 1.17, 1.72, 0.7], [0.5, 0.06, 7.6], edge).box([s * 1.4, 1.65, 0.7], [0.04, 0.16, 7.6], steel);
    b.tube([[s * 1.13, 0.98, 3.3], [s * 1.13, 0.98, 4.5]], 0.36, black, 24); for (const [z, d] of [[4.5, 1], [3.3, -1]] as const) { void d; disc3(b, [s * 1.13, 0.98, z + 0.01], 0.36, "#4A4D50"); }
    b.beam([s * 1.24, 2.95, -2.9], [s * 0.86, 2.9, 4.6], 0.035, 0.035, steel).beam([s * 0.7, 2.98, 4.6], [s * 1.1, 1.75, 5.3], 0.05, 0.05, edge);
    b.box([s * 1.28, 1.35, 5.55], [0.3, 0.05, 0.3], steel).box([s * 1.2, 0.55, 5.4], [0.08, 0.7, 0.08], edge);
    for (const z of [-1.4, 1.2]) b.tube([[s * 0.86, 1.8, z], [s * 1.0, 2.6, z]], 0.05, "#3B3D40", 8);
  }
  // Frame, cab and tender with coal.
  b.box([0, 1.15, 0.6], [1.0, 0.7, 9.4], "#232426");
  for (const s of [-1, 1]) b.box([s * 1.32, 2.55, -4.05], [0.07, 1.7, 1.7], black).box([s * 1.32, 3.55, -4.5], [0.07, 0.5, 0.8], black).box([s * 1.36, 3.0, -3.9], [0.02, 0.04, 0.9], steel);
  b.box([0, 3.0, -3.22], [2.6, 2.4, 0.08], "#2A2B2D").box([0, 3.92, -4.1], [2.9, 0.09, 2.2], edge).box([0, 1.6, -4.1], [2.6, 0.12, 2.0], "#232426");
  b.box([0, 2.2, -8.0], [2.7, 1.7, 5.2], black).box([0, 3.08, -8.0], [2.76, 0.07, 5.26], edge).box([0, 1.2, -8.0], [2.2, 0.4, 5.4], "#232426");
  for (let i = 0; i < 90; i++) b.box([-1.1 + 2.2 * noise(i * 3.1, 1, 1), 3.1 + 0.55 * noise(i * 1.3, 4, 2), -9.8 + 3.8 * noise(i * 2.3, 7, 7)], [0.4, 0.3, 0.4], "#1D1D1F", frameOf(i, i * 2, i * 3), 0.7 + 0.6 * noise(i, 2, 5));
};
const disc3 = (b: Builder, at: V, r: number, color: string, steps = 36) => { for (let i = 0; i < steps; i++) { const p = (k: number): V => [at[0] + r * Math.cos((k / steps) * 6.2832), at[1] + r * Math.sin((k / steps) * 6.2832), at[2]]; b.tri(at, p(i), p(i + 1), color); } };
/** The rods between the wheels, for a wheel that has turned by `turn`. */
export const rods = (b: Builder, turn: number) => {
  b.place([0, 0, 0]);
  for (const s of [-1, 1]) {
    const t = turn + (s > 0 ? 0 : Math.PI / 2), [y, z] = [DRIVER + 0.33 * Math.cos(t), 0.33 * Math.sin(t)];
    b.beam([s * 0.84, y, DRIVERS[0] + z], [s * 0.84, y, DRIVERS[2] + z], 0.05, 0.13, "#A8A398");
    const cross = 2.55 + z * 0.96; b.beam([s * 0.92, y, z], [s * 0.96, 0.98, cross], 0.05, 0.12, "#B5B0A4").beam([s * 0.98, 0.98, cross], [s * 1.02, 0.98, 3.35], 0.05, 0.05, "#C2BDB0").box([s * 0.98, 0.98, cross], [0.12, 0.24, 0.3], "#7E7A70").box([s * 0.98, 1.18, 2.6], [0.06, 0.06, 1.5], "#6A675F").box([s * 0.98, 0.78, 2.6], [0.06, 0.06, 1.5], "#6A675F");
    b.tube([[s * 0.76, y, z], [s * 0.96, y, z]], 0.06, "#8D887C", 10);
    for (const d of DRIVERS) b.tube([[s * 0.76, y, d + z], [s * 0.88, y, d + z]], 0.055, "#8D887C", 10);
  }
};
export const COACH = 17;
/** A wooden coach with a door near each end. `at` is its middle. Warm lamps burn inside if `lit`. */
export const coach = (b: Builder, z0: number, open = false) => {
  b.place([0, 0, z0]);
  const [body, dark, roof] = ["#5E4638", "#3A2C24", "#55534E"];
  const half = COACH / 2 - 0.15, doors = [-half + 0.75, half - 0.75];
  b.box([0, 1.08, 0], [2.5, 0.16, half * 2], "#2B2927");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 118; i++) { const z = -half + ((i + 0.5) * half * 2) / 118; if (doors.some((d) => Math.abs(d - z) < 0.44)) continue; b.box([s * 1.36, 1.68, z], [0.05, 1.06, (half * 2) / 118 - 0.008], body, frameOf(0), 0.8 + 0.4 * noise(i * 2.3, s, 3)); }
    b.box([s * 1.36, 3.2, 0], [0.06, 0.34, half * 2], body, frameOf(0), 0.9).box([s * 1.385, 2.24, 0], [0.06, 0.07, half * 2], dark).box([s * 1.385, 3.04, 0], [0.06, 0.06, half * 2], dark);
    for (let i = 0; i <= 14; i++) { const z = 1.25 - half + (i * (half * 2 - 2.5)) / 14; b.box([s * 1.36, 2.64, z], [0.07, 0.8, 0.13], body, frameOf(0), 0.9); if (i < 14) b.box([s * 1.35, 2.62, z + 0.51], [0.03, 0.03, 0.9], dark); }
    for (const d of doors) { for (const e of [-0.44, 0.44]) b.box([s * 1.37, 2.15, d + e], [0.08, 1.95, 0.07], dark); if (!open) b.box([s * 1.33, 1.95, d], [0.05, 1.6, 0.84], body, frameOf(0), 0.7); b.box([s * 1.45, 0.86, d], [0.32, 0.05, 0.8], dark).tube([[s * 1.45, 1.5, d - 0.6], [s * 1.45, 2.6, d - 0.6]], 0.018, "#B5A67E", 6); }
    for (const z of [-half + 2.6, half - 2.6]) for (const q of [-0.95, 0.95]) b.tube([[s * 0.68, 0.43, z + q], [s * 0.78, 0.43, z + q]], 0.43, "#5C5850", 24);
    for (const z of [-half + 2.6, half - 2.6]) b.box([s * 0.95, 0.55, z], [0.1, 0.3, 2.7], "#2E2C2A");
  }
  b.box([0, 2.25, -half], [2.7, 2.3, 0.08], body).box([0, 2.25, half], [2.7, 2.3, 0.08], body);
  for (let i = 0; i < 12; i++) { const [a, c] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI]; const p = (t: number, z: number): V => [1.46 * Math.cos(t), 3.36 + 0.42 * Math.sin(t), z]; b.quad(p(a, half + 0.1), p(a, -half - 0.1), p(c, -half - 0.1), p(c, half + 0.1), roof, 0.9 + 0.2 * noise(i, 3, z0)); }
  for (let i = 0; i < 6; i++) b.tube([[0, 3.76, -half + 1.6 + i * 2.7], [0, 3.95, -half + 1.6 + i * 2.7]], 0.13, "#45433F", 10);
  b.box([0, 3.33, 0], [2.6, 0.03, half * 2 - 0.1], "#8F7D62");
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) b.box([s * 0.85, 1.75, -half + 2 + i * 1], [0.95, 0.95, 0.08], "#4B382B");
};
export const track = (b: Builder, from: number, to: number, x = 0) => {
  b.place([x, 0, 0]);
  for (let z = from; z < to; z += 0.62) b.box([0.03 * Math.sin(z * 7), -0.24, z], [2.2, 0.14, 0.22], "#4D4238", frameOf(0.02 * Math.sin(z * 3)), 0.7 + 0.5 * noise(z * 2.1, 1, 1));
  for (const s of [-1, 1]) b.box([s * 0.56, -0.08, (from + to) / 2], [0.07, 0.16, to - from], "#8F8A80");
};
