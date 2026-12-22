import { BufferGeometry, type BufferAttribute } from "three";
import { jointsOf, sculpt, type Body, type FigureDress, type FigurePart, type FigurePose } from "./design";
import { add, cross, dot, frameOf, len, mix, mul, sub, unit, within, type Frame, type V } from "./sculpt";

/**
 * Figures that move. The body is sculpted once, in a pose close to what it will do, and its surface then follows the
 * joints. Sculpting anew for every frame gives a slightly different surface each time: cloth boils and edges crawl.
 */
interface Bone { name: string; a: V; b: V; r: number; o: V; f: Frame }
const NEXT: Record<string, readonly string[]> = {
  pelvis: ["chest", "thigh1", "thigh-1"], chest: ["pelvis", "upper1", "upper-1", "head"], head: ["chest"], bag: ["pelvis", "chest"],
};
for (const s of [1, -1]) {
  Object.assign(NEXT, { [`thigh${s}`]: ["pelvis", `shin${s}`], [`shin${s}`]: [`thigh${s}`, `foot${s}`], [`foot${s}`]: [`shin${s}`, `toe${s}`], [`toe${s}`]: [`foot${s}`], [`upper${s}`]: ["chest", `fore${s}`], [`fore${s}`]: [`upper${s}`, `palm${s}`], [`palm${s}`]: [`fore${s}`, ...[0, 1, 2, 3, 4].map((i) => `f${s}${i}0`)] });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) NEXT[`f${s}${i}${j}`] = [j === 0 ? `palm${s}` : `f${s}${i}${j - 1}`, ...(j < 2 ? [`f${s}${i}${j + 1}`] : [])];
}
const SEEN: Record<FigurePart, RegExp> = {
  skin: /^(chest|head|upper|fore|palm|f-?\d)/, shirt: /^(pelvis|chest|upper|fore)/, trousers: /^(pelvis|thigh|shin)/, shoes: /^(foot|toe)/, belt: /^pelvis/, bag: /^(bag|chest|pelvis)/,
  bandage: /^(upper|fore|palm)/, hair: /^head/, dark: /^head/, cap: /^head/, white: /^head/,
};

const along = (a: V, b: V, pole: V): Frame => { const u = unit(sub(b, a)); const r = unit(cross(u, pole)); return { u, r, f: cross(r, u) }; };
export const bagOf = (hips: V, pelvis: Frame, swing: readonly [number, number] = [0, 0]): { o: V; f: Frame } => {
  // It hangs from the strap at the belt, so it turns about that point, and stays level more than the hips do.
  const o = within(hips, pelvis, [-0.12, 0.13, -0.1]);
  const yaw = Math.atan2(pelvis.f[0], pelvis.f[2]);
  return { o, f: frameOf(yaw, swing[0], swing[1]) };
};
const bonesOf = (pose: FigurePose, dress: FigureDress): Bone[] => {
  const j = jointsOf(pose, dress);
  const p = (q: V) => within(j.hips, j.pelvis, q);
  const bag = bagOf(j.hips, j.pelvis, pose.bagSwing);
  const all: Bone[] = [
    { name: "pelvis", a: p([-0.05, 0.02, 0]), b: p([0.05, 0.02, 0]), r: 0.115, o: j.hips, f: j.pelvis },
    { name: "chest", a: within(j.waist, j.chest, [0, 0.08, 0]), b: within(j.waist, j.chest, [0, 0.33, 0]), r: 0.13, o: j.waist, f: j.chest },
    { name: "head", a: mix(j.neck, j.throat, 0.9), b: j.head, r: 0.07, o: j.throat, f: j.headFrame },
    { name: "bag", a: within(bag.o, bag.f, [0, -0.19, -0.03]), b: within(bag.o, bag.f, [0, -0.19, -0.02]), r: 0.13, o: bag.o, f: bag.f },
  ];
  for (const { s, top, knee, ankle, side, foot, toe } of j.legs) {
    const ball = within(ankle, foot, [0, -0.055, 0.095]);
    const bent = Math.asin(Math.max(-1, Math.min(1, -foot.f[1]))) - toe;
    const toes = frameOf(Math.atan2(foot.f[0], foot.f[2]), bent);
    all.push(
      { name: `thigh${s}`, a: top, b: knee, r: 0.08, o: top, f: along(top, knee, side) }, { name: `shin${s}`, a: knee, b: ankle, r: 0.065, o: knee, f: along(knee, ankle, side) },
      { name: `foot${s}`, a: within(ankle, foot, [0, -0.04, -0.03]), b: ball, r: 0.04, o: ankle, f: foot }, { name: `toe${s}`, a: ball, b: within(ball, toes, [0, 0, 0.07]), r: 0.04, o: ball, f: toes },
    );
  }
  for (const { s, shoulder, elbow, wrist, side, palmAt } of j.arms) {
    all.push(
      { name: `upper${s}`, a: shoulder, b: elbow, r: 0.055, o: shoulder, f: along(shoulder, elbow, side) }, { name: `fore${s}`, a: elbow, b: wrist, r: 0.04, o: elbow, f: along(elbow, wrist, side) },
      { name: `palm${s}`, a: mix(wrist, palmAt.o, 0.35), b: add(palmAt.o, mul(palmAt.frame.u, 0.03)), r: 0.03, o: wrist, f: palmAt.frame },
    );
    [...palmAt.fingers, [palmAt.thumb[0], palmAt.thumb[0], palmAt.thumb[1], palmAt.thumb[2]] as V[]].forEach((chain, i) => {
      for (let q = i === 4 ? 1 : 0; q < 3; q++) {
        const [a, b] = [chain[q], chain[q + 1]];
        if (!a || !b) continue;
        const u = unit(sub(b, a)), r0 = palmAt.frame.r;
        const r = i === 4 ? unit(sub(palmAt.frame.f, mul(u, dot(palmAt.frame.f, u)))) : r0;
        all.push({ name: `f${s}${i}${i === 4 ? q - 1 : q}`, a, b, r: 0.0095, o: a, f: { u, r, f: cross(r, u) } });
      }
    });
  }
  return all;
};
const toLine = (p: V, a: V, b: V) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1e-9))); return len(sub(p, add(a, mul(ab, t)))); };

interface Bound { rest: BufferGeometry; which: Uint8Array; share: Float32Array }
const HOLD = 4;
const bind = (part: FigurePart, rest: BufferGeometry, bones: readonly Bone[]): Bound => {
  const at = rest.getAttribute("position");
  const some = bones.flatMap((bone, i) => (SEEN[part].test(bone.name) ? [{ bone, i, next: NEXT[bone.name] ?? [] }] : []));
  const which = new Uint8Array(at.count * HOLD), share = new Float32Array(at.count * HOLD);
  const belly = bones[0];
  for (let k = 0; k < at.count; k++) {
    const p: V = [at.getX(k), at.getY(k), at.getZ(k)];
    const away = some.map(({ bone }) => toLine(p, bone.a, bone.b) - bone.r);
    let best = 0;
    away.forEach((d, i) => { if (d < (away[best] ?? 1e3)) best = i; });
    const near = some[best], least = away[best] ?? 0;
    if (!near) continue;
    const small = /^(f-?\d|palm)/.test(near.bone.name);
    const spread = part === "bag" ? 0.03 : small ? 0.0055 : part === "shoes" ? 0.016 : /^(pelvis|chest)/.test(near.bone.name) ? 0.034 : 0.024;
    let list = some.map(({ bone, i }, q) => ({ i, w: bone === near.bone || near.next.includes(bone.name) ? Math.exp(-((away[q] ?? 0) - least) / spread) : 0 })).sort((a, b) => b.w - a.w).slice(0, HOLD);
    if (part === "bag" && belly) {
      // The strap lies on the shirt. Only near the bag does it follow the bag.
      const local = sub(p, belly.o), x = dot(local, belly.f.r), y = dot(local, belly.f.u);
      const low = Math.max(0, Math.min(1, (0.13 - y) / 0.08)) * (x < 0.03 ? 1 : 0);
      const up = Math.max(0, Math.min(1, (y - 0.08) / 0.2));
      const [bag, chest, pelvis] = ["bag", "chest", "pelvis"].map((name) => some.find(({ bone }) => bone.name === name)?.i ?? 0) as [number, number, number];
      list = [{ i: bag, w: low }, { i: chest, w: (1 - low) * up }, { i: pelvis, w: (1 - low) * (1 - up) }];
    }
    const sum = list.reduce((n, { w }) => n + w, 0) || 1;
    list.forEach(({ i, w }, q) => { which[k * HOLD + q] = i; share[k * HOLD + q] = w / sum; });
  }
  return { rest, which, share };
};

export interface Rig { rest: readonly Bone[]; parts: Partial<Record<FigurePart, Bound>>; dress: FigureDress }
const rigs = new Map<string, Rig>();
/** The figure in its resting pose with every point tied to its joints. Made once. */
export const rigOf = (rest: FigurePose, dress: FigureDress, cell: number): Rig => {
  const key = JSON.stringify([rest, dress, cell]);
  const known = rigs.get(key);
  if (known) return known;
  const bones = bonesOf(rest, dress);
  const parts: Rig["parts"] = {};
  for (const [part, geometry] of Object.entries(sculpt(rest, dress, cell).body) as [FigurePart, BufferGeometry][]) parts[part] = bind(part, geometry, bones);
  const rig = { rest: bones, parts, dress };
  rigs.set(key, rig);
  return rig;
};
/** Empty copies of the parts, to be filled by `move`. */
export const bodyOf = (rig: Rig): Body => {
  const body: Body = {};
  for (const [part, { rest }] of Object.entries(rig.parts) as [FigurePart, Bound][]) {
    const g = new BufferGeometry();
    g.setAttribute("position", rest.getAttribute("position").clone()); g.setAttribute("normal", rest.getAttribute("normal").clone()); g.setAttribute("rest", rest.getAttribute("position")); g.setIndex(rest.getIndex());
    body[part] = g;
  }
  return body;
};
/** Moves every point with its joints. Depends on the pose only, never on the frame before. */
export const move = (rig: Rig, pose: FigurePose, body: Body) => {
  const now = bonesOf(pose, rig.dress);
  // For each bone: turn and shift from the resting pose to this one, 12 numbers.
  const m = new Float64Array(now.length * 12);
  now.forEach((bone, i) => {
    const old = rig.rest[i];
    if (!old) return;
    const [A, B] = [old.f, bone.f];
    for (const row of [0, 1, 2] as const) {
      let shift = bone.o[row];
      for (const col of [0, 1, 2] as const) { const v = B.r[row] * A.r[col] + B.u[row] * A.u[col] + B.f[row] * A.f[col]; m[i * 12 + row * 4 + col] = v; shift -= v * old.o[col]; }
      m[i * 12 + row * 4 + 3] = shift;
    }
  });
  const t = new Float64Array(12);
  for (const [part, { rest, which, share }] of Object.entries(rig.parts) as [FigurePart, Bound][]) {
    const g = body[part];
    if (!g) continue;
    const [p0, n0] = [rest.getAttribute("position").array, rest.getAttribute("normal").array];
    const [position, normal] = [g.getAttribute("position") as BufferAttribute, g.getAttribute("normal") as BufferAttribute];
    const [p1, n1] = [position.array, normal.array];
    for (let k = 0; k < position.count; k++) {
      t.fill(0);
      for (let q = 0; q < HOLD; q++) { const w = share[k * HOLD + q] ?? 0; if (w > 0) { const at = (which[k * HOLD + q] ?? 0) * 12; for (let c = 0; c < 12; c++) t[c] = (t[c] ?? 0) + (m[at + c] ?? 0) * w; } }
      const [x, y, z, a, b, c] = [p0[k * 3] ?? 0, p0[k * 3 + 1] ?? 0, p0[k * 3 + 2] ?? 0, n0[k * 3] ?? 0, n0[k * 3 + 1] ?? 0, n0[k * 3 + 2] ?? 0];
      for (let row = 0; row < 3; row++) {
        const [e, f, h, s] = [t[row * 4] ?? 0, t[row * 4 + 1] ?? 0, t[row * 4 + 2] ?? 0, t[row * 4 + 3] ?? 0];
        p1[k * 3 + row] = e * x + f * y + h * z + s; n1[k * 3 + row] = e * a + f * b + h * c;
      }
    }
    position.needsUpdate = true; normal.needsUpdate = true;
  }
  const { head, headFrame } = jointsOf(pose, rig.dress);
  return { at: head, frame: headFrame };
};
