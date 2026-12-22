import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { add, cross, frameOf, mix, mul, noise, sub, unit, within, type Frame, type V } from "../figures/sculpt";

/**
 * Collects painted boxes, beams, tubes and roof tiles into one mesh, so that a whole street costs one drawing step. Build it inside `useMemo` and draw it with
 * `surface("street", { painted: true })`. `place` moves where the next pieces go.
 * @capability 3d
 * @preview figures
 * @example const table = useMemo(() => new Builder().box([0, 0.7, 0], [1.6, 0.05, 0.8], "#6F5038").build(), []);
 */
export class Builder {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private o: V = [0, 0, 0];
  private a: Frame = frameOf(0);
  private readonly known = new Map<string, readonly [number, number, number]>();
  /** Everything that follows is placed from here. */
  place(o: V, yaw = 0, pitch = 0, roll = 0) { this.o = o; this.a = frameOf(yaw, pitch, roll); return this; }
  private paint(color: string) {
    let c = this.known.get(color);
    if (!c) { const { r, g, b } = new Color(color); c = [r, g, b]; this.known.set(color, c); }
    return c;
  }
  tri(a: V, b: V, d: V, color: string, normals?: readonly [V, V, V], shade = 1) {
    const [r, g, bl] = this.paint(color);
    const flat = unit(cross(sub(b, a), sub(d, a)));
    [a, b, d].forEach((v, i) => {
      const m = normals?.[i] ?? flat;
      this.p.push(...within(this.o, this.a, v)); this.n.push(...within([0, 0, 0], this.a, m)); this.c.push(r * shade, g * shade, bl * shade);
    });
  }
  quad(a: V, b: V, d: V, e: V, color: string, shade = 1) { this.tri(a, b, d, color, undefined, shade); this.tri(a, d, e, color, undefined, shade); return this; }
  /** A box from its middle and full size. */
  box(o: V, size: V, color: string, turn: Frame = frameOf(0), shade = 1) {
    const h = mul(size, 0.5);
    const v = (x: number, y: number, z: number) => within(o, turn, [x * h[0], y * h[1], z * h[2]]);
    this.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), color, shade).quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), color, shade);
    this.quad(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), color, shade).quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), color, shade);
    this.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), color, shade).quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), color, shade);
    return this;
  }
  /** A beam from one point to another. */
  beam(a: V, b: V, wide: number, high: number, color: string, shade = 1) {
    const f = unit(sub(b, a));
    const r = unit(cross(Math.abs(f[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0], f));
    const d = sub(b, a);
    return this.box(mix(a, b, 0.5), [wide, high, Math.hypot(d[0], d[1], d[2])], color, { f, r, u: cross(f, r) }, shade);
  }
  tube(points: readonly V[], radius: number, color: string, sides = 6) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      if (!a || !b) continue;
      const f = unit(sub(b, a));
      const r = unit(cross(Math.abs(f[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0], f)), u = cross(f, r);
      const round = (t: number): V => add(mul(r, Math.cos(t)), mul(u, Math.sin(t)));
      for (let s = 0; s < sides; s++) {
        const [m, n] = [round((s / sides) * 6.2832), round(((s + 1) / sides) * 6.2832)];
        const [p, q, w, x] = [add(a, mul(m, radius)), add(a, mul(n, radius)), add(b, mul(n, radius)), add(b, mul(m, radius))];
        this.tri(p, q, w, color, [m, n, n]); this.tri(p, w, x, color, [m, n, m]);
      }
    }
    return this;
  }
  /** A slope of round roof tiles. `along` runs with the ridge, `down` from the ridge to the eaves. */
  tiles(o: V, along: V, down: V, color: string, seed: number, fine = true, lost = 0) {
    const up = unit(cross(down, along));
    const [w, h] = [Math.hypot(...along), Math.hypot(...down)];
    const [columns, rows] = [Math.max(2, Math.round(w / 0.29)), Math.max(2, Math.round(h / 0.27))];
    const [sx, sy] = fine ? [6, 3] : [2, 1];
    const [nx, ny] = [columns * sx, rows * sy];
    const height = (i: number, j: number) => {
      const c = (i / sx) % 1, r = (j / sy) % 1;
      const wave = Math.pow(Math.abs(Math.cos(Math.PI * c)), 3) * 0.052;
      return wave + 0.026 * r + 0.008 * noise(Math.floor(i / sx) + seed, Math.floor(j / sy), 3);
    };
    const at = (i: number, j: number) => add(add(o, add(mul(along, i / nx), mul(down, j / ny))), mul(up, height(i, j) + (j === 0 ? 0 : 0)));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const shade = 0.72 + 0.5 * noise(Math.floor(i / sx) * 0.9 + seed * 7, Math.floor(j / sy) * 0.9, seed);
      if (lost > 0 && 0.75 * noise(Math.floor(i / sx) * 0.33 + seed * 3, Math.floor(j / sy) * 0.4, seed) + 0.25 * noise(Math.floor(i / sx) * 1.9, Math.floor(j / sy) * 1.7, seed) < lost) continue;
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 0.999), at(i, j + 0.999)];
      this.quad(a, d, c, b, color, shade);
      if ((j + 1) % sy === 0) this.quad(d, add(d, mul(up, -0.05)), add(c, mul(up, -0.05)), c, color, shade * 0.6);
    }
    return this;
  }
  build() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new Float32BufferAttribute(this.c, 3));
    return g;
  }
}

