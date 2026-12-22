import { Builder, createRandom, vectors, type Vec3 } from "@motionstudio/engine";
import { BufferGeometry, Color, Float32BufferAttribute } from "three";

/** The beach. The sea lies towards -z, its level is 0, and the sand rises towards the viewer. */
export const sandAt = (x: number, z: number) => {
  const slope = z < 0 ? z * 0.09 : z < 24 ? z * 0.062 : 1.49 + (z - 24) * 0.035;
  const dry = Math.min(1, Math.max(0, (z - 3) / 8));
  return slope + dry * (0.34 * vectors.noise(x * 0.16, z * 0.2, 2) + 0.09 * vectors.noise(x * 0.9, z * 0.9, 5) - 0.2) + 0.05 * vectors.noise(x * 0.3, z * 0.12, 8);
};

export const makeSand = () => {
  const [columns, rows] = [260, 330];
  const positions: number[] = [], colors: number[] = [], faces: number[] = [];
  const wet = new Color("#7A6A54"), dry = new Color("#C9B48E");
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const x = -65 + (130 * i) / columns, z = -90 + 140 * (j / rows);
    positions.push(x, sandAt(x, z), z);
    const k = Math.min(1, Math.max(0, (z - 1.2 - 1.2 * vectors.noise(x * 0.25, 1, 4)) / 1.6));
    const c = wet.clone().lerp(dry, k * k * (3 - 2 * k));
    colors.push(c.r, c.g, c.b);
    if (i < columns && j < rows) { const a = j * (columns + 1) + i, b = a + columns + 1; faces.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.setIndex(faces); g.computeVertexNormals();
  return g;
};

/** A coconut palm: a bent trunk, and a crown that is a mesh of its own so that the wind can move it. */
export const makePalm = (seed: string, tall: number, lean: number) => {
  const random = createRandom(seed);
  const trunk = new Builder(), crown = new Builder();
  const at = (t: number): Vec3 => [lean * t * t, tall * t, 0.12 * lean * Math.sin(t * 3)];
  for (let i = 0; i < 26; i++) {
    const t = i / 26, r = 0.2 - 0.09 * t + (i === 0 ? 0.08 : 0);
    trunk.tube([at(t), at((i + 1.08) / 26)], r + (i % 2) * 0.008, i % 2 ? "#6E6253" : "#7C6F5E", 9);
  }
  const top = at(1), n = 23;
  for (let f = 0; f < n; f++) {
    const turn = f * 2.39996 + random.range(`t${f}`, -0.2, 0.2), level = f / n; // the lowest fronds are the oldest
    const up = 1.05 - 1.55 * (1 - level) ** 1.1 * 0.9 - (level < 0.2 ? 0.5 : 0), long = random.range(`l${f}`, 3.3, 4.4) * (level > 0.85 ? 0.75 : 1);
    const color = level < 0.13 ? "#8A7440" : random.pick(`c${f}`, ["#4E6B2C", "#5B7833", "#456227", "#6A823B"]);
    const rib = (t: number): Vec3 => {
      const out = long * (t - 0.12 * t * t), high = up * long * 0.55 * t - (0.42 + 0.2 * (1 - level)) * long * t * t;
      return [top[0] + Math.cos(turn) * out, top[1] + high, top[2] + Math.sin(turn) * out];
    };
    const side: Vec3 = [-Math.sin(turn), 0, Math.cos(turn)];
    const pieces = 30;
    crown.tube([0, 0.25, 0.5, 0.75, 1].map(rib), 0.022, "#8C8A4C", 4);
    for (let i = 2; i < pieces; i++) for (const s of [-1, 1]) {
      const t = i / pieces, p = rib(t), q = rib(Math.min(1, t + 0.034));
      const reach = 0.95 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.7 * random.range(`r${f}${i}${s}`, 0.8, 1.1);
      const tip = vectors.add(vectors.add(rib(Math.min(1, t + 0.11)), vectors.mul(side, s * reach * 0.78)), [0, -reach * random.range(`d${f}${i}${s}`, 0.42, 0.75), 0]);
      crown.tri(p, q, tip, color, undefined, random.range(`s${f}${i}${s}`, 0.75, 1.2));
    }
  }
  for (let i = 0; i < 7; i++) { const a = i * 0.9; trunk.tube([[top[0] + 0.2 * Math.cos(a), top[1] - 0.12, top[2] + 0.2 * Math.sin(a)], [top[0] + 0.24 * Math.cos(a), top[1] - 0.38, top[2] + 0.24 * Math.sin(a)]], 0.11, "#77803A", 7); }
  return { trunk: trunk.build(), crown: crown.build(), top };
};

/** An oruwa, the outrigger boat of Sri Lanka's fishermen: a narrow hull with plank sides, two bent poles, and a float. Bow towards -z. */
export const makeBoat = () => {
  const b = new Builder(), L = 3.6, n = 28;
  const ring = (i: number) => {
    const u = -1 + (2 * i) / n, end = Math.abs(u) ** 3, z = u * L;
    const rise = 0.42 * end, belly = 0.3 * (1 - 0.8 * end), wide = 0.2 * (1 - 0.72 * end);
    return { z, keel: rise, belly, wide, top: 0.98 + 0.4 * end, mid: 0.42 + 0.3 * end };
  };
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const a = ring(i), c = ring(i + 1);
    const face = (p: Vec3, q: Vec3, r: Vec3, t: Vec3, color: string, shade = 1) => (s > 0 ? b.quad(p, t, r, q, color, shade) : b.quad(p, q, r, t, color, shade));
    face([0, a.keel, a.z], [0, c.keel, c.z], [s * c.belly, (c.keel + c.mid) / 2, c.z], [s * a.belly, (a.keel + a.mid) / 2, a.z], "#4A3A2C");
    face([s * a.belly, (a.keel + a.mid) / 2, a.z], [s * c.belly, (c.keel + c.mid) / 2, c.z], [s * c.wide, c.mid, c.z], [s * a.wide, a.mid, a.z], "#574434");
    const stripe = (from: number, to: number, color: string) => {
      const y = (r: typeof a, t: number) => r.mid + (r.top - r.mid) * t, w = (r: typeof a) => s * (r.wide + 0.012);
      face([w(a), y(a, from), a.z], [w(c), y(c, from), c.z], [w(c), y(c, to), c.z], [w(a), y(a, to), a.z], color, i % 5 === 0 ? 0.9 : 1);
    };
    stripe(0, 0.3, "#2F6F87"); stripe(0.3, 0.4, "#D9CDB2"); stripe(0.4, 0.86, "#2F6F87"); stripe(0.86, 1, "#B4532F");
    // The inside, dark, and the rim.
    face([s * (a.wide - 0.03), a.top, a.z], [s * (c.wide - 0.03), c.top, c.z], [s * (c.wide - 0.03), c.mid, c.z], [s * (a.wide - 0.03), a.mid, a.z], "#33291F");
    b.beam([s * a.wide, a.top, a.z], [s * c.wide, c.top, c.z], 0.07, 0.045, "#8C6F4C");
  }
  for (const z of [-1.5, 1.4]) {
    const pole = (t: number): Vec3 => [-0.35 + 3.0 * t, 1.06 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.8)) - 0.92 * t ** 3, z + 0.03 * Math.sin(t * 9)];
    b.tube(Array.from({ length: 13 }, (_, i) => pole(i / 12)), 0.045, "#94805E", 8);
    for (const x of [-0.17, 0.17]) b.tube([[x, 1.0, z - 0.07], [x, 1.18, z], [x, 1.0, z + 0.07]], 0.02, "#C9BC9A", 5);
  }
  b.tube([[2.65, 0.36, -2.5], [2.65, 0.26, -2.2], [2.65, 0.24, 0], [2.65, 0.26, 2.0], [2.65, 0.33, 2.3]], 0.13, "#6A5642", 9);
  b.beam([-0.02, 1.02, -2.9], [0.06, 1.1, 1.0], 0.05, 0.05, "#A08C68"); // an oar laid along the hull
  return b.build();
};

/** A warning tower: a mast on four legs, a ladder, a solar panel, and horns to all sides. Its form is general, not a copy of a real one. */
export const makeTower = () => {
  const b = new Builder(), H = 9.2, half = (y: number) => 0.62 - 0.4 * (y / H);
  const leg = (sx: number, sz: number, y: number): Vec3 => [sx * half(y), y, sz * half(y)];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.tube([leg(sx, sz, -0.3), leg(sx, sz, H)], 0.055, "#C9CDCC", 8);
  for (let i = 0; i < 9; i++) {
    const [y0, y1] = [(i / 9) * H, ((i + 1) / 9) * H], color = i % 2 ? "#C9CDCC" : "#B7433A";
    for (const [[ax, az], [cx, cz]] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]] as const) {
      b.tube([leg(ax, az, y0), leg(cx, cz, y1)], 0.024, color, 5); b.tube([leg(ax, az, y1), leg(cx, cz, y1)], 0.028, color, 5);
    }
  }
  b.box([0, H + 0.04, 0], [0.75, 0.08, 0.75], "#8D9393").tube([[0, H, 0], [0, H + 1.7, 0]], 0.06, "#C9CDCC", 8);
  for (const y of [0.55, 1.1]) for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + 0.6, d: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    for (let r = 0; r < 7; r++) b.tube([vectors.add([0, H + y, 0], vectors.mul(d, 0.12 + r * 0.075)), vectors.add([0, H + y, 0], vectors.mul(d, 0.2 + r * 0.075))], 0.06 + 0.17 * (r / 6) ** 1.8, "#E4E2DA", 14);
  }
  b.place([0, 6.3, half(6.3) + 0.12], 0, -0.6).box([0, 0, 0], [1.0, 0.04, 0.7], "#1D2B45").place([0, 0, 0]).box([0.1, 1.5, half(1.5) + 0.12], [0.5, 0.7, 0.25], "#D5D3CB");
  return b.build();
};
