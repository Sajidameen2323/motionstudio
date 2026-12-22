import { createRandom } from "@motionstudio/engine";
import { add, Builder, frameOf, mix, mul, noise, sub, type V } from "./short";

/** Throws of a die, always the same for the same seed. */
const diceOf = (seed: string) => { const { range } = createRandom(seed); let i = 0; return () => range(i++, 0, 1); };

/** Cedar that has stood in sun and rain for years: more grey than brown. */
const WOOD = ["#8B7257", "#7A6650", "#957C60", "#6F5D4B"] as const;
export interface House { at: V; yaw: number; wide: number; deep: number; floors: 1 | 2; seed: number; fine?: boolean; /** After the pressure wave: tiles, paper and glass gone, the frame leaning. 0 to 1. */ broken?: number }
/** A wooden town house of the 1920s and 1930s: lattice, sliding doors, plaster above, dark boards at the sides, round tiles. */
export const house = (b: Builder, { at, yaw, wide, deep, floors, seed, fine = true, broken = 0 }: House) => {
  const random = diceOf(`house-${seed}`);
  const wood = WOOD[seed % 4] ?? WOOD[0];
  const plaster = ["#DDD3BA", "#CFC4AA", "#E0D8C4", "#C2B79F"][(seed * 3) % 4] ?? "#C9BFA6";
  const tile = ["#4C5054", "#565757", "#45494F"][seed % 3] ?? "#4C5054";
  b.place(at, yaw, broken * 0.07 * (random() - 0.2), broken * 0.09 * (random() - 0.5));
  const lost = broken * 0.62;
  const [w, d, first] = [wide / 2, deep / 2, 2.75];
  const top = floors === 2 ? 5.15 : first;
  b.box([0, 0.12, 0], [wide + 0.1, 0.24, deep + 0.1], "#77726A");
  b.box([0, top / 2 + 0.1, -0.06], [wide - 0.06, top - 0.1, deep - 0.14], plaster);
  // Sides of dark, charred boards.
  for (const s of [-1, 1]) for (let i = 0; i < Math.round(deep / 0.3); i++) b.box([s * w, top / 2 + 0.05, -d + 0.15 + i * 0.3], [0.035, top - 0.15, 0.285], "#4B4139", frameOf(0), 0.75 + 0.5 * random());
  // Front, ground floor: posts, doors and lattice.
  const bays = Math.max(3, Math.round(wide / 1.8)), bay = wide / bays;
  b.box([0, 1.35, d - 0.12], [wide - 0.1, 2.5, 0.04], "#3A3027");
  for (let i = 0; i <= bays; i++) b.box([-w + i * bay, 1.4, d], [0.13, 2.6, 0.13], wood);
  b.box([0, 2.42, d], [wide, 0.16, 0.12], wood).box([0, 0.3, d], [wide, 0.12, 0.14], wood);
  const door = Math.floor(random() * bays);
  for (let i = 0; i < bays; i++) {
    const x = -w + (i + 0.5) * bay;
    if (i === door) {
      for (const s of [0, 1]) {
        const px = x + (s - 0.5) * bay * 0.46;
        b.box([px, 1.33, d - 0.05 - s * 0.04], [bay * 0.47, 2.02, 0.03], "#B7AF9B", frameOf(0), 0.55);
        for (let q = 0; q <= 3; q++) b.box([px - bay * 0.22 + (q * bay * 0.44) / 3, 1.33, d - 0.03 - s * 0.04], [0.035, 2.02, 0.03], wood);
        for (let q = 0; q <= 4; q++) b.box([px, 0.36 + q * 0.49, d - 0.03 - s * 0.04], [bay * 0.47, 0.035, 0.03], wood);
      }
    } else {
      b.box([x, 0.62, d - 0.02], [bay - 0.12, 0.56, 0.05], wood, frameOf(0), 0.8);
      const bars = Math.round(bay / 0.105);
      for (let q = 1; q < bars; q++) if (broken === 0 || random() >= broken * 0.45) b.box([x - bay / 2 + (q * bay) / bars, 1.62, d + 0.015], [0.036, 1.5, 0.05], wood, frameOf(0), 0.85 + 0.3 * random());
      b.box([x, 1.62, d + 0.03], [bay - 0.1, 0.05, 0.05], wood);
      // In August a blind of split reed hangs in front of many windows.
      if (random() > 0.45 + broken) {
        const drop = 0.7 + random() * 0.75;
        for (let y = 0; y < drop; y += 0.032) b.box([x, 2.36 - y, d + 0.1 + 0.03 * y], [bay * 0.86, 0.024, 0.012], "#BFA876", frameOf(0), 0.85 + 0.25 * random());
        for (const q of [-0.3, 0, 0.3]) b.box([x + q * bay, 2.36 - drop / 2, d + 0.112 + 0.015 * drop], [0.012, drop, 0.006], "#6E5B3C");
      }
    }
  }
  // The small roof over the ground floor.
  if (floors === 2) {
    b.tiles([-w - 0.2, 3.12, d - 0.05], [wide + 0.4, 0, 0], [0, -0.42, 1.05], tile, seed, fine, lost).box([0, 2.68, d + 0.94], [wide + 0.4, 0.09, 0.07], wood);
    for (let i = 0; i < wide / 0.45; i++) b.beam([-w + i * 0.45, 2.98, d], [-w + i * 0.45, 2.66, d + 0.96], 0.05, 0.07, wood);
    // Upper windows behind a rail.
    b.box([0, 4.1, d + 0.0], [wide * 0.8, 1.32, 0.05], "#3B342C");
    const panes = Math.round((wide * 0.8) / 0.85);
    for (let i = 0; i < panes; i++) {
      const x = -wide * 0.4 + (i + 0.5) * ((wide * 0.8) / panes);
      if (random() > 0.35 + 0.6 * broken) b.box([x, 4.1, d + 0.03], [(wide * 0.8) / panes - 0.06, 1.24, 0.02], "#CFC6AE", frameOf(0), 0.75);
      for (let q = 0; q <= 2; q++) b.box([x - 0.4 + q * 0.4, 4.1, d + 0.05], [0.032, 1.28, 0.03], wood);
      for (let q = 0; q <= 3; q++) b.box([x, 3.48 + q * 0.42, d + 0.05], [0.84, 0.03, 0.03], wood);
    }
    b.box([0, 3.82, d + 0.3], [wide * 0.84, 0.06, 0.05], wood).box([0, 3.45, d + 0.3], [wide * 0.84, 0.05, 0.05], wood);
    for (let i = 0; i <= wide * 0.84 / 0.16; i++) b.box([-wide * 0.42 + i * 0.16, 3.62, d + 0.3], [0.028, 0.4, 0.028], wood);
    for (const s of [-1, 0, 1]) b.box([s * wide * 0.42, 3.58, d + 0.18], [0.07, 0.6, 0.3], wood);
  }
  // The main roof: ridge along the street.
  const rise = deep * 0.24, over = 0.62;
  const [ridge, eave] = [top + rise + 0.1, top - 0.1];
  b.tiles([-w - 0.45, ridge, 0], [wide + 0.9, 0, 0], [0, eave - ridge, d + over], tile, seed + 11, fine, lost);
  b.tiles([w + 0.45, ridge, 0], [-wide - 0.9, 0, 0], [0, eave - ridge, -d - over], tile, seed + 17, false, lost);
  b.box([0, ridge + 0.09, 0], [wide + 1, 0.2, 0.24], tile, frameOf(0), 0.85).box([0, ridge + 0.22, 0], [wide + 1.05, 0.09, 0.17], tile, frameOf(0), 1.1);
  for (const s of [-1, 1]) {
    b.tri([s * w, top, s * d], [s * w, top, -s * d], [s * w, ridge - 0.12, 0], plaster);
    b.box([s * (w + 0.53), ridge + 0.17, 0], [0.09, 0.42, 0.42], tile);
    for (const q of [-1, 1]) b.beam([s * (w + 0.42), ridge - 0.1, 0], [s * (w + 0.42), eave - 0.1, q * (d + over)], 0.07, 0.16, wood);
  }
  for (let i = 0; i < (wide + 0.8) / 0.42; i++) b.beam([-w - 0.36 + i * 0.42, top + 0.28, d - 0.4], [-w - 0.36 + i * 0.42, eave - 0.1, d + over - 0.04], 0.055, 0.075, wood);
  if (broken > 0) for (let i = 0; i < 9; i++) b.beam([-w + i * wide / 8, ridge - 0.25, 0], [-w + i * wide / 8, eave - 0.1, d + 0.2], 0.09, 0.12, wood).beam([-w, ridge - 0.3 - i * (ridge - eave) / 9, 0.1 + i * d / 9], [w, ridge - 0.3 - i * (ridge - eave) / 9, 0.1 + i * d / 9], 0.05, 0.05, wood);
  // Life in front of it: a water tank against fire, a bench or pots.
  if (random() > 0.35) b.box([w * 0.55, 0.4, d + 0.5], [0.95, 0.8, 0.6], "#8B877E").box([w * 0.55, 0.79, d + 0.5], [0.8, 0.03, 0.46], "#27302F");
  for (let i = 0; i < 3; i++) if (random() > 0.4) {
    const x = -w * 0.7 + i * 0.42;
    b.tube([[x, 0, d + 0.4], [x, 0.3, d + 0.4]], 0.13, "#6E4A36", 10);
    for (let q = 0; q < 26; q++) { const t = random() * 6.283, l = 0.12 + random() * 0.2, y = 0.3 + random() * 0.38; const e: V = [x + Math.cos(t) * l, y + 0.05, d + 0.4 + Math.sin(t) * l]; b.quad([x, y - 0.1, d + 0.4], add(e, [0.05, -0.06, 0]), add(e, [0, 0.05, 0]), add(e, [-0.05, 0, 0.04]), "#55643C", 0.6 + random() * 0.7); }
  }
};

/** A wooden pole with cross arms. Returns where the wires hang. */
export const pole = (b: Builder, at: V, tall: number, arms = 2): V[] => {
  b.place([0, 0, 0]);
  b.tube([at, add(at, [0, tall * 0.5, 0]), add(at, [0.03, tall, 0])], 0.115, "#4A3C30", 9);
  const hooks: V[] = [];
  for (let i = 0; i < arms; i++) {
    const y = tall - 0.35 - i * 0.6;
    b.box(add(at, [0, y, 0.1]), [1.9, 0.11, 0.1], "#54463A");
    for (const x of [-0.85, -0.4, 0.4, 0.85]) { b.box(add(at, [x, y + 0.13, 0.1]), [0.075, 0.15, 0.075], "#D8D4C8"); hooks.push(add(at, [x, y + 0.21, 0.1])); }
  }
  return hooks;
};
export const wire = (b: Builder, a: V, c: V, sag: number, radius = 0.011) => {
  b.place([0, 0, 0]);
  const points: V[] = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; const p = mix(a, c, t); points.push([p[0], p[1] - sag * 4 * t * (1 - t), p[2]]); }
  b.tube(points, radius, "#1A1A1A", 4);
};

/** Hills one behind another. The haze of the shot does the rest. */
export const hills = (b: Builder, away: number, tall: number, seed: number, color: string, from = -1.2, to = 1.2) => {
  b.place([0, 0, 0]);
  const steps = 90;
  const top = (t: number) => tall * (0.35 + 0.65 * noise(t * 3.2 + seed, seed, 0) + 0.2 * noise(t * 11 + seed, 2, seed) + 0.05 * noise(t * 43, 5, seed));
  for (let i = 0; i < steps; i++) {
    const [s, t] = [i / steps, (i + 1) / steps].map((v) => from + (to - from) * v) as [number, number];
    const [a, c]: [V, V] = [[Math.sin(s) * away, 0, -Math.cos(s) * away], [Math.sin(t) * away, 0, -Math.cos(t) * away]];
    b.quad(add(a, [0, -5, 0]), add(c, [0, -5, 0]), add(c, [0, top(t), 0]), add(a, [0, top(s), 0]), color);
  }
};

/** The hammerhead crane of the Nagasaki shipyard, built in 1909, about 62 m tall with a 73 m arm. Simplified. */
export const crane = (b: Builder, at: V, yaw: number, color: string) => {
  b.place(at, yaw);
  const s = 6.4;
  const frame = (y0: number, y1: number, w0: number, w1: number, parts: number) => {
    for (let i = 0; i < parts; i++) {
      const [t, u] = [i / parts, (i + 1) / parts];
      const [ya, yb, wa, wb] = [y0 + (y1 - y0) * t, y0 + (y1 - y0) * u, w0 + (w1 - w0) * t, w0 + (w1 - w0) * u];
      const ring = (y: number, w: number): V[] => [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]];
      const [p, q] = [ring(ya, wa), ring(yb, wb)];
      for (let k = 0; k < 4; k++) {
        const [a, c, d, e] = [p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k]];
        if (a && c && d && e) b.beam(a, e, 0.9, 0.9, color).beam(a, d, 0.4, 0.4, color).beam(c, e, 0.4, 0.4, color).beam(e, d, 0.55, 0.55, color);
      }
    }
  };
  frame(0, 46, s, s * 0.78, 5);
  b.box([0, 48, 0], [11, 3.4, 11], color);
  const [back, front] = [-24, 49];
  const topY = (x: number) => 56 + 5 * Math.max(0, 1 - Math.abs(x) / 30);
  for (const z of [-2.6, 2.6]) {
    b.beam([back, 51, z], [front, 51, z], 0.9, 1.1, color);
    for (let x = back; x < front; x += 6.08) {
      const y = Math.min(x + 6.08, front);
      b.beam([x, topY(x), z], [y, topY(y), z], 0.6, 0.7, color).beam([x, 51, z], [x, topY(x), z], 0.45, 0.45, color).beam([x, 51, z], [y, topY(y), z], 0.35, 0.35, color).beam([y, 51, z], [x, topY(x), z], 0.3, 0.3, color);
    }
  }
  b.box([-20, 53, 0], [8, 5, 6.5], color).box([26, 52.6, 0], [4, 2, 5], color);
  b.beam([26, 51, 0], [26, 30, 0], 0.25, 0.25, color).box([26, 29, 0], [1.6, 2, 1.6], color);
};

/** Grass, thin and bent, on both sides of a path. */
export const grass = (b: Builder, count: number, where: (r: () => number) => V, seed: string, tall = 0.35, colors: readonly string[] = ["#66683C", "#7C7A48", "#535A34"]) => {
  const random = diceOf(seed);
  b.place([0, 0, 0]);
  const next = () => random();
  for (let i = 0; i < count; i++) {
    const o = where(next);
    const [h, turn, lean] = [tall * (0.5 + random()), random() * 6.283, 0.15 + random() * 0.5];
    const side: V = [Math.cos(turn) * 0.011, 0, Math.sin(turn) * 0.011], way: V = [-Math.sin(turn) * lean * h, 0, Math.cos(turn) * lean * h];
    const [middle, end] = [add(add(o, mul(way, 0.35)), [0, h * 0.6, 0]), add(add(o, way), [0, h, 0])];
    const color = colors[i % colors.length] ?? "#66683C";
    const n: V = [0, 1, 0];
    b.tri(sub(o, side), add(o, side), middle, color, [n, n, n], 0.6 + random() * 0.6); b.tri(sub(middle, mul(side, 0.7)), add(middle, mul(side, 0.7)), end, color, [n, n, n], 0.8 + random() * 0.6);
  }
};
