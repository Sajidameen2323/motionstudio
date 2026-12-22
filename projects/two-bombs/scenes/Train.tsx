import { filmLights, motionAt, useClock, useCue } from "@motionstudio/engine";
import { useMemo } from "react";
import { grass, hills, pole, wire } from "../film/built";
import { COACH, coach, DRIVER, driver, DRIVERS, engine, rods, track } from "../film/rail";
import { Mark, Note, Spoken } from "./Words";
import { act, add, Builder, column, frameOf, life, noise, Person, Shot, surface, Water, type Light, type Pose, type V } from "../film/short";

/** First light, before sunrise: blue, and one orange line over the sea. */
const dawn: Light = filmLights.dawn;
const SPEED = 10.5;
/** The line runs along the coast. Hills to the left, the sea to the right. */
const useCoast = () => useMemo(() => {
  const b = new Builder();
  track(b, -190, 12);
  for (let i = 0; i < 6500; i++) { const [x, z] = [(noise(i * 1.7, 1, 1) - 0.5) * 5.4, 9 - 60 * noise(i * 2.3, 5, 2) ** 1.6], s = 0.03 + 0.045 * noise(i, 9, 9); b.box([x, -0.3 + 0.05 * noise(i, 3, 1) - 0.12 * Math.max(0, Math.abs(x) - 1.6), z], [s * 1.5, s, s * 1.2], "#77726B", frameOf(i, 0.3 * (i % 5), 0.3 * (i % 3)), 0.6 + 0.7 * noise(i * 3, 2, 2)); }
  b.box([0, -0.5, -90], [5.4, 0.3, 220], "#5D574F");
  const hooks: V[][] = [];
  for (let i = 0; i < 8; i++) hooks.push(pole(b, [-4.6, -0.4, 2 - i * 21], 7.2));
  b.place([0, 0, 0]);
  hooks.forEach((row, i) => { const n = hooks[i + 1]; if (n) row.forEach((h, k) => { const m = n[k]; if (m) wire(b, h, m, 0.4); }); });
  // Stone sea wall, and terraced fields that climb the hill on the left.
  for (let i = 0; i < 130; i++) b.box([5.0, -0.95, 9 - i * 1.4], [0.7, 1.1, 1.36], "#7B7A76", frameOf(0), 0.7 + 0.5 * noise(i * 2.7, 1, 3));
  for (let k = 0; k < 9; k++) for (let i = 0; i < 24; i++) { const z = 8 - i * 8, x = -8 - k * 4.4 - 3 * noise(i * 0.35, k * 0.2, 4); b.box([x - 14, 0.2 + k * 1.7 - 1.5, z], [30, 3, 8.3], k % 2 ? "#4C5A3E" : "#56624A", frameOf(0), 0.8 + 0.4 * noise(i, k, 1)).box([x + 1.02, 0.2 + k * 1.7 - 0.7, z], [0.1, 1.5, 8.3], "#6C675B", frameOf(0), 0.7 + 0.5 * noise(i, k, 8)); }
  const g = new Builder();
  grass(g, 5200, (r) => { const s = r() < 0.7 ? -1 : 1; return [s * (2.9 + r() * (s < 0 ? 4.5 : 1.0)), -0.42, 8 - 46 * r() ** 1.5]; }, "coast", 0.5, ["#4C5638", "#5A6242", "#3F4A33"]);
  const far = new Builder();
  hills(far, 260, 80, 8, "#46566A", -1.3, -0.05); hills(far, 420, 60, 3, "#5A6880", -1.2, 0.35); hills(far, 700, 70, 15, "#6D7890", -0.5, 1.3);
  return { coast: b.build(), green: g.build(), far: far.build() };
}, []);
const useTrain = () => useMemo(() => {
  const [a, w] = [new Builder(), new Builder()];
  engine(a);
  for (let i = 0; i < 6; i++) coach(a, -10.9 - COACH / 2 - i * COACH);
  driver(w, DRIVER);
  return { body: a.build(), wheel: w.build() };
}, []);
const Steam = ({ time }: { time: number }) => {
  const { coast, green, far } = useCoast();
  const { body, wheel } = useTrain();
  const front = -28.5 + SPEED * time, turn = (SPEED * time) / DRIVER; // where the middle of the engine is
  const r = new Builder(); rods(r, turn);
  const beat = { every: 0.085, move: [0, 0, SPEED] as V }; // four beats to each turn of the wheels
  const from = (z: number, y: number, x = 0): V => [x, y, -28.5 - SPEED * 20 + z];
  const smoke = [
    ...column(time + 20, { ...beat, from: from(4.4, 4.1), rise: [-0.9, 2.7, 1.5], life: 3.6, size: [0.5, 4.4], much: 0.62, light: "#E6D0C0", dark: "#8D8794", seed: 3 }),
    ...column(time + 20, { ...beat, every: 0.17, from: from(4.6, 0.8, 1.3), rise: [1.9, 0.5, 2], life: 1.3, size: [0.3, 1.7], much: 0.42, light: "#E0D8D6", dark: "#989CAC", seed: 8 }),
    ...column(time + 20, { ...beat, every: 0.17, from: from(4.6, 0.8, -1.3), rise: [-1.9, 0.5, 2], life: 1.3, size: [0.3, 1.7], much: 0.42, light: "#CFCBD0", dark: "#9094A6", seed: 11 }),
  ];
  const near = Math.max(0, 1 - Math.abs(front - 1) / 16), shake = 0.018 * near;
  return (
    <Shot time={time} light={dawn} area={24} middle={[0, 2, -12]} water={-2.2} smoke={smoke} rush={{ low: [-1.7, 0, front - 120], high: [1.7, 4.4, front + 6.2], by: [0, 0, SPEED / 60] }}
      lens={{ eye: [2.5 + shake * Math.sin(time * 61), 0.62 + shake * Math.sin(time * 47), 4.8], look: [-0.9 - 0.3 * near + shake * Math.sin(time * 53), 2.35 + 0.35 * near, -9], fov: 50, focus: 12, blur: 0.1 }}>
      <Water height={-2.2} />
      <mesh geometry={coast} material={surface("coast", { painted: true, grain: 0.05, stain: 0.3, bump: 0.12, double: true })} castShadow receiveShadow />
      <mesh geometry={green} material={surface("green", { painted: true, grain: 0.1, stain: 0.3, bump: 0, soft: 1.2, double: true })} receiveShadow />
      <mesh geometry={far} material={surface("far", { painted: true, grain: 14, stain: 0.3, bump: 0, double: true })} />
      <group position={[0, 0.012 * Math.sin(turn * 2), front]}>
        <mesh geometry={body} material={surface("engine", { painted: true, rough: 0.42, grain: 0.05, stain: 0.35, bump: 0.05, double: true, hold: "self" })} castShadow receiveShadow />
        {DRIVERS.map((z) => <mesh key={z} geometry={wheel} position={[0, DRIVER, z]} rotation={[turn, 0, 0]} material={surface("wheel", { painted: true, rough: 0.45, bump: 0, hold: "self" })} castShadow receiveShadow />)}
        {[3.9, 5.0].map((z) => <mesh key={z} geometry={wheel} scale={[0.98, 0.52, 0.52]} position={[0, 0.42, z]} rotation={[turn * 1.9, 0, 0]} material={surface("wheel", { painted: true, rough: 0.45, bump: 0, hold: "self" })} castShadow />)}
        {[-6.3, -8, -9.7].map((z) => <mesh key={z} geometry={wheel} scale={[0.98, 0.55, 0.55]} position={[0, 0.44, z]} rotation={[turn * 1.8, 0, 0]} material={surface("wheel", { painted: true, rough: 0.45, bump: 0, hold: "self" })} castShadow />)}
        <mesh geometry={r.build()} material={surface("rods", { painted: true, rough: 0.35, bump: 0, hold: "self" })} castShadow receiveShadow />
      </group>
    </Shot>
  );
};

const inside: Light = { ...dawn, sun: [9, 3.0, -4.5], power: 6, fill: 2.6, above: "#6F87A8", below: "#2A2624", thick: 0.0016, haze: "#A5A6B4", exposure: 1.12, beams: 0.07, air: 5, halo: "#C0683A" };
const SIT: Pose = { hips: [0, 0.5, 0], pelvis: [0, -0.02, 0], chest: [0, 0.16, 0], head: [0, 0.3, 0], leftFoot: [0.12, 0.075, 0.42], rightFoot: [-0.12, 0.075, 0.4], leftHand: [0.13, 0.62, 0.36], rightHand: [-0.13, 0.62, 0.36], leftElbow: [1, -0.4, -0.6], rightElbow: [-1, -0.4, -0.6], leftFingers: [[-0.4, -0.3, 1], [0, -1, 0]], rightFingers: [[0.4, -0.3, 1], [0, -1, 0]], leftCurl: 0.3, rightCurl: 0.3 };
/** A wooden carriage. The window side is at +x. Seats face each other. */
const useCarriage = () => useMemo(() => {
  const b = new Builder();
  const [wood, dark] = ["#6A4C38", "#3A2A20"];
  b.box([0, -0.03, 0], [2.7, 0.06, 9], "#4A3A2E");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 60; i++) b.box([s * 1.32, 0.42, -4.4 + i * 0.15], [0.05, 0.86, 0.142], wood, frameOf(0), 0.75 + 0.5 * noise(i * 2.1, s, 1));
    b.box([s * 1.3, 0.88, 0], [0.13, 0.05, 9], dark).box([s * 1.32, 2.02, 0], [0.06, 0.42, 9], wood).box([s * 1.3, 1.78, 0], [0.08, 0.06, 9], dark);
    for (let i = 0; i < 10; i++) { const z = -4.42 + i * 0.98; b.box([s * 1.31, 1.33, z], [0.08, 0.92, 0.16], wood).box([s * 1.31, 1.36, z + 0.49], [0.04, 0.04, 0.84], dark); b.beam([s * 1.24, 1.95, z], [s * 0.95, 1.95, z], 0.03, 0.03, dark); }
    for (let i = 0; i < 5; i++) b.box([s * (1.22 - i * 0.07), 1.97, 0], [0.014, 0.014, 9], "#8A7A5C");
  }
  for (let i = 0; i < 14; i++) { const t = (i / 13) * 2 - 1; b.box([t * 1.3, 2.26 + 0.16 * (1 - t * t), 0], [0.21, 0.03, 9], "#A08C6C", frameOf(0, 0, -0.22 * t), 0.8 + 0.2 * (i % 2)); }
  // Benches with high wooden backs.
  for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { const z = 0.55 + i * 1.75; const low = i === 0 && s > 0; b.box([s * 0.84, low ? 0.5 : 0.86, z], [0.92, low ? 0.3 : 1.0, 0.05], wood, frameOf(0), 0.85).box([s * 0.84, low ? 0.66 : 1.38, z], [0.96, 0.06, 0.08], dark); for (const q of [-1, 1]) b.box([s * 0.84, 0.42, z + q * 0.27], [0.92, 0.05, 0.46], "#54453A"); b.box([s * 0.38, low ? 0.35 : 0.8, z], [0.05, low ? 0.7 : 1.2, 0.09], dark); }
  return b.build();
}, []);
const RIDERS = [
  { at: [0.55, 0, -0.92], turn: 0.05, dress: { cap: true, sleeve: "long" }, shirt: "#4E4C46", nod: 0.55, seed: 1 }, { at: [1.02, 0, -2.1], turn: 0, dress: { woman: true, sleeve: "long" }, shirt: "#54545C", nod: 0.4, seed: 4 },
  { at: [-0.62, 0, -0.9], turn: 0, dress: { sleeve: "long" }, shirt: "#57534A", nod: 0.6, seed: 7 }, { at: [-1.02, 0, -2.0], turn: 0.1, dress: { hat: true, sleeve: "long" }, shirt: "#494B50", nod: 0.3, seed: 9 }, { at: [-0.6, 0, -2.75], turn: 0, dress: { old: true, sleeve: "long" }, shirt: "#4C4A45", nod: 0.5, seed: 12 },
] as const;
/** Inside: he sits at the window, we see him from behind the shoulder. The train jolts, and his hand slides off the sill. */
const Inside = ({ time, jolt, lifts, end }: { time: number; jolt: number; lifts: number; end: number }) => {
  const carriage = useCarriage();
  const { far } = useCoast();
  const hit = time < jolt ? 0 : Math.exp(-(time - jolt) * 5.5) * Math.sin((time - jolt) * 17);
  const sway = 0.012 * life(time * 1.6, 3), up = act(time, [[lifts - 0.15, 0], [lifts + 0.45, 1], [lifts + 3, 1]]);
  const hand = vec(time, [[jolt, [-0.37, 0.965, 0.22]], [jolt + 0.12, [-0.36, 0.975, 0.26]], [jolt + 0.42, [-0.24, 0.66, 0.36]], [jolt + 0.6, [-0.2, 0.62, 0.35]], [9, [-0.2, 0.625, 0.35]]]);
  const f = act(time, [[jolt, 0], [jolt + 0.42, 1]]);
  const he: Pose = { ...SIT, hips: [0.03 * hit, 0.5, 0.02 * hit], pelvis: [0, -0.02 + 0.03 * hit, 0.05 * hit], chest: [-0.16 + 0.03 * hit, 0.2 - 0.07 * up + 0.1 * hit, 0.08 * hit], head: [-0.34 - 0.2 * up, 0.42 - 0.42 * up + 0.16 * hit, -0.07 + 0.07 * up + 0.1 * hit], rightHand: hand, rightElbow: [-0.6, -0.5, -0.9], rightFingers: [[0.15 + 0.3 * f, -0.12 - 0.2 * f, 1], [0, -1, 0]], rightCurl: 0.12 + 0.2 * f };
  const outside = new Builder();
  // What passes outside: poles.
  for (let i = 0; i < 12; i++) { const z = ((((i * 21 + 13 * time * 1.0) % 252) + 252) % 252) - 126; outside.box([5.5, 1.5, z], [0.2, 9, 0.2], "#2B2C33"); }
  const bump: V = [0.006 * Math.sin(time * 23) + 0.02 * hit, 0.007 * Math.sin(time * 31) + 0.035 * hit, 0];
  return (
    <Shot time={time} light={inside} area={3.2} middle={[0, 1, -0.4]} water={-3} dim={1 - motionAt(time, { from: 0, to: 1, at: end - 0.4, duration: 0.14, ease: "linear" })}
      lens={{ eye: add([0.02 + 0.03 * time, 1.4, 1.42 - 0.07 * time], bump), look: add([1.0, 1.02 + 0.05 * up, -0.2], [bump[0] * 0.4, bump[1] * 0.4, 0]), fov: 47 - 1.4 * time, focus: 1.55, blur: 0.24 }}>
      <Water height={-3} />
      <mesh geometry={far} position={[0, -2, 0]} rotation={[0, -1.25, 0]} material={surface("far", { painted: true, grain: 14, stain: 0.3, bump: 0, double: true })} />
      <mesh geometry={outside.build()} material={surface("passing", { painted: true, bump: 0, stain: 0.1 })} />
      <mesh geometry={carriage} material={surface("carriage", { painted: true, rough: 0.55, grain: 0.03, stain: 0.3, bump: 0.06, double: true })} castShadow receiveShadow />
      {RIDERS.map(({ at, turn, dress, shirt, nod, seed }) => <Person key={seed} at={[at[0], at[1], at[2]]} turn={Math.PI + turn} cell={0.016} dress={dress} cloth={{ shirt, trousers: "#3C3A37" }} rest={SIT} pose={{ ...SIT, chest: [0, 0.2 + 0.05 * hit, sway + 0.05 * hit], head: [0, nod + 0.05 * life(time, seed) + 0.12 * hit, 0.1 + sway * 2 + 0.08 * hit] }} />)}
      <Person at={[0.92, 0, 0.13]} turn={Math.PI} cell={0.0085} soot={0.85} dress={{ sleeve: "long" }} rest={{ ...SIT, rightHand: [-0.36, 0.9, 0.3] }} pose={he} />
    </Shot>
  );
};
const vec = (time: number, keys: readonly (readonly [number, V])[]) => act(time, keys) as unknown as V;

/** The hook: a train in the first light, and a man who goes home. */
export const Train = () => {
  const { time, duration } = useClock();
  const [then, train, nagasaki] = [useCue("Then"), useCue("train"), useCue("Nagasaki")];
  const cut = then - 0.05;
  return (
    <>
      {time < cut ? <Steam time={time} /> : <Inside time={time - cut} jolt={train - cut + 0.12} lifts={nagasaki - cut} end={duration - cut} />}
      <Mark at={0.4} until={nagasaki - 0.1} />
      <Note at={nagasaki - 0.02} until={duration - 0.02} size={132} top={300} quick>Nagasaki</Note>
      <Spoken />
    </>
  );
};
