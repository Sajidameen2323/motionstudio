import { add, cross, frameOf, mix, mul, noise, sub, unit, type Builder, type Frame, type V } from "./short";

/**
 * Streetcar of the Hiroshima 650 series of 1942: 12.38 m long, 2.44 m wide, three doors a side with four windows between them, a bow
 * collector. Two of these cars were hit at Eba. Sizes, doors, collector and the two colours grey and blue are documented. Which colour is
 * above, the exact tones, the frames and the inside are not checked. The front is +z. The windows are open: one sees people and light.
 */
export const tram = (b: Builder) => {
  b.place([0, 0, 0]);
  const [half, side] = [6.19, 1.2];
  const [low, high, roof, line, inside] = ["#7D8E95", "#BDB9A8", "#74726A", "#3E4A50", "#9A8768"];
  const flat = frameOf(0);
  const doors = [[-5.2, 0.42], [0, 0.66], [5.2, 0.42]] as const;
  const walls = [[-5.72, -5.62], [-4.78, -0.66], [0.66, 4.78], [5.62, 5.72]] as const;
  for (const s of [-1, 1]) {
    for (const [from, to] of walls) {
      const [m, w] = [(from + to) / 2, to - from];
      // Sheet metal, one plate beside the other: the sky lies on its upper part, dust of the road on the lower.
      const plates = Math.max(1, Math.round(w / 1.03));
      for (let i = 0; i < plates; i++) {
        const z = from + ((i + 0.5) * w) / plates, tone = 0.9 + 0.2 * noise(z * 3.1, s, 2);
        for (let r = 0; r < 9; r++) b.box([s * (side - 0.002 * Math.abs(r - 4) ** 1.2), 0.77 + r * 0.103, z], [0.06, 0.1035, w / plates - 0.012], r < 2 ? "#7D7666" : low, flat, tone * (0.78 + 0.82 * Math.pow(r / 8, 2.2)));
        b.box([s * (side - 0.012), 1.18, z + w / plates / 2], [0.05, 0.9, 0.014], "#39444A");
        for (let q = 0; q < 5; q++) { const at = z + (noise(z * 7 + q, 4, s) - 0.5) * 0.95, long = 0.1 + 0.4 * noise(q, z * 5, 1); b.box([s * (side + 0.031), 1.6 - long / 2, at], [0.002, long, 0.008 + 0.014 * noise(q, 3, z)], q % 2 ? "#7A5F48" : "#4A555B", flat, 0.95); }
      }
      b.box([s * (side + 0.028), 1.36, m], [0.016, 0.022, w], "#C9C3B0", flat, 0.9);
      b.box([s * side, 1.655, m], [0.1, 0.05, w], line).box([s * (side + 0.004), 0.74, m], [0.07, 0.05, w], line);
      if (w < 1) { b.box([s * side, 2.1, m], [0.06, 1, w], high); continue; }
      for (let i = 0; i <= 4; i++) b.box([s * side, 2.08, from + (i * w) / 4], [0.065, 0.86, i === 0 || i === 4 ? 0.16 : 0.09], high);
      for (let i = 0; i < 4; i++) { const z = from + ((i + 0.5) * w) / 4; b.box([s * (side - 0.02), 2.06 + 0.12 * ((i * 7) % 3), z], [0.03, 0.045, w / 4 - 0.08], "#6B5A45").box([s * (side - 0.035), 1.71, z], [0.03, 0.04, w / 4 - 0.08], "#6B5A45"); }
      for (let z = from + 0.06; z < to; z += 0.13) b.box([s * (side + 0.033), 1.6, z], [0.012, 0.016, 0.016], low, flat, 1.15).box([s * (side + 0.033), 0.8, z], [0.012, 0.016, 0.016], low, flat, 1.15);
    }
    // One long band above, a drip rail, and the edge of the roof bending in.
    b.box([s * side, 2.67, 0], [0.065, 0.34, half * 2 - 0.95], high).box([s * (side + 0.03), 2.85, 0], [0.06, 0.035, half * 2 - 0.9], line).box([s * (side - 0.08), 2.93, 0], [0.24, 0.14, half * 2 - 0.9], roof).box([s * (side - 0.27), 3.03, 0], [0.36, 0.12, half * 2 - 1], roof, flat, 1.05);
    for (const [z, w] of doors) {
      const leaves = w > 0.5 ? 2 : 1;
      for (let i = 0; i < leaves; i++) {
        const [size, m] = [(w * 2) / leaves, z - w + ((i + 0.5) * w * 2) / leaves];
        b.box([s * (side - 0.06), 0.9, m], [0.04, 0.66, size - 0.02], low, flat, 0.86).box([s * (side - 0.06), 1.45, m], [0.04, 0.44, size - 0.02], low, flat, 1.2).box([s * (side - 0.045), 1.12, m], [0.03, 0.7, size - 0.24], low, flat, 0.95).box([s * (side - 0.06), 2.47, m], [0.04, 0.12, size - 0.02], high, flat, 0.9);
        for (const q of [-1, 1]) b.box([s * (side - 0.06), 2.05, m + q * (size / 2 - 0.05)], [0.045, 0.8, 0.09], high, flat, 0.9);
        b.box([s * (side - 0.06), 2.05, m], [0.03, 0.04, size - 0.1], "#6B5A45");
      }
      b.box([s * (side - 0.02), 0.5, z], [0.3, 0.05, w * 2], "#3B3A36").tube([[s * (side + 0.05), 1.0, z - w - 0.05], [s * (side + 0.05), 1.9, z - w - 0.05]], 0.014, "#B9A878", 6);
    }
    // Bench along the side, and a rail with straps.
    b.box([s * 0.92, 1.24, 0], [0.42, 0.08, 9.2], "#5E4A38").tube([[s * 0.55, 2.55, -5], [s * 0.55, 2.55, 5]], 0.014, "#8D8468", 5);
    for (let z = -4.6; z < 4.8; z += 0.45) b.tube([[s * 0.55, 2.55, z], [s * 0.55, 2.36, z]], 0.008, "#D9CDAE", 4).box([s * 0.55, 2.33, z], [0.1, 0.05, 0.02], "#D9CDAE");
  }
  for (const e of [-1, 1]) {
    const [near, back] = [e * half, e * (half - 0.48)];
    for (const [p, q] of [[[-0.6, near], [0.6, near]], [[0.6, near], [side, back]], [[-side, back], [-0.6, near]]] as const) {
      const [a, c]: [V, V] = [[p[0], 0, p[1]], [q[0], 0, q[1]]];
      const r = unit(sub(c, a)), f: Frame = { r, u: [0, 1, 0], f: cross(r, [0, 1, 0]) }, w = Math.hypot(c[0] - a[0], c[2] - a[2]), m = mix(a, c, 0.5);
      b.box([m[0], 1.18, m[2]], [w, 0.95, 0.06], low, f).box([m[0], 2.66, m[2]], [w, 0.38, 0.06], high, f).box([m[0], 1.66, m[2]], [w, 0.05, 0.1], line, f).box([m[0], 2.86, m[2]], [w + 0.04, 0.04, 0.12], line, f).box([m[0], 0.74, m[2]], [w, 0.06, 0.08], line, f).box([m[0], 2.93, m[2]], [w - 0.06, 0.12, 0.5], roof, f);
      for (const o of [a, c]) b.box([o[0], 2.06, o[2]], [0.09, 0.9, 0.09], high, f);
      b.box([m[0], 2.26, m[2]], [w, 0.035, 0.04], high, f, 0.8);
    }
    b.box([0, 2.66, e * (half + 0.045)], [0.82, 0.24, 0.04], "#3A3934").box([0, 0.55, e * (half - 0.05)], [1.7, 0.1, 0.3], "#33322F").box([0, 0.4, e * (half - 0.35)], [1.5, 0.05, 0.6], "#4A4944");
    b.tube([[0, 1.36, e * (half + 0.02)], [0, 1.36, e * (half + 0.14)]], 0.12, "#55564F", 16);
    for (let i = 0; i < 16; i++) { const p = (k: number): V => [0.105 * Math.cos((k / 16) * 6.2832), 1.36 + 0.105 * Math.sin((k / 16) * 6.2832), e * (half + 0.135)]; b.tri([0, 1.36, e * (half + 0.15)], p(i), p(i + 1), e > 0 ? "#E9E2C8" : "#8C8A7C"); }
  }
  // Roof with a raised middle, floor, and the frames below.
  b.box([0, 3.1, 0], [1.5, 0.1, half * 2 - 1.05], roof, flat, 1.1).box([0, 3.22, 0], [0.95, 0.16, 8.6], roof).box([0, 3.32, 0], [1.1, 0.05, 8.8], roof, flat, 1.12);
  b.box([0, 2.98, 0], [2.2, 0.03, half * 2 - 1.05], "#CFC6AA").box([0, 0.8, 0], [2.3, 0.08, half * 2 - 1.05], inside).box([0, 0.62, 0], [1.9, 0.22, half * 2 - 2.6], "#2E2D2A").box([0.6, 0.45, 0], [0.7, 0.32, 1.6], "#3C3A35").box([-0.7, 0.45, 0.4], [0.5, 0.3, 1.1], "#3C3A35");
  for (const z of [-3.35, 3.35]) for (const s of [-1, 1]) {
    b.box([s * 0.9, 0.42, z], [0.08, 0.16, 2.1], "#45423B").box([s * 0.93, 0.56, z], [0.1, 0.1, 0.8], "#3A3731");
    for (const q of [-0.7, 0.7]) b.box([s * 0.93, 0.36, z + q], [0.12, 0.24, 0.22], "#56524A");
    for (let i = 0; i < 4; i++) b.tube([[s * 0.95, 0.3 + i * 0.05, z], [s * 0.95, 0.33 + i * 0.05, z]], 0.06, "#4E4A42", 8);
  }
  // Bow collector: a leaning frame with a sliding bar under the wire.
  b.box([0, 3.42, 0.3], [0.9, 0.08, 0.7], "#3B3A36");
  for (const s of [-1, 1]) b.tube([[s * 0.42, 3.45, 0.3], [s * 0.34, 4.6, -0.55], [s * 0.5, 5.72, -1.25]], 0.022, "#2C2B28", 6);
  b.tube([[-0.34, 4.6, -0.55], [0.34, 4.6, -0.55]], 0.016, "#2C2B28", 5).tube([[-0.62, 5.68, -1.24], [-0.4, 5.78, -1.26], [0.4, 5.78, -1.26], [0.62, 5.68, -1.24]], 0.02, "#6E6A5E", 6);
};

export const WHEELS = [-4.05, -2.65, 2.65, 4.05] as const;
/** One pair of wheels, around x. With spokes, so that one sees it roll. */
export const wheels = (b: Builder) => {
  b.place([0, 0, 0]).tube([[-0.6, 0, 0], [0.6, 0, 0]], 0.05, "#3A3833", 8);
  for (const s of [-1, 1]) {
    const ring = (r0: number, r1: number, x: number, color: string) => { for (let i = 0; i < 28; i++) { const p = (r: number, k: number): V => [s * x, r * Math.cos((k / 28) * 6.2832), r * Math.sin((k / 28) * 6.2832)]; b.quad(p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1), color); } };
    ring(0.25, 0.33, 0.74, "#A9A294"); ring(0, 0.09, 0.745, "#6A655A"); b.tube([[s * 0.62, 0, 0], [s * 0.74, 0, 0]], 0.33, "#5A554B", 28);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.2832; b.beam([s * 0.735, 0.06 * Math.cos(t), 0.06 * Math.sin(t)], [s * 0.735, 0.27 * Math.cos(t), 0.27 * Math.sin(t)], 0.055, 0.02, "#7C766A"); }
  }
};

/** Cloth hanging from its upper edge, moved by a light wind. `out` is the way it blows. */
export const cloth = (b: Builder, o: V, wide: V, drop: number, out: V, blow: (across: number, down: number) => number, color: string, cells = 7) => {
  b.place([0, 0, 0]);
  const at = (i: number, j: number): V => { const [u, v] = [i / cells, j / cells]; const w = blow(u, v) * v; return add(add(add(o, mul(wide, u)), [0, -drop * v + Math.abs(w) * 0.25 * v, 0]), mul(out, w)); };
  const n = (i: number, j: number) => unit(cross(sub(at(i, j + 0.5), at(i, j - 0.5)), sub(at(i + 0.5, j), at(i - 0.5, j))));
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [a, c, d, e] = [n(i, j), n(i + 1, j), n(i + 1, j + 1), n(i, j + 1)];
    b.tri(p, r, q, color, [a, d, c]); b.tri(p, s, r, color, [a, e, d]);
  }
};

/** A two-wheeled handcart, parked with its shafts on the ground, loaded with crates and baskets. */
export const handcart = (b: Builder, at: V, yaw: number) => {
  b.place(at, yaw);
  const wood = "#8A6F52";
  for (const s of [-1, 1]) {
    b.beam([s * 0.42, 0.66, -1.0], [s * 0.42, 0.62, 0.9], 0.06, 0.08, wood).beam([s * 0.42, 0.62, 0.9], [s * 0.36, 0.06, 2.1], 0.05, 0.07, wood);
    const p = (r: number, k: number): V => [s * 0.56, 0.5 + r * Math.cos((k / 24) * 6.2832), r * Math.sin((k / 24) * 6.2832)];
    for (let i = 0; i < 24; i++) b.beam(p(0.46, i), p(0.46, i + 1), 0.055, 0.07, "#6B5842");
    for (let i = 0; i < 24; i += 2) b.beam(p(0.06, i), p(0.45, i), 0.028, 0.035, wood);
    b.tube([[s * 0.5, 0.5, 0], [s * 0.64, 0.5, 0]], 0.075, "#5C4A37", 10);
  }
  for (let i = 0; i < 9; i++) b.box([0, 0.71, -0.92 + i * 0.22], [0.92, 0.03, 0.2], wood, frameOf(0), 0.85 + 0.05 * (i % 4));
  b.box([-0.15, 0.93, -0.55], [0.5, 0.4, 0.6], "#A88C62").box([0.2, 0.88, 0.1], [0.42, 0.3, 0.5], "#9A7E57").tube([[-0.18, 0.73, 0.2], [-0.2, 1.08, 0.2]], 0.2, "#B79C68", 12).tube([[0.2, 0.73, 0.62], [0.2, 0.98, 0.62]], 0.17, "#A98F5E", 12);
};

/** A round tree: many leaves around a few big boughs. */
export const tree = (b: Builder, at: V, tall: number, random: () => number) => {
  b.place([0, 0, 0]).tube([at, add(at, [0.1, tall * 0.3, 0]), add(at, [0, tall * 0.6, 0.1])], 0.16, "#5E4C3B", 8);
  for (let c = 0; c < 9; c++) {
    const middle = add(at, [(random() - 0.5) * tall * 0.6, tall * (0.5 + random() * 0.42), (random() - 0.5) * tall * 0.6]), size = tall * (0.13 + random() * 0.1);
    for (let i = 0; i < 330; i++) {
      const [t, h] = [random() * 6.283, random() * 2 - 1], q = Math.sqrt(1 - h * h), n: V = [q * Math.cos(t), h, q * Math.sin(t)];
      const o = add(middle, mul(n, size * (0.75 + 0.3 * random()))), l = 0.07 + random() * 0.07, r = unit([random() - 0.5, random() - 0.5, random() - 0.5]), u = unit(cross(r, n));
      b.tri(add(o, mul(r, l)), sub(o, mul(r, l)), add(o, mul(u, l * 1.4)), i % 3 ? "#5F7440" : "#74854A", [n, n, n], 0.55 + 0.55 * random() + 0.2 * h);
    }
  }
};
