import { createRandom, filmLights, motionAt, useClock, useCue } from "@motionstudio/engine";
import { useMemo } from "react";
import { coach, track } from "../film/rail";
import { following, Street, walker } from "../film/Street";
import { FALLS, PLACE } from "./Hiroshima";
import { Note, Spoken } from "./Words";
import { act, Builder, column, Crowd, DROP_REST, frameOf, getUp, life, mix, noise, Person, REST, Shot, surface, type Kind, type Light, type Pose, type Puff, type Someone, type V } from "../film/short";

/** Morning, but the sun is only a dull disc behind dust and smoke. */
const dusk: Light = filmLights.gloom;
const ashColors = ["#8D8880", "#6F6B66", "#A8A299"] as const;
/** Ash that sinks slowly around the lens. Always the same flakes, so nothing jumps. */
export const Ash = ({ time, around, count = 420, wide = 5, fall = 0.32 }: { time: number; around: V; count?: number; wide?: number; fall?: number }) => {
  const b = new Builder();
  const dice = useMemo(() => { const { range } = createRandom("ash"); return Array.from({ length: count }, (_, i) => [0, 1, 2, 3].map((k) => range(`${i}-${k}`, 0, 1)) as [number, number, number, number]); }, [count]);
  dice.forEach(([a, c, d, e], i) => {
    const wrap = (v: number, size: number) => ((v % size) + size) % size;
    const o: V = [around[0] - wide + 2 * wide * a + 0.25 * Math.sin(time * 0.7 + i), wrap(5.5 * c - (fall + 0.2 * e) * time, 5.5) - 0.05, around[2] - 1.9 - 9 * d + 0.2 * Math.sin(time * 0.5 + i * 2)];
    const s = 0.004 + 0.011 * e * e, t = frameOf(i + time * (0.5 + e), i * 2 + time * 1.3, i);
    b.quad([o[0] - t.r[0] * s, o[1] - t.r[1] * s, o[2] - t.r[2] * s], [o[0] + t.f[0] * s, o[1] + t.f[1] * s, o[2] + t.f[2] * s], [o[0] + t.r[0] * s, o[1] + t.r[1] * s, o[2] + t.r[2] * s], [o[0] - t.f[0] * s * 0.7, o[1] - t.f[1] * s, o[2] - t.f[2] * s], ashColors[i % 3] ?? "#8D8880");
  });
  return <mesh geometry={b.build()} material={surface("ash", { painted: true, stain: 0, bump: 0, soft: 1, double: true })} frustumCulled={false} />;
};

const HELPER: Pose = { ...REST, hips: [0, 0.8, 0], pelvis: [0, 0.25, 0], chest: [0, 0.5, 0], head: [0, 0.4, 0], leftArm: undefined, rightArm: undefined, leftHand: [0.12, 0.72, 0.52], rightHand: [-0.12, 0.8, 0.5], leftFingers: [[-0.2, -0.3, 1], [-0.5, 0, 0]], rightFingers: [[0.2, -0.3, 1], [0.5, 0, 0]] };
/** Shot 4: the same street in the same view. He gets up, and hears almost nothing. */
const Alive = ({ time, cut }: { time: number; cut: number }) => {
  const wide = time >= cut;
  const near = motionAt(time, { from: 0, to: 1, at: 0.45, duration: 3.0, ease: "move" });
  const start = following(9, 0), t = time - cut;
  const lens = wide
    ? { eye: [0.9, 2.5 + 0.35 * t, 5.2 + 0.9 * t] as V, look: [0.1, 3.0, -14] as V, fov: 44, focus: 14, blur: 0.12 }
    : { ...start, eye: mix(start.eye, [0.5, 0.82 + 0.012 * life(time, 2), 0.35], near), look: mix(start.look, [-2.0, 0.95, -5], near), fov: 51 - 11 * near, focus: 4.4 - 0.7 * near };
  const smoke: Puff[] = [
    ...column(time + 40, { from: [-30, 0, -150], rise: [2.2, 5.2, 0], every: 0.55, life: 17, size: [14, 34], much: 0.8, light: "#7D6C5C", dark: "#2B2521", seed: 3, wild: 0.34 }),
    ...column(time + 40, { from: [34, 0, -165], rise: [1.6, 6, 0], every: 0.6, life: 17, size: [15, 38], much: 0.8, light: "#776656", dark: "#292420", seed: 8, wild: 0.36 }),
    ...column(time + 30, { from: [6, 2, -120], rise: [1.8, 3.2, 0], every: 0.5, life: 12, size: [12, 26], much: 0.5, light: "#94826E", dark: "#443B33", seed: 5, wild: 0.6 }),
    ...column(time + 30, { from: [-9, 1.5, -36], rise: [0.7, 1.5, 0.1], every: 0.45, life: 8, size: [0.9, 4.2], much: 0.42, light: "#8E8071", dark: "#4A4038", seed: 11 }),
    ...column(time + 30, { from: [12, 1.5, -44], rise: [0.7, 1.8, 0.1], every: 0.45, life: 8, size: [1, 5], much: 0.42, light: "#8E8071", dark: "#4A4038", seed: 17 }),
  ];
  return (
    <Shot time={time} light={dusk} area={20} middle={[0, 0, -11]} smoke={smoke} lens={lens} dust={{ color: "#B9A88C", much: 1 - motionAt(time, { from: 0, to: 1, at: 0, duration: 0.3, ease: "linear" }) }}>
      <Street town="ruin" time={time} />
      <Ash time={time} around={lens.eye} />
      {wide
        ? <Person at={[-0.35, 0, -8.6]} turn={Math.PI - 0.1} cell={0.014} soot={0.85} dress={{ sleeve: "long" }} rest={REST} pose={{ ...REST, hips: [0.02 + 0.006 * life(time, 1), 0.845, 0], pelvis: [0, 0.05, 0.03], chest: [0, 0.16 + 0.012 * life(time, 3), -0.03], head: [act(t, [[0, 0], [1.3, 0.2]]), 0.0, 0.03], leftArm: [0.05, 0.1, 0.2], rightArm: [0.02, 0.12, 0.25] }} />
        : <Person at={PLACE} turn={FALLS} cell={0.009} soot={0.85} dress={{ sleeve: "long" }} rest={DROP_REST} pose={getUp(time - 0.12)} />}
      {/* Two others, far off. One helps the other up. */}
      <Person at={[1.4, 0, -21]} turn={-1.35} cell={0.02} soot={0.8} dress={{ sleeve: "long" }} rest={HELPER} pose={{ ...HELPER, chest: [0, 0.5 - 0.1 * Math.sin(time * 0.6), 0], hips: [0, 0.8, -0.02 * Math.sin(time * 0.6)] }} />
      <Person at={[0.45, 0, -21.05]} turn={1.45} cell={0.02} soot={0.8} dress={{ sleeve: "long", woman: true }} cloth={{ shirt: "#9A958A", trousers: "#5B5560" }} pose={{ hips: [0, 0.42, 0], pelvis: [0, 0.1, 0], chest: [0, 0.3, 0], head: [0, 0.1, 0], leftFoot: [0.1, 0.1, -0.34], rightFoot: [-0.12, 0.075, 0.3], leftTip: 1.2, leftHand: [0.12, 0.76, 0.42], rightHand: [-0.12, 0.7, 0.42] }} />
    </Shot>
  );
};

const overcast: Light = filmLights.overcast;
/** Height of the platform above the rails, and where the open door of the coach is. */
const DECK = 0.98, DOOR = -0.4;
const usePlatform = () => useMemo(() => {
  const b = new Builder();
  const dice = createRandom("platform");
  b.box([-4.2, DECK - 0.5, 0], [5.2, 1, 60], "#8D8577").box([-1.68, DECK - 0.03, 0], [0.34, 0.1, 60], "#A29B8C");
  for (let i = 0; i < 260; i++) { const s = dice.range(`s${i}`, 0.02, 0.09); b.box([dice.range(`x${i}`, -6.6, -1.9), DECK + s * 0.2, dice.range(`z${i}`, -14, 9)], i % 4 ? [s, s * 0.4, s] : [s * 0.6, 0.02, s * 7], i % 4 ? "#6E675B" : "#5A4A3A", frameOf(i, 0, 0.2)); }
  // Wooden roof on posts. Half of its boards are gone.
  for (let i = 0; i < 9; i++) { const z = 8 - i * 3.4, lean = 0.05 * Math.sin(i * 2.3); b.place([-4.4, DECK, z], 0, lean * 0.5, lean).box([-2.1, 1.75, 0], [0.17, 3.5, 0.17], "#5D4C3D").beam([-2.1, 2.5, 0], [-0.9, 3.45, 0], 0.1, 0.1, "#5D4C3D").box([0, 3.5, 0], [4.4, 0.16, 0.14], "#5D4C3D"); }
  b.place([0, 0, 0]);
  for (let i = 0; i < 90; i++) if (noise(i * 0.21, 3, 1) > 0.46) b.box([-4.4, DECK + 3.66 + 0.03 * noise(i, 1, 1), 9 - i * 0.31], [4.7, 0.03, 0.29], "#6B5B4B", frameOf(0, 0.05 * (noise(i, 5, 5) - 0.5)), 0.6 + 0.7 * noise(i * 1.7, 2, 2));
  for (const x of [-6.2, -4.4, -2.7]) b.box([x, DECK + 3.58, -4], [0.1, 0.1, 27], "#54443A");
  track(b, -40, 30);
  const c = new Builder();
  coach(c, DOOR - (17 / 2 - 0.9), true); coach(c, DOOR - (17 / 2 - 0.9) + 17.4, false);
  return { place: b.build(), train: c.build() };
}, []);
const WAIT: Pose = { hips: [0, 0.855, 0], pelvis: [0, 0.03, 0], chest: [0, 0.12, 0], head: [0, 0.15, 0], leftFoot: [0.1, 0.075, 0], rightFoot: [-0.1, 0.075, 0], leftArm: [0.05, 0.12, 0.25], rightArm: [0.03, 0.12, 0.25] };
const WAITING: Kind[] = [
  { pose: WAIT, dress: { sleeve: "long" }, cloth: { shirt: "#5F5B52", trousers: "#45423B" } }, { pose: { ...WAIT, head: [0.3, 0.3, 0] }, dress: { woman: true, sleeve: "long" }, cloth: { shirt: "#55565C", trousers: "#423E46" } },
  { pose: { ...WAIT, head: [-0.2, 0.05, 0] }, dress: { cap: true, sleeve: "long", girth: 1.05 }, cloth: { shirt: "#6A6557", trousers: "#4A463C" } }, { pose: { ...WAIT, chest: [0, 0.35, 0], head: [0, 0.3, 0] }, dress: { old: true, sleeve: "long", jacket: true }, cloth: { shirt: "#4E4C47", hair: "#8E8B84" } },
];
const crowdOf = (seed: string, count: number, ok: (x: number, z: number) => boolean): Someone[] => {
  const { range, int } = createRandom(seed);
  const list: Someone[] = [];
  for (let i = 0; i < 900 && list.length < count; i++) {
    const [x, z] = [range(`x${i}`, -6.2, -2.0), range(`z${i}`, -13, 5)];
    if (!ok(x, z) || list.some((p) => Math.hypot(p.at[0] - x, p.at[2] - z) < 0.55)) continue;
    list.push({ at: [x, DECK, z], turn: Math.PI / 2 + range(`t${i}`, -0.7, 0.7), kind: int(`k${i}`, 0, 3), size: range(`s${i}`, 0.9, 1.04) });
  }
  return list;
};
const steam = (time: number, much: number): Puff[] => [
  ...column(time + 20, { from: [-1.2, 0.5, -5.5], rise: [-0.6, 0.9, 0.5], every: 0.22, life: 3.4, size: [0.35, 1.7], much: 0.4 * much, light: "#EDEAE2", dark: "#8E8F90", seed: 2 }),
  ...column(time + 20, { from: [-1.3, 0.4, 2.4], rise: [-0.5, 0.8, -0.3], every: 0.25, life: 3.0, size: [0.3, 1.4], much: 0.36 * much, light: "#EDEAE2", dark: "#8E8F90", seed: 6 }),
];

/** Shot 5: he finds the train. Nobody says anything. */
const Platform = ({ time }: { time: number }) => {
  const { place, train } = usePlatform();
  const people = useMemo(() => crowdOf("waiting", 46, (x, z) => !(z > -1.6 && x < -3.0) && !(x > -3.4 && Math.abs(z - DOOR) < 0.95) && z < 1.6), []);
  const walk = walker(time, 0, 0, 1, { step: 0.5, speed: 0.72, start: 0.3, lean: 0.12, arms: 0.7 });
  const [from, to]: [V, V] = [[-4.5, DECK, 1.0], [-2.1, DECK, DOOR + 0.2]];
  const way = Math.atan2(to[0] - from[0], to[2] - from[2]), gone = 0.72 * time;
  return (
    <Shot time={time} light={overcast} area={11} middle={[-3, 1, -2]} smoke={steam(time, 1)} lens={{ eye: [-6.0 + 0.3 * time, DECK + 1.36 + 0.012 * life(time, 2), 4.6 - 0.22 * time], look: [-2.6 + 0.2 * time, DECK + 1.12, -1.6], fov: 38, focus: 3.9, blur: 0.24 }}>
      <mesh geometry={place} material={surface("platform", { painted: true, grain: 0.04, stain: 0.32, bump: 0.12, double: true, soot: 0.4 })} castShadow receiveShadow />
      <mesh geometry={train} material={surface("coach", { painted: true, grain: 0.03, stain: 0.25, bump: 0.08, double: true, soot: 0.3 })} castShadow receiveShadow />
      <pointLight position={[0, 3.0, DOOR]} color="#FFC47C" intensity={13} distance={7} decay={1.6} /><pointLight position={[0, 3.0, -5]} color="#FFC47C" intensity={13} distance={7} decay={1.6} />
      <Crowd people={people} kinds={WAITING} time={time} cell={0.02} />
      <Person at={[from[0] + Math.sin(way) * gone, DECK, from[2] + Math.cos(way) * gone]} turn={way} rest={REST} cell={0.0085} soot={0.85} dress={{ sleeve: "long" }} pose={{ ...walk.pose, head: [0, 0.02 - 0.05 * Math.min(1, time), 0] }} />
      <Person at={[-1.0, DECK + 0.18, DOOR]} turn={-Math.PI / 2 + 0.2} cell={0.013} dress={{ sleeve: "long" }} cloth={{ shirt: "#6C675C" }} pose={{ ...WAIT, chest: [0.1, 0.3, 0], rightArm: undefined, rightHand: [-0.2, 1.0, 0.42], rightFingers: [[0, -0.2, 1], [0.6, 0.6, 0]] }} />
    </Shot>
  );
};

const GRIP: V = [-1.62, DECK + 1.14, DOOR];
/** Two people, seen from the side: hands up close do not hold. One hand comes down from the coach, one comes up from the platform. They meet and hold. */
const Hands = ({ time, end }: { time: number; end: number }) => {
  const { place, train } = usePlatform();
  const meet = 0.36, near = act(time, [[0, 0.24], [meet, 0], [9, 0]]), pull = act(time, [[meet + 0.12, 0], [end, 1]]);
  const hold = act(time, [[meet - 0.1, 0.16], [meet + 0.14, 0.62], [9, 0.62]]);
  const at: V = [GRIP[0] + 0.05 * pull, GRIP[1] + 0.05 * pull + 0.004 * life(time * 2, 1), GRIP[2]];
  // Both arms lie on one line, from below on the left to above on the right. The palms look at each other.
  const line: V = [0.86, 0.5, 0], side: V = [0.32, -0.55, 0.77];
  const his: V = [at[0] - line[0] * (0.093 + near) + side[0] * -0.011, at[1] - line[1] * (0.093 + near) + side[1] * -0.011, at[2] + side[2] * -0.011];
  const other: V = [at[0] + line[0] * (0.093 + near * 0.8) + side[0] * 0.011, at[1] + line[1] * (0.093 + near * 0.8) + side[1] * 0.011, at[2] + side[2] * 0.011];
  // Into the space of each figure: he looks along +x, the other along -x.
  const [me, them]: [V, V] = [[at[0] - 0.62, DECK, DOOR + 0.16], [at[0] + 0.6, DECK + 0.18, DOOR - 0.2]];
  const mine = (p: V, o: V, turn: 1 | -1): V => { const q: V = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; return turn > 0 ? [-q[2], q[1], q[0]] : [q[2], q[1], -q[0]]; };
  const zero: V = [0, 0, 0], back: V = [-line[0], -line[1], 0], away: V = [-side[0], -side[1], -side[2]];
  return (
    <Shot time={time} light={overcast} area={7} middle={[-2, 1.5, 0]} lens={{ eye: [at[0] - 1.0 + 0.05 * time, DECK + 1.25, at[2] + 3.3 - 0.12 * time], look: [at[0] - 0.05, DECK + 1.12, at[2]], fov: 36, focus: 3.4, blur: 0.2 }}
      smoke={steam(time + 1.6, 0.35)} dust={{ color: "#D9D7D0", much: motionAt(time, { from: 0, to: 1, at: end - 0.36, duration: 0.28, ease: "linear" }) }}>
      <mesh geometry={place} material={surface("platform", { painted: true, grain: 0.04, stain: 0.32, bump: 0.12, double: true, soot: 0.4 })} castShadow receiveShadow />
      <mesh geometry={train} material={surface("coach", { painted: true, grain: 0.03, stain: 0.25, bump: 0.08, double: true, soot: 0.3 })} castShadow receiveShadow />
      <pointLight position={[-0.4, 3.0, DOOR]} color="#FFC47C" intensity={10} distance={7} decay={1.6} />
      <Person at={me} turn={Math.PI / 2} cell={0.0065} soot={0.85} dress={{ sleeve: "long" }}
        rest={{ ...WAIT, leftArm: undefined, leftHand: [0.2, 1.05, 0.42], leftElbow: [0.7, -1, -0.2], leftFingers: [mine(line, zero, 1), mine(side, zero, 1)], leftCurl: 0.3 }}
        pose={{ ...WAIT, leftArm: undefined, leftHand: mine(his, me, 1), leftElbow: [0.7, -1, -0.2], leftFingers: [mine(line, zero, 1), mine(side, zero, 1)], leftCurl: hold }} />
      <Person at={them} turn={-Math.PI / 2} cell={0.0065} dress={{ sleeve: "long" }} cloth={{ shirt: "#7B7466", skin: "#B08B70" }} soot={0.25}
        rest={{ ...WAIT, chest: [0, 0.35, 0], leftArm: undefined, leftHand: [0.2, 1.0, 0.42], leftElbow: [0.8, 0.2, -0.6], leftFingers: [mine(back, zero, -1), mine(away, zero, -1)], leftCurl: 0.3 }}
        pose={{ ...WAIT, chest: [0, 0.4 - 0.08 * pull, 0], leftArm: undefined, leftHand: mine(other, them, -1), leftElbow: [0.8, 0.2, -0.6], leftFingers: [mine(back, zero, -1), mine(away, zero, -1)], leftCurl: hold }} />
    </Shot>
  );
};

/** The same place some minutes later, and the day after. */
export const After = () => {
  const { time, duration } = useClock();
  const c = { three: useCue("Three"), most: useCue("Most"), next: useCue("The next"), finds: useCue("finds") };
  const cut = { wide: c.most - 0.08, platform: c.next - 0.08, hands: c.finds - 0.22 };
  return (
    <>
      {time < cut.platform ? <Alive time={time} cut={cut.wide} /> : time < cut.hands ? <Platform time={time - cut.platform} /> : <Hands time={time - cut.hands} end={duration - cut.hands} />}
      <Note at={c.three} until={c.most - 0.5} size={120}>3 km</Note>
      <Note at={c.most - 0.42} until={cut.platform + 0.02} size={76}>About 140,000<div style={{ fontSize: 42, fontWeight: 600, letterSpacing: 0, marginTop: 6 }}>people had died by the end of 1945</div></Note>
      <Note at={cut.platform + 0.08} until={duration - 0.45} size={76}>7 August</Note>
      <Spoken />
    </>
  );
};
