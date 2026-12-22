import { createRandom, motionAt, useClock, useCue } from "@motionstudio/engine";
import { useMemo } from "react";
import { crane, hills, house } from "../film/built";
import { tree } from "../film/tram";
import { OFFICE, Room, sheet, WINDOWS } from "../film/Room";
import { following, MORNING, Street, walker } from "../film/Street";
import { FLASH_TWO } from "../timing";
import { Mark, Note, Spoken } from "./Words";
import { act, add, Builder, column, drop, DROP_REST, frameOf, life, mix, mul, noise, Person, Shot, sub, surface, Water, type Lens, type Light, type Pose, type Puff, type V } from "../film/short";

/** Vectors written as key moments. */
const vec = (time: number, keys: readonly (readonly [number, V])[]) => act(time, keys) as unknown as V;

const harbour: Light = { ...MORNING, sun: [7, 6.2, -7], thick: 0.0011, thin: 0.006, haze: "#C3CDD0", horizon: "#E2E4DB", beams: 0.0015, clouds: 0.6, exposure: 0.84 };
const useBay = () => useMemo(() => {
  const near = new Builder();
  // Roofs on the slope below us.
  for (let i = 0; i < 80; i++) { const row = Math.floor(i / 10), x = -48 + (i % 10) * 10.4 + 5 * noise(i * 5.1, 2, 3), z = -22 - row * 8.8 + 2 * noise(i, 4, 4), y = 26.9 + (z * 31) / 92; house(near, { at: [x, y, z], yaw: 0.35 * (noise(i, 1, 1) - 0.5) + (i % 4 === 1 ? 1.57 : 0), wide: 7.5, deep: 6.5, floors: i % 3 ? 1 : 2, seed: i + 7, fine: false }); }
  near.place([0, 0, 0]);
  near.quad([-120, 27, 0], [120, 27, 0], [120, -4, -92], [-120, -4, -92], "#4C573B");
  for (let i = 0; i < 40; i++) { const x = -48 + 96 * noise(i * 3.3, 1, 6), z = -20 - 68 * noise(i * 4.7, 2, 9); tree(near, [x, 26.9 + (z * 31) / 92, z], 5 + 3 * noise(i, 1, 1), (() => { let k = 0; return () => noise(i * 7.7 + k++ * 1.9, k * 0.7, 5); })()); }
  const yard = new Builder();
  // The far shore: long sheds with saw roofs, slipways with a hull in its frame, the big crane.
  crane(yard, [-26, 2, -262], 0.35, "#56666D");
  yard.place([0, 0, 0]);
  yard.box([-20, 0.5, -292], [270, 5, 60], "#8D8877");
  for (let i = 0; i < 11; i++) { const x = -132 + i * 21, z = -292 - 12 * noise(i, 1, 4), h = 9 + 6 * noise(i, 7, 7); if (Math.abs(x + 30) < 12) continue; yard.box([x, 3 + h / 2, z], [18, h, 34], "#7C8079", frameOf(0), 0.85 + 0.3 * noise(i, 4, 4)); for (let k = 0; k < 4; k++) yard.beam([x - 9, 3 + h + 1.2, z - 14 + k * 9], [x + 9, 3 + h + 1.2, z - 14 + k * 9], 6.4, 2.6, "#5B6261", 0.9 + 0.1 * (k % 2)); }
  for (const x of [58, 88]) { for (let k = 0; k < 9; k++) for (const s of [-1, 1]) yard.box([x + s * 10, 13, -262 - k * 6], [0.8, 26, 0.8], "#5D6463"); for (let k = 0; k < 20; k++) { const t = k / 19, w = 7.4 * Math.pow(1 - Math.abs(2 * t - 1) ** 3, 0.6); for (const s of [-1, 1]) yard.beam([x, 3, -258 - t * 50], [x + s * w, 9 + 6 * Math.abs(2 * t - 1), -258 - t * 50], 0.7, 1.8, "#7B5648").beam([x + s * w, 9, -258 - t * 50], [x + s * w, 17, -258 - t * 50], 0.7, 1.8, "#7B5648"); } }
  for (const [x, h] of [[-96, 34], [-70, 28], [24, 31]] as const) yard.tube([[x, 0, -300], [x, h, -300]], 1.5, "#7F6656", 14);
  for (let i = 0; i < 90; i++) { const x = -190 + 380 * noise(i * 2.7, 5, 1), up = noise(i * 6.1, 3, 3); yard.box([x, 7 + 34 * up, -326 - 60 * up], [7, 4, 6], i % 3 ? "#8B8272" : "#6D726D", frameOf(noise(i, 1, 2)), 0.8 + 0.4 * noise(i, 2, 2)); }
  hills(yard, 400, 120, 5, "#5E7250"); hills(yard, 560, 210, 12, "#64795B"); hills(yard, 900, 330, 17, "#6D8370");
  const boat = new Builder();
  boat.box([0, 1.2, 0], [3.6, 2.4, 15], "#4C4A46").box([0, 2.6, 0], [3.8, 0.4, 15.4], "#A79F8B").box([0, 4.2, -2], [2.6, 3, 4.5], "#C9C1AC").tube([[0, 5, 1.6], [0, 8.4, 1.6]], 0.65, "#5C4238", 12).tube([[0, 2, 5.5], [0, 9, 5.5]], 0.14, "#5E4D3E", 6);
  return { near: near.build(), yard: yard.build(), boat: boat.build() };
}, []);
/** Shot 6, first part: the bay from above, sinking. A boat crosses, gulls pass, chimneys smoke. */
const Bay = ({ time }: { time: number }) => {
  const { near, yard, boat } = useBay();
  const k = motionAt(time, { from: 0, to: 1, at: -0.5, duration: 3.4, ease: "move" });
  const at: V = [-34 + 6.5 * time, 0, -150];
  const wake = new Builder();
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) wake.quad([at[0] - 6 - i * 3, 0.15, at[2] + s * (0.8 + i * 0.5)], [at[0] - 9 - i * 3, 0.15, at[2] + s * (1.3 + i * 0.5)], [at[0] - 9 - i * 3, 0.15, at[2] + s * (2.2 + i * 0.6)], [at[0] - 6 - i * 3, 0.15, at[2] + s * (1.6 + i * 0.6)], "#E6EAE6", 1.1 - i * 0.03);
  const gulls = new Builder();
  for (let i = 0; i < 5; i++) { const o: V = [-13 + i * 3.4 + 5 * time + 2 * noise(i, 1, 1), 31.5 + 2.6 * noise(i, 5, 2) + 0.5 * Math.sin(time + i), -40 - 9 * noise(i, 2, 7)], f = 0.38 * Math.sin(time * 9 + i * 1.7) + 0.12; for (const s of [-1, 1]) gulls.quad(add(o, [0.18, 0, 0]), add(o, [0.02, f * 0.5, s * 0.55]), add(o, [-0.12, f * 0.5, s * 0.55]), add(o, [-0.18, 0, 0]), "#F0EEE6").tri(add(o, [0.02, f * 0.5, s * 0.55]), add(o, [-0.3, f * 0.7, s * 1.15]), add(o, [-0.12, f * 0.5, s * 0.55]), "#CFCFC8"); gulls.beam(add(o, [-0.4, 0, 0]), add(o, [0.36, 0, 0]), 0.14, 0.12, "#F0EEE6"); }
  const smoke: Puff[] = [[-96, 37], [24, 34]].flatMap(([x = 0, y = 0], i) => column(time + 40, { from: [x, y, -300], rise: [5, 3.4, 0], every: 0.5, life: 11, size: [2.4, 15], much: 0.36, light: "#C9C6BC", dark: "#74736E", seed: i * 5 + 2 }));
  smoke.push(...column(time + 20, { from: [0, 8.6, -148.4], rise: [-1.5, 1.6, 0], move: [6.5, 0, 0], every: 0.3, life: 5, size: [0.8, 4], much: 0.4, light: "#D2CFC6", dark: "#77756F", seed: 9 }).map((p) => ({ ...p, at: add(p.at, [-34 - 130, 0, 0]) as V })));
  return (
    <Shot time={time} light={harbour} area={95} middle={[0, 8, -60]} water={0} smoke={smoke} dust={{ color: "#D9D7D0", much: 1 - motionAt(time, { from: 0, to: 1, at: 0, duration: 0.34, ease: "linear" }) }}
      lens={{ eye: [6 - 5 * k, 52 - 13 * k, 12 - 6 * k], look: [-6 + 2 * k, 13 + 9 * k, -200], fov: 47, focus: 190, blur: 0.1 }}>
      <Water height={0} />
      <mesh geometry={near} material={surface("town", { painted: true, grain: 0.05, stain: 0.28, bump: 0.1, double: true })} castShadow receiveShadow />
      <mesh geometry={yard} material={surface("yard", { painted: true, grain: 2, stain: 0.25, bump: 0, double: true })} />
      <mesh geometry={boat} position={[...at]} rotation={[0, Math.PI / 2, 0]} material={surface("boat", { painted: true, grain: 0.4, bump: 0, hold: "self" })} />
      <mesh geometry={wake.build()} material={surface("wake", { painted: true, bump: 0, stain: 0, double: true })} />
      <mesh geometry={gulls.build()} material={surface("gulls", { painted: true, bump: 0, stain: 0, double: true })} frustumCulled={false} />
    </Shot>
  );
};

/** Shot 6: the street, in the same view and with the same step as three days before. Bandaged, slower. */
const Again = ({ time }: { time: number }) => {
  const speed = 0.86;
  const he = walker(time, -0.32, -0.9, 1, { step: 0.5, speed, start: 0.12, bag: true, arms: 0.55, lean: 0.1 });
  const slow = act(time, [[0, 0], [1.1, 0.95], [2.0, 1.45], [3, 1.62]]); // she slows down, and looks after him
  const w = walker(slow / 0.9, 1.05, -11.2, -1, { step: 0.46, speed: 0.9, start: 0.55, arms: 0.8, sway: 1.1 });
  const looks = act(time, [[0.7, 0], [1.6, 0.62], [3, 0.72]]);
  const man = walker(time, -1.2, -21, 1, { step: 0.62, speed: 1.1, start: 0.37 }), far = walker(time, 0.6, -30, -1, { step: 0.55, speed: 1.0, start: 0.1 });
  return (
    <Shot time={time} light={MORNING} area={22} middle={[0, 0, -12]} lens={following(time, speed * time, 0.1)}>
      <Street town="nagasaki" time={time + 20} ahead={speed * time} />
      <Person {...he} pose={{ ...he.pose, head: [he.pose.head[0], he.pose.head[1] + 0.08, 0.03] }} dress={{ bag: true, bandage: true }} cell={0.0085} />
      <Person {...w} pose={{ ...w.pose, head: [w.pose.head[0] + looks, 0.04, 0.03], chest: [w.pose.chest[0] + 0.35 * looks, w.pose.chest[1], 0] }} size={0.94} dress={{ woman: true, sleeve: "long" }} cloth={{ shirt: "#8F949C", trousers: "#5E5A62" }} cell={0.014} />
      <Person {...man} dress={{ cap: true }} cloth={{ shirt: "#B9B29C", trousers: "#55524A" }} cell={0.018} />
      <Person {...far} dress={{ hat: true }} cloth={{ shirt: "#CFC7B2", trousers: "#6E6858" }} cell={0.02} />
    </Shot>
  );
};

/** Their poses at rest. Everything they do stays near to them. */
const HIM: Pose = { hips: [0, 0.845, 0], chest: [0.04, 0.14, 0], head: [0.32, 0.1, 0.05], rightHand: [-0.25, 1.14, 0.35], leftHand: [0.25, 1.15, 0.34], rightElbow: [-0.7, -1, -0.3], leftElbow: [0.7, -1, -0.3], rightFingers: [[0.2, 0.55, 1], [0.9, 0.1, 0]], leftFingers: [[-0.2, 0.55, 1], [-0.9, 0.1, 0]], rightCurl: 0.2, leftCurl: 0.2 };
const CHIEF: Pose = { head: [-0.3, 0.05, -0.04], chest: [-0.05, -0.02, 0], hips: [0, 0.86, 0], rightHand: [0.095, 1.085, 0.185], leftHand: [-0.085, 1.15, 0.215], rightElbow: [-0.9, -0.9, 0.15], leftElbow: [0.9, -0.9, 0.15], rightFingers: [[1, 0.2, -0.45], [-0.3, 0, -1]], leftFingers: [[-1, 0.05, -0.5], [0.4, 0, -1]], leftCurl: 0.22, rightCurl: 0.3 };
const FRIEND: Pose = { hips: [0, 0.855, 0], head: [0, 0.1, 0], chest: [0, 0.08, 0], leftArm: [0.1, 0.14, 0.5], rightArm: [0.05, 0.14, 0.35], leftCurl: 0.25, rightCurl: 0.25 };

/** He shows how large it was: hands close together, then wide and up, one beat, and then a flat hand that levels everything. Then again, more pressing, and the hands stop in the air. Seconds of the scene. */
const explain = (time: number): Pose => {
  const t = act(time, [[4.4, 0], [5.4, 0.36], [5.95, 1.1], [6.5, 1.62], [7.25, 2.3], [7.8, 2.6]]);
  const s = time - 9.0; // the second try
  const more = s > 0;
  const chest = vec(more ? s : t, more ? [[0, [0.13, 0.18, -0.02]], [0.35, [0.04, 0.24, 0]], [0.8, [0.1, 0.27, 0]], [1.2, [0, 0.2, 0]], [1.7, [0, 0.12, 0]]] : [[0, [0.04, 0.14, 0]], [0.35, [0.05, 0.19, 0]], [0.95, [0.03, 0.07, 0.01]], [1.4, [0.05, 0.14, 0]], [2.05, [0.16, 0.2, -0.02]], [2.6, [0.15, 0.19, -0.02]]]);
  const head = vec(more ? s : t, more ? [[0, [0.38, 0.08, 0.05]], [0.4, [0.34, 0.2, 0]], [0.8, [0.42, 0.06, 0.05]], [1.3, [0.36, 0.06, 0]], [1.62, [0.1, -0.05, 0]], [1.9, [-0.5, -0.1, 0]]] : [[0, [0.2, 0.2, 0.03]], [0.3, [0.14, 0.26, 0.02]], [0.75, [0.42, 0.02, 0.05]], [1.18, [0.42, 0.04, 0.05]], [1.4, [0.42, 0.13, 0.04]], [1.7, [0.3, 0.2, 0.02]], [2.2, [0.2, 0.26, 0.0]], [2.6, [0.38, 0.1, 0.05]]]);
  const left = vec(more ? s : t, more ? [[0, [0.29, 1.13, 0.32]], [0.3, [0.16, 1.16, 0.4]], [0.5, [0.17, 1.1, 0.42]], [0.72, [0.2, 1.2, 0.4]], [0.95, [0.24, 1.13, 0.42]], [1.25, [0.3, 1.2, 0.38]], [1.6, [0.29, 1.17, 0.37]]] : [[0, [0.12, 1.12, 0.33]], [0.32, [0.105, 1.09, 0.34]], [0.95, [0.36, 1.27, 0.31]], [1.18, [0.37, 1.275, 0.31]], [1.38, [0.35, 1.19, 0.36]], [1.62, [0.34, 1.205, 0.35]], [2.2, [0.3, 1.14, 0.32]], [2.6, [0.29, 1.13, 0.32]]]);
  const right = vec(more ? s : t, more ? [[0, [-0.06, 1.06, 0.4]], [0.3, [-0.14, 1.17, 0.41]], [0.5, [-0.15, 1.1, 0.43]], [0.74, [-0.21, 1.21, 0.4]], [0.95, [-0.24, 1.13, 0.42]], [1.25, [-0.31, 1.22, 0.37]], [1.6, [-0.3, 1.18, 0.36]]] : [[0, [-0.12, 1.11, 0.34]], [0.35, [-0.105, 1.08, 0.35]], [1.0, [-0.35, 1.24, 0.33]], [1.2, [-0.36, 1.245, 0.33]], [1.4, [-0.34, 1.16, 0.37]], [1.62, [-0.32, 1.13, 0.37]], [2.15, [-0.03, 1.05, 0.42]], [2.6, [-0.02, 1.055, 0.41]]]);
  const lf = act(more ? s : t, more ? [[0, [-0.05, 0.4, 1, -0.9, 0.1, 0]], [0.4, [-0.1, 0.4, 1, -0.9, 0.1, 0]], [1.3, [0.05, 0.7, 0.9, -0.9, 0.1, 0]]] : [[0, [-0.25, 0.5, 1, -0.9, 0.1, 0]], [0.36, [-0.3, 0.45, 1, -0.9, 0.1, 0]], [1.02, [0.12, 0.85, 0.8, -0.9, 0.1, -0.1]], [1.44, [0.05, 0.5, 1, -0.9, 0, 0]], [2.6, [-0.05, 0.4, 1, -0.9, 0.1, 0]]]);
  const rf = act(more ? s : t, more ? [[0, [0.6, 0.08, 1, 0.2, -1, 0]], [0.35, [0.1, 0.4, 1, 0.9, 0.1, 0]], [1.3, [-0.05, 0.7, 0.9, 0.9, 0.1, 0]]] : [[0, [0.25, 0.5, 1, 0.9, 0.1, 0]], [0.4, [0.3, 0.45, 1, 0.9, 0.1, 0]], [1.06, [-0.12, 0.85, 0.8, 0.9, 0.1, -0.1]], [1.44, [-0.05, 0.5, 1, 0.9, 0, 0]], [1.95, [0.45, 0.1, 1, 0.3, -1, 0]], [2.6, [0.6, 0.08, 1, 0.2, -1, 0]]]);
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = lf, [g = 0, h = 0, i = 0, j = 0, k = 0, l = 0] = rf;
  return {
    ...HIM, hips: [more ? 0.016 : act(t, [[0, 0], [1, -0.012], [2.2, 0.018], [2.6, 0.016]]), 0.845 + 0.003 * life(time, 3), 0], pelvis: [0.3 * chest[0], 0.02, 0], chest: [chest[0], chest[1] + 0.006 * life(time, 1), chest[2]], head,
    shut: 0.2, leftHand: left, rightHand: right, leftFingers: [[a, b, c], [d, e, f]], rightFingers: [[g, h, i], [j, k, l]],
    leftCurl: more ? 0.2 : act(t, [[0, 0.32], [0.36, 0.36], [1.05, 0.1], [2.6, 0.24]]), rightCurl: more ? act(s, [[0, 0.08], [0.4, 0.2]]) : act(t, [[0, 0.32], [0.4, 0.36], [1.1, 0.1], [1.6, 0.16], [2.1, 0.06], [2.6, 0.08]]),
  };
};
/** He listens with folded arms. Then he shakes his head, once to each side and back: shoulders go with it, and the weight moves to the other leg. */
const doubt = (time: number, no: number): Pose => {
  const t = time - no;
  const turn = act(t, [[-0.25, 0], [-0.05, 0.1], [0.2, -0.52], [0.46, 0.46], [0.7, -0.3], [0.92, 0.08], [1.1, 0]]), sigh = act(t, [[-0.5, 0], [-0.1, 1], [1, -0.4], [1.6, 0]]), weight = act(t, [[-0.3, 0], [0.35, 1], [3, 1]]);
  const back = act(t, [[2.2, 0], [2.7, 1]]); // turns to the window, later than the other one
  return {
    ...CHIEF, hips: [0.004 * life(time, 8) - 0.045 * weight, 0.86 - 0.012 * weight, -0.02 * weight], pelvis: [0.06 * weight, 0, -0.06 * weight],
    chest: [-0.05 + 0.32 * turn - 0.2 * back, -0.02 - 0.03 * sigh, 0.05 * weight + 0.07 * turn], head: [-0.3 + 0.95 * turn - 0.7 * back, 0.05 + 0.1 * act(t, [[-0.2, 0], [0.2, 1], [0.9, 1], [1.4, 0]]) - 0.06 * sigh, -0.04 + 0.1 * turn], shut: act(t, [[-0.3, 0.2], [0, 0.7], [0.85, 0.7], [1.1, 0.25]]),
  };
};
/** At the window. He listens, and turns his head to the light first. `outside` is the second at which he does. */
const listens = (time: number, outside: number): Pose => { const k = act(time, [[outside, 0], [outside + 0.45, 1]]); return { ...FRIEND, hips: [0.012 * life(time, 5), 0.855, 0], chest: [0.35 * k, 0.08 + 0.008 * life(time, 4), 0], head: [0.75 * k + 0.12 * life(time * 0.7, 2) * (1 - k), 0.1 - 0.12 * k, 0.04] }; };

const HE: V = [-0.42, 0, -1.16], BOSS: V = [0.47, 0, -1.3], OTHER: V = [0.12, 0, -2.45];
const Colleagues = ({ time, no, outside, white }: { time: number; no: number; outside: number; white?: number }) => {
  // After the light: they stand, half turned to the windows, an arm coming up against it. They do not understand yet.
  const k = white === undefined ? 0 : act(white, [[0.12, 0], [0.75, 1]]);
  const boss = doubt(time, no), other = listens(time, outside);
  const arm: Pose = k > 0 ? { rightArm: undefined, rightHand: mix([-0.27, 0.92, 0.12], [-0.02, 1.52, 0.3], k), rightElbow: [-1, -0.3, 0.2], rightFingers: [mix([0, -1, 0.2], [0.9, 0.5, 0], k), [0, 0, 1]] } : {};
  return (
    <>
      <Person at={BOSS} turn={-1.25} cell={0.0095} dress={{ jacket: true, sleeve: "long", glasses: true }} cloth={{ shirt: "#77786A", trousers: "#6A685A" }} size={0.98} rest={CHIEF} pose={{ ...boss, chest: [(boss.chest?.[0] ?? 0) - 0.35 * k, boss.chest?.[1] ?? 0, 0] }} />
      <Person at={OTHER} turn={-0.35 + 2.0 * k} cell={0.011} cloth={{ shirt: "#8D9092", trousers: "#5E5D56" }} rest={k > 0 ? { ...FRIEND, rightArm: undefined, rightHand: [-0.27, 1.1, 0.25], rightElbow: [-1, -0.4, 0] } : FRIEND} pose={{ ...other, ...arm }} />
    </>
  );
};
const Warm = () => <pointLight position={[0.35, 1.15, 1.3]} color="#FFDDB4" intensity={4.6} distance={7} decay={1.4} />;

/** Shot 7, in four views. */
const Office = ({ time, no, still, outside, white }: { time: number; no: number; still: number; outside: number; white: number }) => {
  const [a, b, c] = [no - 0.42, still - 0.1, outside - 0.2];
  let lens: Lens;
  if (time < a) { const t = time - 4.4; lens = { eye: [0.75 - 0.09 * t, 1.5 + 0.006 * life(time, 6), 3.2 - 0.09 * t], look: [0.12, 1.27 + 0.006 * life(time, 9), -1.2], fov: 33, focus: 4.45, blur: 0.18 }; }
  else if (time < b) { const t = time - a; lens = { eye: [-1.5 + 0.03 * t, 1.62, -0.05 - 0.05 * t], look: [0.42, 1.3, -1.34], fov: 37, focus: 2.35, blur: 0.36 }; }
  else if (time < c) { const t = time - b; lens = { eye: [-1.25 + 0.05 * t, 1.5, 0.75 - 0.1 * t], look: [0.13, 1.72, -3.0], fov: 38, focus: 4.4 - 2.3 * motionAt(t, { from: 0, to: 1, at: 0.65, duration: 0.35 }), blur: 0.32 }; }
  else lens = LAST(time - c);
  return (
    <Shot time={time} light={OFFICE} area={6.5} middle={[0, 1.4, -0.6]} flash={motionAt(time, { from: 0, to: 1, at: white, duration: 0.13, ease: "linear" })} lens={lens}>
      <Room /><Warm />
      <Person at={HE} turn={1.05} cell={0.0085} dress={{ bandage: true }} rest={HIM} pose={explain(time)} />
      <Colleagues time={time} no={no} outside={outside} />
      {time >= c ? <Sheets time={-1} /> : null}
    </Shot>
  );
};
/** The view of the end: low, past the end of the table, all three and the windows. */
const LAST = (t: number): Lens => ({ eye: [-2.75 + 0.02 * t, 1.2, 1.35 - 0.03 * t], look: [-0.25, 1.02, -1.5], fov: 50, focus: 3.5, blur: 0.14 });

const papers = Array.from({ length: 16 }, (_, i) => { const { range } = createRandom(`paper${i}`); return { o: [range("x", -0.72, 1.7), 0.863 + 0.0012 * i, range("z", -0.72, 0.32)] as V, yaw: range("y", -0.5, 0.5), a: range("a", 0, 1), b: range("b", 0, 1), c: range("c", 0, 1) }; });
/** Loose sheets on the table. `time` counts from the pressure wave; before it only one of them slides off, `slip` seconds after he has pushed the table. */
const Sheets = ({ time, slip = -1 }: { time: number; slip?: number }) => {
  const b = new Builder();
  papers.forEach(({ o, yaw, a, b: h, c }, i) => {
    if (time > 0) {
      const t = Math.max(0, time - 0.05 * a), go = 1 - Math.exp(-t * 3.5);
      sheet(b, add(o, [(-2.6 + 1.6 * a) * go, (0.7 + 1.3 * h) * go + 0.3 * Math.sin(t * 9 + i) * go, (1.4 + 2.1 * c) * go]), frameOf(yaw + 5 * t * (a - 0.5), 9 * t * (0.3 + h), 7 * t * (c - 0.3)), 0.5 * Math.sin(t * 15 + i));
    } else if (i === 0 && slip > 0) {
      const t = slip, off = Math.min(1, t * 2.6), fall = Math.max(0, t - 0.3);
      sheet(b, [-0.72 - 0.34 * off - 0.2 * Math.sin(fall * 5), 0.875 - Math.min(0.85, 0.95 * fall ** 1.4), 0.1 + 0.15 * fall], frameOf(0.3 + fall, 0.25 * Math.sin(fall * 5), 0.5 * Math.min(1, fall * 4) * Math.cos(fall * 5)), 0.15);
    } else sheet(b, i === 0 ? [-0.72, 0.866, 0.1] : o, frameOf(i === 0 ? 0.3 : yaw), 0.01);
  });
  return <mesh geometry={b.build()} material={surface("sheets", { painted: true, bump: 0, stain: 0.05, double: true })} castShadow receiveShadow frustumCulled={false} />;
};

const STANDS: Pose = { chest: [0, 0.2, 0], head: [0.2, 0, 0], leftHand: [0.3, 1.1, 0.34], rightHand: [-0.3, 1.1, 0.34], leftElbow: [0.7, -1, -0.3], rightElbow: [-0.7, -1, -0.3] };
/** Shot 8. He knows this light. He drops, alone. Then the windows come in. */
const White = ({ time, wave, end, clock, no, outside }: { time: number; wave: number; end: number; clock: number; no: number; outside: number }) => {
  const flash = act(time, [[0.0, 1], [0.12, 1], [0.4, 0.14], [0.8, 0]]), fade = motionAt(time, { from: 0, to: 1, at: 0.15, duration: wave, ease: "linear" }), t = time - wave;
  const light: Light = { ...OFFICE, color: "#FFF8EC", power: 15 - 6 * fade, fill: 4.6 - 1.2 * fade, above: "#D5DDE0", below: "#A08C70", exposure: 1.05 - 0.22 * fade, horizon: "#FFFDF4", zenith: "#F4F0E2", halo: "#C9A26A", beams: 0.22, colour: 0.66 + 0.1 * fade };
  const smoke: Puff[] = [], glass = new Builder();
  if (t > 0) {
    for (let i = 0; i < 80; i++) {
      const [a, b, c] = [noise(i * 3.7, 1, 2), noise(i * 5.3, 8, 1), noise(i * 7.1, 3, 6)], x = WINDOWS[i % 4] ?? 0, run = (1 - Math.exp(-2.6 * Math.max(0, t - 0.1 * a))) * (1.2 + 2.6 * c);
      smoke.push({ at: [x + (b - 0.5) * (1.3 + 0.3 * run) - 0.28 * run, 1.9 + 1.2 * (c - 0.5) - 0.06 * run, -3.0 + run], size: 0.45 + 0.4 * a + 1.5 * t, seed: i * 1.9, turn: i + t * 3 * (a - 0.5), much: 0.5 * Math.min(1, t * 9), light: "#FFF6E2", dark: "#BBA98A" });
    }
    // Glass: many small bright pieces. They fly above everybody and are gone in dust after a quarter of a second.
    for (let i = 0; i < 420; i++) {
      const [a, b, c] = [noise(i * 2.9, 4, 2), noise(i * 4.3, 2, 9), noise(i * 6.7, 5, 1)], x = WINDOWS[i % 4] ?? 0, run = t * (5 + 8 * c), s = 0.012 + 0.035 * a * a, f = frameOf(i + t * 20 * a, i * 3 + t * 17, i), o: V = [x + (b - 0.5) * 1.5 - 0.25 * run, 1.75 + 1.25 * noise(i * 1.3, 3, 3) - 0.2 * t, -3.05 + run];
      glass.tri(add(o, mul(f.r, s)), add(o, mul(f.u, s)), sub(o, mul(f.r, s * 0.7)), "#FFFFFF", undefined, 1.7);
    }
  }
  const shake = t < 0 ? 0 : 0.06 * Math.exp(-t * 2.2), base = LAST(1.5);
  const low = motionAt(time, { from: 0, to: 1, at: 0.05, duration: 0.8, ease: "move" });
  const lens: Lens = { ...base, eye: [base.eye[0] + shake * Math.sin(t * 71), 1.2 - 0.12 * low + shake * Math.sin(t * 57 + 1), base.eye[2]], look: [base.look[0] - 0.35 * low, base.look[1] - 0.3 * low + shake * 2 * Math.sin(t * 49), base.look[2] + 0.2 * low] };
  return (
    <Shot time={time} light={light} area={6.5} middle={[0, 1.4, -0.6]} flash={Math.max(flash, 0.94 * act(t, [[0, 0], [0.04, 1], [0.12, 1], [0.42, 0]]))} smoke={smoke} lens={lens} dust={{ color: "#CFC3AA", much: act(time, [[wave + 0.18, 0], [wave + 0.5, 0.3], [end - 0.25, 0.36], [end - 0.03, 1]]) }}>
      <Room /><Warm />
      <Sheets time={t} slip={time - 0.36} />
      {t > 0 ? <mesh geometry={glass.build()} material={surface("glass", { painted: true, bump: 0, stain: 0, double: true })} frustumCulled={false} /> : null}
      <Person at={[-0.62, 0, -1.1]} turn={-0.95} cell={0.009} dress={{ bandage: true }} rest={DROP_REST} pose={drop(time - 0.02, STANDS)} />
      <Colleagues time={clock} no={no} outside={outside} white={time} />
    </Shot>
  );
};

/** Nagasaki, 9 August 1945: the bay, the street, the office, the light. */
export const Nagasaki = () => {
  const { time, duration } = useClock();
  const c = { on: useCue("On the third"), tells: useCue("He tells"), no: useCue("doesn't"), still: useCue("He's still"), when: useCue("when"), white: useCue(FLASH_TWO.word) };
  const flash = c.white + FLASH_TWO.light, wave = c.white + FLASH_TWO.wave;
  const cut = { street: c.on - 0.08, office: c.tells - 0.12, white: flash + 0.13 };
  let picture;
  if (time < cut.street) picture = <Bay time={time} />;
  else if (time < cut.office) picture = <Again time={time - cut.street} />;
  else if (time < cut.white) picture = <Office time={time} no={c.no + 0.02} still={c.still} outside={c.when + 0.1} white={flash} />;
  else picture = <White time={time - cut.white} wave={wave - cut.white} end={duration - cut.white} clock={time} no={c.no + 0.02} outside={c.when + 0.1} />;
  return (
    <>
      {picture}
      <Note at={0.3} until={cut.office - 0.05} size={92}>Nagasaki<div style={{ fontSize: 48, fontWeight: 600, letterSpacing: 0, marginTop: 4 }}>9 August 1945</div></Note>
      <Mark at={cut.office + 0.15} until={c.still - 0.3} />
      <Note at={c.still + 0.05} until={flash} size={120}>11:02</Note>
      <Spoken />
    </>
  );
};
