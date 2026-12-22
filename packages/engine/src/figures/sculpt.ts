import { BufferGeometry, Float32BufferAttribute } from "three";
import type { Vec3 } from "../three/view";

/**
 * Sculpting with distance fields. A figure is described as soft lumps that melt into each other, in the pose of this
 * frame, and turned into a surface. There is no skeleton to tear or fold wrongly: every frame is sculpted anew.
 */
export type V = Vec3;

export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => mul(a, 1 / (len(a) || 1));
export const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Three axes: right, up, front. */
export interface Frame { r: V; u: V; f: V }
export const frameOf = (yaw: number, pitch = 0, roll = 0): Frame => {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  // Pitch above 0 bends forward, yaw above 0 turns to the figure's left, roll above 0 leans to its left.
  const f: V = [sy * cp, -sp, cy * cp];
  const flatR: V = [cy, 0, -sy];
  const flatU = cross(f, flatR);
  return { f, r: add(mul(flatR, cr), mul(flatU, sr)), u: add(mul(flatU, cr), mul(flatR, -sr)) };
};
export const within = (o: V, a: Frame, p: V): V => add(o, add(add(mul(a.r, p[0]), mul(a.u, p[1])), mul(a.f, p[2])));

interface Lump { d: (x: number, y: number, z: number) => number; k: number; cut: boolean }

export class Clay {
  readonly lumps: Lump[] = [];
  private low = [1e9, 1e9, 1e9];
  private high = [-1e9, -1e9, -1e9];
  /** Added to the distance: folds, wraps, wear. In metres. */
  relief: ((x: number, y: number, z: number) => number) | null = null;

  private grow(p: V, r: number) {
    for (const i of [0, 1, 2] as const) {
      this.low[i] = Math.min(this.low[i] ?? 0, p[i] - r);
      this.high[i] = Math.max(this.high[i] ?? 0, p[i] + r);
    }
  }
  /** A limb: thick `ra` at a, `rb` at b. */
  limb(a: V, b: V, ra: number, rb: number, k = 0.02, cut = false) {
    const [ax, ay, az] = a;
    const [bx, by, bz] = sub(b, a);
    const bb = bx * bx + by * by + bz * bz || 1e-9;
    if (!cut) { this.grow(a, ra); this.grow(b, rb); }
    this.lumps.push({ k, cut, d: (x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az;
      const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / bb));
      const ex = px - bx * t, ey = py - by * t, ez = pz - bz * t;
      return Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * t);
    } });
    return this;
  }
  /** An egg with its own axes. */
  egg(o: V, size: V, a: Frame = frameOf(0), k = 0.02, cut = false) {
    const [sx, sy, sz] = size;
    if (!cut) this.grow(o, Math.max(sx, sy, sz));
    const [[rx, ry, rz], [ux, uy, uz], [fx, fy, fz], [mx, my, mz]] = [a.r, a.u, a.f, o];
    this.lumps.push({ k, cut, d: (x, y, z) => {
      const gx = x - mx, gy = y - my, gz = z - mz;
      const px = (gx * rx + gy * ry + gz * rz) / sx, py = (gx * ux + gy * uy + gz * uz) / sy, pz = (gx * fx + gy * fy + gz * fz) / sz;
      const k0 = Math.sqrt(px * px + py * py + pz * pz);
      const lx = px / sx, ly = py / sy, lz = pz / sz;
      const k1 = Math.sqrt(lx * lx + ly * ly + lz * lz);
      return k1 < 1e-9 ? -Math.min(sx, sy, sz) : (k0 * (k0 - 1)) / k1;
    } });
    return this;
  }
  /** A box with round edges. `half` is half its size. */
  block(o: V, half: V, round: number, a: Frame = frameOf(0), k = 0.01, cut = false) {
    if (!cut) this.grow(o, len(half));
    const [[rx, ry, rz], [ux, uy, uz], [fx, fy, fz], [mx, my, mz]] = [a.r, a.u, a.f, o];
    const [hx, hy, hz] = [half[0] - round, half[1] - round, half[2] - round];
    this.lumps.push({ k, cut, d: (x, y, z) => {
      const gx = x - mx, gy = y - my, gz = z - mz;
      const qx = Math.abs(gx * rx + gy * ry + gz * rz) - hx, qy = Math.abs(gx * ux + gy * uy + gz * uz) - hy, qz = Math.abs(gx * fx + gy * fy + gz * fz) - hz;
      const ex = Math.max(qx, 0), ey = Math.max(qy, 0), ez = Math.max(qz, 0);
      return Math.sqrt(ex * ex + ey * ey + ez * ez) + Math.min(Math.max(qx, qy, qz), 0) - round;
    } });
    return this;
  }
  /** A ring lying across `a.u`, stretched to `rx` by `rz`. */
  ring(o: V, rx: number, rz: number, thick: number, a: Frame = frameOf(0), k = 0.01, flat = 1) {
    this.grow(o, Math.max(rx, rz) + thick * Math.max(1, flat));
    this.lumps.push({ k, cut: false, d: (x, y, z) => {
      const p: V = [x - o[0], y - o[1], z - o[2]];
      const [px, py, pz] = [dot(p, a.r), dot(p, a.u) / flat, dot(p, a.f)];
      const q = Math.hypot(px / rx, pz / rz) || 1e-6;
      return Math.hypot(((q - 1) / q) * Math.hypot(px, pz), py) - thick;
    } });
    return this;
  }
  at(x: number, y: number, z: number, lumps: readonly Lump[] = this.lumps) {
    let d = 1e3;
    for (const { d: of, k, cut } of lumps) {
      const e = of(x, y, z);
      if (cut) {
        const h = Math.max(k - Math.abs(d + e), 0) / k;
        d = Math.max(d, -e) + h * h * k * 0.25;
      } else {
        const h = Math.max(k - Math.abs(d - e), 0) / k;
        d = Math.min(d, e) - h * h * k * 0.25;
      }
    }
    return d;
  }

  /** Only the lumps that can matter within `radius` of a point. This makes sculpting about ten times faster. */
  private near(x: number, y: number, z: number, radius: number, lumps: readonly Lump[]): readonly Lump[] {
    const away = lumps.map((lump) => lump.d(x, y, z));
    let least = 1e3;
    lumps.forEach((lump, i) => { if (!lump.cut) least = Math.min(least, away[i] ?? 1e3); });
    return lumps.filter((lump, i) => (away[i] ?? 0) < (lump.cut ? 0 : Math.max(least, -radius)) + 2.6 * radius + lump.k + 0.03);
  }

  /** The surface, with cells of `cell` metres (surface nets). */
  mesh(cell: number): BufferGeometry {
    const pad = cell * 3 + 0.012;
    const o = this.low.map((v) => v - pad);
    const [ox = 0, oy = 0, oz = 0] = o;
    const n = this.high.map((v, i) => Math.ceil((v + pad - (o[i] ?? 0)) / cell / 4) * 4 + 1);
    const [nx = 1, ny = 1, nz = 1] = n;
    const field = new Float32Array(nx * ny * nz).fill(1);
    const full = (x: number, y: number, z: number, lumps: readonly Lump[]) => this.at(x, y, z, lumps) + (this.relief?.(x, y, z) ?? 0);
    const reach = cell * 4 * 0.87 * 1.35 + (this.relief ? 0.012 : 0);
    const [bx, by] = [Math.ceil(nx / 4), Math.ceil(ny / 4)];
    const local: (readonly Lump[] | undefined)[] = [];
    const [BIG, half] = [16, cell * 8];
    for (let K = 0; K < nz; K += BIG) for (let J = 0; J < ny; J += BIG) for (let I = 0; I < nx; I += BIG) {
      const [X, Y, Z] = [ox + I * cell + half, oy + J * cell + half, oz + K * cell + half];
      const some = this.near(X, Y, Z, half * 1.74, this.lumps);
      const empty = this.at(X, Y, Z, some) > half * 1.74 * 1.5 + 0.02;
      for (let k = K; k < Math.min(K + BIG, nz); k += 4) for (let j = J; j < Math.min(J + BIG, ny); j += 4) for (let i = I; i < Math.min(I + BIG, nx); i += 4) {
        if (empty) continue; // the field is already outside
        const [x, y, z] = [ox + (i + 1.5) * cell, oy + (j + 1.5) * cell, oz + (k + 1.5) * cell];
        const middle = this.at(x, y, z, some);
        const near = Math.abs(middle) < reach;
        const few = near ? this.near(x, y, z, cell * 3.5, some) : some;
        if (near) local[i / 4 + bx * (j / 4 + by * (k / 4))] = few;
        for (let c = k; c < Math.min(k + 4, nz); c++) for (let b = j; b < Math.min(j + 4, ny); b++) for (let a = i; a < Math.min(i + 4, nx); a++) {
          field[a + nx * (b + ny * c)] = near ? full(ox + a * cell, oy + b * cell, oz + c * cell, few) : middle;
        }
      }
    }
    const index = new Int32Array(nx * ny * nz).fill(-1);
    const positions: number[] = [], normals: number[] = [], faces: number[] = [];
    const v = new Float64Array(8);
    const corner = (a: number, b: number, c: number) => field[a + nx * (b + ny * c)] ?? 1;
    for (let c = 0; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
      let mask = 0, count = 0, sx = 0, sy = 0, sz = 0;
      for (let q = 0; q < 8; q++) { const w = corner(a + (q & 1), b + ((q >> 1) & 1), c + (q >> 2)); v[q] = w; if (w < 0) mask |= 1 << q; }
      if (mask === 0 || mask === 255) continue;
      for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) {
        const other = q | bit;
        if (other === q || ((mask >> q) & 1) === ((mask >> other) & 1)) continue;
        const [e, g] = [v[q] ?? 0, v[other] ?? 0];
        const t = e / (e - g);
        sx += (q & 1) + (bit === 1 ? t : 0); sy += ((q >> 1) & 1) + (bit === 2 ? t : 0); sz += (q >> 2) + (bit === 4 ? t : 0); count++;
      }
      const [x, y, z] = [ox + (a + sx / count) * cell, oy + (b + sy / count) * cell, oz + (c + sz / count) * cell];
      index[a + nx * (b + ny * c)] = positions.length / 3;
      positions.push(x, y, z);
      const e = cell * 0.6;
      const few = local[(a >> 2) + bx * ((b >> 2) + by * (c >> 2))] ?? this.lumps;
      const g = unit([full(x + e, y, z, few) - full(x - e, y, z, few), full(x, y + e, z, few) - full(x, y - e, z, few), full(x, y, z + e, few) - full(x, y, z - e, few)]);
      normals.push(...g);
    }
    const at = (a: number, b: number, c: number) => index[a + nx * (b + ny * c)] ?? -1;
    for (let c = 1; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
      const inside = corner(a, b, c) < 0;
      const quad = (p: number, q: number, r: number, s: number, flip: boolean) => {
        if (p < 0 || q < 0 || r < 0 || s < 0) return;
        if (flip) faces.push(p, r, q, p, s, r); else faces.push(p, q, r, p, r, s);
      };
      if (inside !== corner(a + 1, b, c) < 0) quad(at(a, b - 1, c - 1), at(a, b, c - 1), at(a, b, c), at(a, b - 1, c), !inside);
      if (inside !== corner(a, b + 1, c) < 0) quad(at(a - 1, b, c - 1), at(a - 1, b, c), at(a, b, c), at(a, b, c - 1), !inside);
      if (inside !== corner(a, b, c + 1) < 0) quad(at(a - 1, b - 1, c), at(a, b - 1, c), at(a, b, c), at(a - 1, b, c), !inside);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    // The place on the body as it was sculpted. Colour and grain hold on to it, so they move with the figure.
    geometry.setAttribute("rest", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geometry.setIndex(faces);
    return geometry;
  }
}

const hash = (x: number, y: number, z: number) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
/** Smooth noise, 0 to 1. */
export const noise = (x: number, y: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  const e = hash(i, j, k + 1), f = hash(i + 1, j, k + 1), g = hash(i, j + 1, k + 1), h = hash(i + 1, j + 1, k + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u;
  const m = p + (q - p) * v, n = r + (s - r) * v;
  return m + (n - m) * w;
};
/** Folds in cloth: ridges, not bumps. */
export const folds = (x: number, y: number, z: number, scale: number) => {
  const warp = noise(x * scale * 0.6 + 9, y * scale * 0.6, z * scale * 0.6) * 2.4;
  const n = noise(x * scale + warp, y * scale * 0.55 - warp, z * scale + 3);
  return 1 - Math.abs(2 * n - 1) * 2;
};

/**
 * Small tools for points and directions in 3D: `add`, `sub`, `mul`, `dot`, `cross`, `len`, `unit`, `mix`. `frameOf(yaw, pitch, roll)` is a turned set
 * of axes and `within(origin, frame, point)` places a point in it. `noise` is smooth, from 0 to 1, and always the same for the same place.
 * @capability 3d
 * @preview figures
 * @example const middle = vectors.mix(a, b, 0.5);
 */
export const vectors = { add, sub, mul, dot, cross, len, unit, mix, frameOf, within, noise };
