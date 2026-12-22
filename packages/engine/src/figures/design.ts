import { Float32BufferAttribute, type BufferGeometry } from "three";
import { add, Clay, cross, dot, folds, frameOf, len, mix, mul, sub, unit, within, type Frame, type V } from "./sculpt";

/** Everything is in the figure's own space: feet near 0, front is +z, its left hand is at +x. Metres and radians. */
export interface FigurePose {
  /** Height of the hips. Standing is about 0.86. */
  hips?: V;
  /** Turn, bend and lean of the hips and of the chest. */
  pelvis?: V;
  chest?: V;
  /** Turn, nod and tilt of the head. */
  head?: V;
  /** Eyelids: 0 wide open, 1 shut. */
  shut?: number;
  /** Where the wrists are, and which way elbows go. */
  leftHand?: V;
  rightHand?: V;
  leftElbow?: V;
  rightElbow?: V;
  /** Which way the fingers point, and where the palm looks. */
  leftFingers?: readonly [V, V];
  rightFingers?: readonly [V, V];
  /** 0 is a flat hand, 1 a fist. */
  leftCurl?: number;
  rightCurl?: number;
  /** Ankles, and how far each foot is tipped onto the toes. */
  leftFoot?: V;
  rightFoot?: V;
  leftTip?: number;
  rightTip?: number;
  /** How far the toes bend up against the foot, and which way the foot points (above 0 to the left). */
  leftToe?: number;
  rightToe?: number;
  leftYaw?: number;
  rightYaw?: number;
  /** An arm by its angles instead of the place of the hand: forward, away from the body, bend of the elbow, and turn of the lower arm to the inside. */
  leftArm?: V;
  rightArm?: V;
  /** The cloth bag hanging from its strap: forward and away from the hip. */
  bagSwing?: readonly [number, number];
}
export interface FigureDress {
  /** Rolled shirt sleeves, or a jacket down to the wrist. */
  sleeve?: "rolled" | "long";
  cap?: boolean;
  hat?: boolean;
  bag?: boolean;
  bandage?: boolean;
  /** Longer hair in a knot, and wide work trousers tied at the ankle. */
  woman?: boolean;
  /** Bent, thinner and with thin hair. */
  old?: boolean;
  glasses?: boolean;
  /** Skirt of a jacket below the belt. */
  jacket?: boolean;
  /** Thickness of the body. Default 1. */
  girth?: number;
}
export type FigurePart = "skin" | "shirt" | "trousers" | "hair" | "shoes" | "dark" | "cap" | "bag" | "bandage" | "white" | "belt";
export type Body = Partial<Record<FigurePart, BufferGeometry>>;

/** A limb of two bones that reaches exactly to its goal. Also gives the side to which it bends. */
const reach = (from: V, goal: V, one: number, two: number, way: V): [V, V, V] => {
  const all = sub(goal, from);
  const d = Math.min(Math.max(len(all), Math.abs(one - two) + 0.005), one + two - 0.002);
  const n = unit(all);
  const along = (one * one - two * two + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, one * one - along * along));
  const side = unit(sub(way, mul(n, dot(way, n))));
  return [add(add(from, mul(n, along)), mul(side, out)), add(from, mul(n, d)), side];
};

export interface Hand { o: V; frame: Frame; fingers: V[][]; thumb: V[] }
/** Where the joints of a hand are. */
export const handOf = (wrist: V, fingers: V, palm: V, curl: number, left: boolean): Hand => {
  const f = unit(fingers);
  const p = unit(sub(palm, mul(f, dot(palm, f))));
  const across = mul(cross(f, p), left ? -1 : 1); // towards the thumb
  const o = add(wrist, mul(f, 0.052));
  const all: V[][] = [];
  for (let i = 0; i < 4; i++) {
    const long = [0.036, 0.041, 0.038, 0.03][i] ?? 0.03;
    let joint = add(add(o, mul(f, 0.041)), mul(across, 0.027 - i * 0.018));
    let turn = 0;
    const chain = [joint];
    for (let s = 0; s < 3; s++) {
      turn += curl * (s === 0 ? 1.15 : 1.5) + 0.12;
      const next = add(joint, mul(add(mul(f, Math.cos(turn)), mul(p, Math.sin(turn))), long * (1 - s * 0.2)));
      chain.push(next);
      joint = next;
    }
    all.push(chain);
  }
  const root = add(add(wrist, mul(f, 0.022)), mul(across, 0.03));
  const knuckle = add(root, add(add(mul(f, 0.03), mul(across, 0.026 * (1 - curl * 0.5))), mul(p, 0.012 + curl * 0.02)));
  const tip = add(knuckle, add(mul(f, 0.026), mul(p, 0.008 + curl * 0.018)));
  return { o, frame: { r: across, u: f, f: p }, fingers: all, thumb: [root, knuckle, tip] };
};
const hand = (skin: Clay, { o, frame, fingers, thumb }: Hand) => {
  skin.block(o, [0.035, 0.046, 0.0125], 0.012, frame, 0.018);
  for (const chain of fingers) for (let s = 0; s < 3; s++) { const [a, b] = [chain[s], chain[s + 1]]; if (a && b) skin.limb(a, b, 0.0092 - s * 0.0008, 0.0084 - s * 0.0008, 0.005); }
  const [root, knuckle, tip] = thumb;
  if (root && knuckle && tip) skin.limb(root, knuckle, 0.0145, 0.0105, 0.014).limb(knuckle, tip, 0.0105, 0.009, 0.006);
};

/** A face like that of a carved puppet: planes, a brow, a nose, simple eyes. No likeness of anybody. */
const face = (skin: Clay, dark: Clay, white: Clay, o: V, a: Frame, old: boolean, shut: number) => {
  const at = (x: number, y: number, z: number) => within(o, a, [x, y, z]);
  skin.egg(at(0, 0.028, -0.008), [0.076, 0.09, 0.091], a, 0.03);
  skin.egg(at(0, -0.026, 0.018), [0.061, 0.075, 0.061], a, 0.05);
  skin.egg(at(0, -0.078, 0.042), [0.03, 0.024, 0.026], a, 0.045);
  for (const s of [-1, 1]) {
    skin.egg(at(s * 0.039, -0.018, 0.044), [0.026, 0.024, 0.026], a, 0.035);
    skin.egg(at(s * 0.032, 0.0015, 0.092), [0.017, 0.0095, 0.011], a, 0.024, true);
    skin.egg(at(s * 0.078, -0.004, -0.008), [0.009, 0.029, 0.018], a, 0.008);
    if (old) skin.limb(at(s * 0.024, -0.03, 0.082), at(s * 0.037, -0.058, 0.066), 0.003, 0.003, 0.006, true);
  }
  skin.limb(at(0, 0.012, 0.079), at(0, -0.021, 0.0945), 0.008, 0.0105, 0.016);
  skin.egg(at(-0.0105, -0.0255, 0.085), [0.0085, 0.0065, 0.0085], a, 0.009).egg(at(0.0105, -0.0255, 0.085), [0.0085, 0.0065, 0.0085], a, 0.009);
  skin.egg(at(0, -0.0535, 0.071), [0.024, 0.0105, 0.0115], a, 0.02);
  /** The point of the skin at this place of the face, so that eyes and mouth lie exactly on it. */
  const on = (x: number, y: number, out: number): V => {
    let [far, near] = [0.13, 0.03];
    for (let i = 0; i < 18; i++) { const z = (far + near) / 2; if (skin.at(...at(x, y, z)) > 0) far = z; else near = z; }
    return at(x, y, near + out);
  };
  const line = (clay: Clay, points: readonly (readonly [number, number, number])[], out: number) => {
    for (let i = 1; i < points.length; i++) { const [p, q] = [points[i - 1], points[i]]; if (p && q) clay.limb(on(p[0], p[1], out), on(q[0], q[1], out), p[2], q[2], 0.002); }
  };
  for (const s of [-1, 1]) {
    const lid = 0.0055 - 0.006 * shut;
    line(dark, [[s * 0.0195, lid - 0.0045, 0.0016], [s * 0.026, lid - 0.0005, 0.0022], [s * 0.035, lid, 0.0024], [s * 0.044, lid - 0.004, 0.0018]], 0);
    if (shut < 0.7) dark.egg(on(s * 0.0325, 0.001 - 0.002 * shut, -0.0012), [0.0052, 0.0056 * (1 - shut * 0.6), 0.003], a, 0.002);
    line(old ? white : dark, [[s * 0.0175, 0.0258, 0.003], [s * 0.031, 0.0278, 0.0034], [s * 0.048, 0.0228, 0.0018]], -0.0005);
  }
  line(dark, [[-0.0185, -0.0545, 0.0009], [-0.008, -0.0525, 0.0013], [0.008, -0.0525, 0.0013], [0.0185, -0.0545, 0.0009]], 0);
};

const slimOf = ({ woman, old, girth = 1 }: FigureDress) => (woman || old ? 0.9 : 1) * girth;

export interface Leg { s: 1 | -1; top: V; knee: V; ankle: V; side: V; foot: Frame; toe: number }
export interface Arm { s: 1 | -1; shoulder: V; elbow: V; wrist: V; side: V; palmAt: Hand }
/** The joints of a pose. Sculpting and moving both start from here, so they always agree. */
export const jointsOf = (pose: FigurePose, dress: FigureDress) => {
  const slim = slimOf(dress);
  const hips = pose.hips ?? [0, 0.86, 0];
  const pelvis = frameOf(...((pose.pelvis ?? [0, 0, 0]) as [number, number, number]));
  const chest = frameOf(...((pose.chest ?? [0, 0.03, 0]) as [number, number, number]));
  const waist = within(hips, pelvis, [0, 0.13, 0.004]);
  const ribs = within(waist, chest, [0, 0.17, 0.004]);
  const neck = within(waist, chest, [0, 0.355, dress.old ? 0.03 : -0.004]);
  const headFrame = frameOf(...((pose.head ?? [0, 0, 0]) as [number, number, number]));
  const throat = add(neck, add(mul(headFrame.u, 0.075), mul(chest.f, 0.018)));
  const head = within(throat, headFrame, [0, 0.105, 0.012]);
  const legs = ([1, -1] as const).map((s): Leg => {
    const top = within(hips, pelvis, [s * 0.085, -0.03, 0]);
    const goal = (s > 0 ? pose.leftFoot : pose.rightFoot) ?? [s * 0.1, 0.075, 0];
    const tip = (s > 0 ? pose.leftTip : pose.rightTip) ?? 0;
    const [knee, ankle, side] = reach(top, goal, 0.39, 0.385, add(pelvis.f, mul(pelvis.r, s * 0.12)));
    const yaw = (s > 0 ? pose.leftYaw : pose.rightYaw) ?? Math.atan2(pelvis.f[0], pelvis.f[2]) + s * 0.18;
    return { s, top, knee, ankle, side, foot: frameOf(yaw, tip), toe: (s > 0 ? pose.leftToe : pose.rightToe) ?? 0 };
  });
  const arms = ([1, -1] as const).map((s): Arm => {
    const shoulder = within(waist, chest, [s * 0.156 * slim, 0.294, -0.004]);
    const angles = s > 0 ? pose.leftArm : pose.rightArm;
    let elbow: V, wrist: V, side: V;
    if (angles) {
      const [forward, away, bend, inside = 0] = angles as readonly number[] as [number, number, number, number?];
      const swing = (a: number, out: number): V => add(add(mul(chest.r, s * Math.sin(out)), mul([0, 1, 0], -Math.cos(out) * Math.cos(a))), mul(unit([chest.f[0], 0, chest.f[2]]), Math.cos(out) * Math.sin(a)));
      const [upper, lower] = [swing(forward, away), swing(forward + bend, away - 0.1 - inside)];
      elbow = add(shoulder, mul(upper, 0.275)); wrist = add(elbow, mul(lower, 0.24));
      const back = mul(swing(forward + 1.5708, 0), -1);
      side = unit(sub(back, mul(upper, dot(back, upper))));
    } else {
      const goal = (s > 0 ? pose.leftHand : pose.rightHand) ?? within(hips, pelvis, [s * 0.225, -0.055, 0.05]);
      const way = (s > 0 ? pose.leftElbow : pose.rightElbow) ?? add(mul(chest.f, -1), add(mul(chest.r, s * 0.22), [0, -0.2, 0]));
      [elbow, wrist, side] = reach(shoulder, goal, 0.275, 0.24, way);
    }
    const straight = unit(sub(wrist, elbow));
    const [fingers, palm] = (s > 0 ? pose.leftFingers : pose.rightFingers) ?? [add(straight, angles ? [0, -0.12, 0] : [0, -0.25, 0.1]), mul(pelvis.r, -s)] as const;
    return { s, shoulder, elbow, wrist, side, palmAt: handOf(wrist, fingers, palm, (s > 0 ? pose.leftCurl : pose.rightCurl) ?? 0.32, s > 0) };
  });
  return { hips, pelvis, chest, waist, ribs, neck, headFrame, throat, head, legs, arms };
};

/** A flat woven strap with a real edge, joined to the bag. */
const ribbon = (bag: BufferGeometry, { line, sides }: { line: V[]; sides: V[] }) => {
  const [position, normal, index] = [[...bag.getAttribute("position").array], [...bag.getAttribute("normal").array], [...(bag.getIndex()?.array ?? [])]];
  const rows = line.map((p, i) => {
    const m = sides[i] ?? [1, 0, 0], way = unit(sub(line[Math.min(line.length - 1, i + 1)] ?? p, line[Math.max(0, i - 1)] ?? p)), n = unit(cross(way, m));
    return ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([a, b]) => ({ at: add(p, add(mul(m, 0.0165 * a), mul(n, 0.0022 * b))), n, m }));
  });
  for (let k = 0; k < 4; k++) {
    const from = position.length / 3;
    for (const row of rows) for (const q of [row[k], row[(k + 1) % 4]]) { if (!q) continue; position.push(...q.at); normal.push(...(k === 0 ? q.n : k === 1 ? q.m : k === 2 ? mul(q.n, -1) : mul(q.m, -1))); }
    for (let i = 0; i + 1 < rows.length; i++) { const a = from + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  bag.setAttribute("position", new Float32BufferAttribute(position, 3)); bag.setAttribute("rest", new Float32BufferAttribute(position, 3)); bag.setAttribute("normal", new Float32BufferAttribute(normal, 3)); bag.setIndex(index);
};

export const sculpt = (pose: FigurePose = {}, dress: FigureDress = {}, cell = 0.011): { body: Body; head: { at: V; frame: Frame } } => {
  const { woman = false, old = false } = dress;
  const slim = slimOf(dress);
  const [skin, shirt, trousers, shoes, bag, bandage, belt] = [new Clay(), new Clay(), new Clay(), new Clay(), new Clay(), new Clay(), new Clay()];

  const { hips, pelvis, chest, waist, ribs, neck, headFrame, throat, head, legs, arms } = jointsOf(pose, dress);

  // Legs.
  for (const { top, knee, ankle, foot } of legs) {
    const wide = woman ? 1.18 : 1;
    trousers.limb(top, knee, 0.094 * slim * wide, 0.069 * wide, 0.05);
    trousers.limb(knee, mix(knee, ankle, woman ? 0.86 : 0.97), 0.067 * wide, (woman ? 0.052 : 0.063), 0.03);
    trousers.egg(mix(knee, ankle, 0.35), [0.062 * wide, 0.1, 0.066 * wide], frameOf(0), 0.05);
    shoes.block(within(ankle, foot, [0, -0.046, 0.045]), [0.043, 0.025, 0.125], 0.024, foot, 0.02);
    shoes.egg(within(ankle, foot, [0, -0.022, 0.01]), [0.042, 0.052, 0.062], foot, 0.03);
    shoes.egg(within(ankle, foot, [0, -0.03, 0.1]), [0.043, 0.032, 0.066], foot, 0.02);
  }
  trousers.egg(within(hips, pelvis, [0, 0.0, -0.012]), [0.142 * (woman ? 1.02 : slim), 0.125, 0.112], pelvis, 0.05);
  trousers.egg(within(hips, pelvis, [0, 0.085, 0]), [0.139 * slim, 0.066, 0.106], pelvis, 0.05);
  trousers.relief = (x, y, z) => -0.0095 * Math.max(-0.4, folds(x, y, z, 11)) - 0.003 * folds(x + 4, y, z, 31);

  // Trunk.
  shirt.egg(ribs, [0.158 * slim, 0.185, 0.112], chest, 0.05);
  shirt.egg(within(ribs, chest, [0, 0.085, 0.004]), [0.146 * slim, 0.1, 0.098], chest, 0.05);
  shirt.egg(waist, [0.134 * slim, 0.12, 0.1], chest, 0.05);
  shirt.egg(within(hips, pelvis, [0, 0.1, 0]), [0.12 * slim, 0.05, 0.078], pelvis, 0.05);
  if (!dress.jacket) shirt.egg(within(hips, pelvis, [0, -0.13, 0]), [0.32, 0.205, 0.32], pelvis, 0.004, true); // tucked in: nothing of it below the belt
  if (dress.jacket) shirt.egg(within(hips, pelvis, [0, 0.0, 0]), [0.157 * slim, 0.13, 0.124], pelvis, 0.05).egg(within(hips, pelvis, [0, 0.09, 0]), [0.152 * slim, 0.09, 0.122], pelvis, 0.05);
  if (old) shirt.egg(within(ribs, chest, [0, 0.07, -0.045]), [0.12, 0.13, 0.085], chest, 0.06);
  if (woman) shirt.egg(within(ribs, chest, [0, 0.0, 0.055]), [0.105, 0.06, 0.055], chest, 0.05);
  shirt.limb(within(neck, chest, [0, -0.035, 0]), within(neck, chest, [0, 0.0, 0.0]), 0.07, 0.062, 0.05);

  // Arms.
  for (const { s, shoulder, elbow, wrist, palmAt } of arms) {
    shirt.limb(within(neck, chest, [s * 0.05, -0.04, -0.005]), shoulder, 0.052, 0.058 * slim, 0.05);
    if (dress.sleeve === "long") {
      shirt.limb(shoulder, elbow, 0.062 * slim, 0.05, 0.035).limb(elbow, mix(elbow, wrist, 0.95), 0.05, 0.039, 0.025);
    } else {
      shirt.limb(shoulder, mix(shoulder, elbow, 0.86), 0.062 * slim, 0.055, 0.035);
      const n = unit(sub(elbow, shoulder));
      const cuff: Frame = { u: n, r: unit(cross(n, [0.13, 0.2, 1])), f: [0, 0, 0] };
      shirt.ring(mix(shoulder, elbow, 0.84), 0.049, 0.049, 0.0095, { ...cuff, f: cross(cuff.r, n) }, 0.006, 1.9);
    }
    // Under a long sleeve there is no arm: where the elbow bends it would come through the cloth.
    if (dress.sleeve === "long") skin.limb(mix(elbow, wrist, 0.82), wrist, 0.029, 0.0255, 0.02);
    else {
      skin.limb(mix(shoulder, elbow, 0.7), elbow, 0.04, 0.037, 0.02);
      skin.limb(elbow, wrist, 0.0395, 0.0255, 0.02).egg(mix(elbow, wrist, 0.28), [0.041, 0.041, 0.041], frameOf(0), 0.05);
    }
    hand(skin, palmAt);
    const { r: across, u: fingers, f: palm } = palmAt.frame;
    if (dress.bandage) {
      bandage.limb(mix(shoulder, elbow, 0.8), elbow, 0.049, 0.047, 0.02).limb(elbow, mix(elbow, wrist, 0.98), 0.048, 0.034, 0.02);
      bandage.block(add(wrist, mul(fingers, 0.035)), [0.041, 0.026, 0.0195], 0.016, { r: across, u: fingers, f: palm }, 0.02);
    }
  }
  shirt.relief = (x, y, z) => -0.0105 * Math.max(-0.4, folds(x, y * 0.8, z, 9)) - 0.0035 * folds(x, y + 7, z, 24);
  bandage.relief = (x, y, z) => -0.0026 * Math.abs(Math.sin((y * 1.25 + x * 0.5 + z * 0.35) * 105));

  // Collar and belt.
  skin.limb(within(neck, chest, [0, -0.045, 0.004]), throat, 0.056 * slim, 0.05 * slim, 0.03).limb(throat, within(head, headFrame, [0, -0.045, -0.01]), 0.05 * slim, 0.052 * slim, 0.03);
  const open: Frame = frameOf(Math.atan2(chest.f[0], chest.f[2]), 0.5);
  shirt.ring(within(neck, chest, [0, 0.008, 0.012]), 0.064, 0.066, 0.0085, open, 0.012, 2.1);
  shirt.egg(within(neck, chest, [0, -0.012, 0.082]), [0.022, 0.06, 0.03], frameOf(Math.atan2(chest.f[0], chest.f[2]), -0.25), 0.012, true);
  if (!woman && !dress.jacket) belt.ring(within(hips, pelvis, [0, 0.106, 0.002]), 0.147 * slim, 0.114, 0.007, pelvis, 0.004, 2.8);

  let band: { line: V[]; sides: V[] } | null = null;
  // A cloth bag behind the right hip, its strap over the other shoulder. There the swinging arm passes it freely.
  if (dress.bag) {
    const place = within(hips, pelvis, [-0.125, -0.055, -0.138]);
    const lie = frameOf(Math.atan2(pelvis.f[0], pelvis.f[2]) + 3.72, 0, 0.05);
    bag.block(place, [0.12, 0.1, 0.031], 0.027, lie, 0.02).block(within(place, lie, [0, 0.028, 0.009]), [0.123, 0.076, 0.031], 0.02, lie, 0.008);
    const turn = [[-0.215, 0.035, -0.07], [-0.176, 0.105, 0.0], [-0.155, 0.17, 0.08], [-0.085, 0.3, 0.128], [0.005, 0.42, 0.115], [0.075, 0.497, 0.055], [0.083, 0.512, -0.02], [0.03, 0.45, -0.105], [-0.03, 0.31, -0.128], [-0.045, 0.17, -0.12], [-0.03, 0.035, -0.195]] as const;
    const line = turn.map((p) => within(p[1] < 0.15 ? hips : waist, p[1] < 0.15 ? pelvis : chest, p[1] < 0.15 ? p : [p[0], p[1] - 0.13, p[2]]));
    const heart = within(waist, chest, [0, 0.2, 0]);
    const cloth = (x: number, y: number, z: number) => shirt.at(x, y, z) + (shirt.relief?.(x, y, z) ?? 0); // with its folds, or they swallow the strap
    // The strap lies on the shirt: every point is pushed out or in until it touches.
    let strap = line.flatMap((p, i) => { const q = line[i + 1]; return q ? [0, 0.17, 0.33, 0.5, 0.67, 0.83].map((t) => mix(p, q, t)) : [p]; }).map((p) => {
      if (dot(sub(p, hips), pelvis.u) < 0.09) return p; // down here it hangs free
      let q = p;
      const way = unit(sub(p, heart)); // straight out from the body, so that the strap keeps its line
      for (let i = 0; i < 8; i++) q = add(q, mul(way, (0.0075 - cloth(...q)) * 0.8));
      return q;
    });
    // Leather does not follow every fold: smooth the line, and let its flat side turn slowly.
    for (let pass = 0; pass < 3; pass++) strap = strap.map((p, i) => { const [a, c] = [strap[i - 1], strap[i + 1]]; return a && c ? mix(p, mix(a, c, 0.5), 0.5) : p; });
    const sides = strap.map((p, i) => { const [a, c] = [strap[Math.max(0, i - 2)] ?? p, strap[Math.min(strap.length - 1, i + 2)] ?? p], out = sub(p, waist); return unit(cross(sub(c, a), i < 4 || i > strap.length - 7 ? [out[0], 0, out[2]] : sub(p, heart))); });
    band = { line: strap, sides };
    bag.relief = (x, y, z) => -0.0025 * folds(x, y, z, 17);
  }

  const body: Body = {};
  const put = (part: FigurePart, clay: Clay, size: number) => { if (clay.lumps.length > 0) body[part] = clay.mesh(size); };
  put("skin", skin, cell * 0.62); put("shirt", shirt, cell); put("trousers", trousers, cell); put("shoes", shoes, cell * 0.8);
  put("bag", bag, cell * 0.6); put("bandage", bandage, cell * 0.55); if (body.bag && band) ribbon(body.bag, band); put("belt", belt, cell * 0.6);
  return { body, head: { at: head, frame: headFrame } };
};
/** The head is stiff, so it is sculpted once for each set of eyelids, around 0, and then only moved. */
export const sculptHead = (dress: FigureDress, shut: number, cell: number): Body => {
  const { woman = false, old = false } = dress;
  const [headSkin, hair, dark, cap, bandage, white] = [new Clay(), new Clay(), new Clay(), new Clay(), new Clay(), new Clay()];
  const [head, headFrame]: [V, Frame] = [[0, 0, 0], frameOf(0)];
  face(headSkin, dark, white, head, headFrame, old, shut);
  const on = (x: number, y: number, z: number) => within(head, headFrame, [x, y, z]);
  if (woman) {
    hair.egg(on(0, 0.036, -0.016), [0.085, 0.092, 0.098], headFrame, 0.03).egg(on(0, 0.0, -0.105), [0.042, 0.038, 0.036], headFrame, 0.02);
    hair.egg(on(0, -0.045, 0.09), [0.069, 0.088, 0.07], headFrame, 0.02, true);
  } else {
    hair.egg(on(0, 0.036, -0.014), [0.081, 0.09, 0.098], headFrame, 0.03).egg(on(0, 0.0, -0.05), [0.074, 0.062, 0.058], headFrame, 0.03);
    hair.egg(on(0, old ? 0.01 : -0.035, 0.1), [0.071, old ? 0.115 : 0.101, 0.072], headFrame, 0.014, true);
    for (const s of [-1, 1]) hair.egg(on(s * 0.09, -0.012, 0.01), [0.026, 0.036, 0.03], headFrame, 0.012, true);
    if (!old) hair.egg(on(0.012, 0.094, 0.03), [0.062, 0.034, 0.055], headFrame, 0.04);
  }
  hair.relief = (x, y, z) => { const p: V = [x, y, z]; return -0.0022 * folds(dot(p, headFrame.r) * 3.2, dot(p, headFrame.u) * 0.6, dot(p, headFrame.f) * 0.8, 34) * 1.4; };
  if (dress.bandage) {
    bandage.egg(on(0, 0.047, -0.011), [0.0875, 0.047, 0.104], headFrame, 0.01).egg(on(0, 0.125, -0.02), [0.2, 0.052, 0.2], headFrame, 0.012, true);
    bandage.egg(on(-0.045, 0.012, -0.02), [0.045, 0.055, 0.068], headFrame, 0.02);
    bandage.egg(on(0, -0.03, 0.095), [0.062, 0.062, 0.045], headFrame, 0.01, true);
  }
  if (dress.cap) {
    cap.egg(on(0, 0.066, -0.014), [0.088, 0.066, 0.101], headFrame, 0.02).egg(on(0, 0.112, -0.012), [0.082, 0.02, 0.094], headFrame, 0.02);
    cap.egg(on(0, -0.01, 0), [0.2, 0.05, 0.2], headFrame, 0.008, true);
    cap.egg(on(0, 0.042, 0.092), [0.066, 0.0085, 0.05], frameOf(Math.atan2(headFrame.f[0], headFrame.f[2]), 0.32 + Math.asin(Math.max(-1, Math.min(1, -headFrame.f[1])))), 0.01);
    cap.relief = (x, y, z) => -0.002 * folds(x, y, z, 24);
  }
  if (dress.hat) {
    cap.egg(on(0, 0.078, -0.012), [0.086, 0.072, 0.1], headFrame, 0.02).egg(on(0, 0.045, -0.006), [0.16, 0.012, 0.172], headFrame, 0.02);
  }
  if (dress.glasses) for (const s of [-1, 1]) {
    const lens: Frame = { r: headFrame.r, u: headFrame.f, f: mul(headFrame.u, -1) };
    dark.ring(on(s * 0.032, 0, 0.092), 0.021, 0.019, 0.0017, lens, 0.002).limb(on(s * 0.053, 0.004, 0.088), on(s * 0.081, 0.006, 0.0), 0.0016, 0.0016, 0.002);
  }

  const fine = Math.min(cell, Math.max(0.0036, cell * 0.42));
  const body: Body = {};
  const put = (part: FigurePart, clay: Clay, size: number) => { if (clay.lumps.length > 0) body[part] = clay.mesh(size); };
  bandage.relief = (x, y, z) => -0.0026 * Math.abs(Math.sin((y * 1.25 + x * 0.5 + z * 0.35) * 105));
  put("skin", headSkin, fine); put("hair", hair, fine * 1.3); put("cap", cap, fine * 1.4); put("bandage", bandage, cell * 0.55);
  if (cell < 0.016) { put("dark", dark, 0.0016); put("white", white, 0.0016); }
  return body;
};
