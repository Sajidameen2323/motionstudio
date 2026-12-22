import { motionAt, useClock, useCue } from "@motionstudio/engine";
import { useMemo } from "react";
import { following, MORNING, RIDE, Street, Streetcar, Sweeper, walker } from "../film/Street";
import { FLASH_ONE } from "../timing";
import { Note, Spoken } from "./Words";
import { act, Builder, drop, DROP_REST, frameOf, life, mix, noise, Person, REST, Shot, surface, type Light, type Pose, type Puff, type V } from "../film/short";

const WALK = 1.12;
/** Shot 2: he walks to work, and looks after the streetcar. */
const Morning = ({ time }: { time: number }) => {
  const he = walker(time, -0.32, -0.9, 1, { step: 0.585, speed: WALK, start: 0.12, bag: true });
  // The streetcar comes from behind. The head goes first, the shoulders follow, and he looks after it as it leaves.
  const look = act(time, [[0.95, 0], [1.5, -0.98], [2.3, -1.02], [3.6, -0.72], [4.6, -0.42], [5.6, -0.34]]), body = act(time, [[1.15, 0], [2.05, -0.36], [3.3, -0.32], [4.9, -0.12], [5.6, -0.1]]);
  const him: Pose = { ...he.pose, head: [he.pose.head[0] + look, he.pose.head[1] - 0.07 * Math.min(1, -look), 0.04 * look], chest: [he.pose.chest[0] + body, he.pose.chest[1], he.pose.chest[2]] };
  const woman = walker(time, 0.7, -21.5, -1, { step: 0.47, speed: 0.95, start: 0.55, arms: 0.9, lift: 0.8, sway: 1.2, lean: 0.04, apart: 0.045 });
  const man = walker(time, -0.3, -11.6, 1, { step: 0.66, speed: 1.02, start: 0.37, arms: 1.15, lift: 1.25, sway: 1.3, lean: 0.09, apart: 0.075 });
  const far = walker(time, -1.5, -27, 1, { step: 0.6, speed: 1.3, start: 0.8 }), two = walker(time, 0.9, -33, -1, { step: 0.58, speed: 1.1, start: 0.3 }), three = walker(time, 1.35, -33.4, -1, { step: 0.5, speed: 1.1, start: 0.1 });
  const middle = 5.2 - RIDE * time + 6.19, ahead = WALK * time, aside = act(time, [[0.8, 0], [2.3, 0.7], [3.9, 0.7], [5.6, 0.2]]);
  return (
    <Shot time={time} light={MORNING} area={22} middle={[0, 0, -12]} rush={{ low: [1.2, 0.2, middle - 6.4], high: [3.8, 6, middle + 6.4], by: [0, 0, (-RIDE + WALK) / 60] }} lens={following(time, ahead, aside)}>
      <Street town="hiroshima" time={time} ahead={ahead} />
      <Streetcar middle={middle} rolled={RIDE * time} time={time} />
      <Person {...he} pose={him} dress={{ bag: true, cap: true }} cell={0.0085} />
      <Person {...woman} size={0.94} dress={{ woman: true, sleeve: "long" }} cloth={{ shirt: "#A8A699", trousers: "#655E60" }} cell={0.015} />
      <Person {...man} size={1.03} dress={{ hat: true, girth: 1.12 }} cloth={{ shirt: "#D6CEBA", trousers: "#8A806C", cap: "#CDBE96" }} cell={0.013} />
      <Person {...far} dress={{ cap: true }} cloth={{ shirt: "#B9B29C", trousers: "#55524A" }} cell={0.02} />
      <Person {...two} dress={{ hat: true }} cloth={{ shirt: "#CFC7B2", trousers: "#6E6858" }} cell={0.02} />
      <Person {...three} size={0.95} dress={{ woman: true, sleeve: "long" }} cloth={{ shirt: "#8D8A92", trousers: "#5C5550" }} cell={0.02} />
      <Sweeper at={[-2.2, 0.03, -14.6]} turn={0.9} time={time} />
    </Shot>
  );
};

const lampLight: Light = {
  sun: [-5, 7.5, -4], color: "#FFE9C8", power: 6, above: "#8FA3B4", below: "#5A4632", fill: 2.2, horizon: "#B9C2C2", zenith: "#A9C8DE", halo: "#000000", haze: "#DDE6E6", thick: 0.001, thin: 0.01, beams: 0.03, air: 4,
  exposure: 0.7, shade: "#7C909C", shine: "#FFF0D6", colour: 0.92, contrast: 0.42,
};
const TABLE = 0.86;
const useDesk = () => useMemo(() => {
  const Y = TABLE;
  const b = new Builder();
  for (let i = 0; i < 6; i++) b.box([0, 0.83, -0.77 + i * 0.2], [2.4, 0.04, 0.196], "#7A5A3E", frameOf(0), 0.8 + 0.3 * noise(i * 3.3, 1, 2));
  for (let i = 0; i < 40; i++) b.box([-4 + i * 0.2, -0.03, -1], [0.194, 0.06, 7], "#5E4431", frameOf(0), 0.7 + 0.4 * noise(i * 2.1, 4, 2));
  for (const x of [-1.1, 1.1]) for (const z of [-0.7, 0.2]) b.box([x, 0.4, z], [0.08, 0.82, 0.08], "#3C2C21");
  b.box([0, Y - 0.004, -0.13], [1.5, 0.004, 0.86], "#DAD2BC");
  const hull = (t: number, s: number): V => [-0.62 + t * 1.24, Y - 0.0015, -0.09 + s * 0.2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 3.2)), 0.6)];
  for (const s of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) for (let i = 0; i < 60; i++) b.beam(hull(i / 60, s), hull((i + 1) / 60, s), Math.abs(s) === 1 ? 0.0024 : 0.0011, 0.0004, "#3B4E5A");
  for (let i = 1; i < 26; i++) b.beam(hull(i / 26, -1), hull(i / 26, 1), 0.001, 0.0004, "#51626C");
  for (let i = 0; i < 40; i++) { const at = (t: number): V => [-0.62 + t * 1.24, Y - 0.0015, 0.24 - 0.07 * Math.pow(Math.abs(2 * t - 1), 4)]; b.beam(at(i / 40), at((i + 1) / 40), 0.002, 0.0004, "#3B4E5A"); }
  b.beam([-0.62, Y - 0.0015, 0.17], [0.62, Y - 0.0015, 0.17], 0.0014, 0.0004, "#3B4E5A");
  const p = new Builder();
  p.tube([[0, 0.012, 0], [0, 0.165, 0]], 0.0042, "#8E3B2C", 6).tube([[0, 0.0, 0], [0, 0.004, 0]], 0.0009, "#222222", 6);
  for (let i = 0; i < 6; i++) p.tube([[0, 0.003 + i * 0.0016, 0], [0, 0.0046 + i * 0.0016, 0]], 0.0011 + i * 0.0006, "#D9B98A", 8);
  const r = new Builder();
  r.beam([-0.24, Y + 0.003, -0.022], [0.3, Y + 0.003, -0.124], 0.036, 0.004, "#B99560");
  for (let i = 0; i < 50; i++) r.beam(mix([-0.23, Y + 0.0055, -0.0085], [0.29, Y + 0.0055, -0.1065], i / 50), mix([-0.231, Y + 0.0055, -0.0155 + (i % 5 ? 0 : -0.004)], [0.289, Y + 0.0055, -0.1135 + (i % 5 ? 0 : -0.004)], i / 50), 0.0008, 0.0004, "#4A3A28");
  return { desk: b.build(), pencil: p.build(), ruler: r.build() };
}, []);
/** Who he is, seen over his shoulder: a line along a ruler on the plan of a ship. */
const Draws = ({ time }: { time: number }) => {
  const Y = TABLE;
  const { desk, pencil, ruler } = useDesk();
  const run = act(time, [[0.05, 0], [1.05, 1], [1.4, 1.0], [1.8, 1.02]]);
  const tip: V = [-0.05 + 0.17 * run, Y + 0.002, -0.0177 - 0.0321 * run];
  const line = useMemo(() => { const b = new Builder(); b.beam([-0.05, Y - 0.001, -0.0177], [tip[0], Y - 0.001, tip[2]], 0.0016, 0.0004, "#23282C"); return b.build(); }, [Y, tip[0], tip[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  // He stands on the near side of the table and faces away from the lens, so left is left.
  const [ox, oz] = [0, 0.55];
  const pose: Pose = {
    hips: [0, 0.83, 0.05], pelvis: [0, 0.1, 0], chest: [0.04, 0.44, 0], head: [0.05, 0.6, 0],
    rightHand: [-(tip[0] - ox) - 0.055, Y + 0.052, oz - tip[2] - 0.085], rightElbow: [-1, 0.1, -0.5], rightFingers: [[0.45, -0.32, 1], [0.8, -0.6, 0]], rightCurl: 0.62,
    leftHand: [0.23, Y + 0.035, 0.47], leftElbow: [1, 0.1, -0.5], leftFingers: [[-0.45, -0.1, 1], [0, -1, 0]], leftCurl: 0.05, leftFoot: [0.1, 0.075, 0], rightFoot: [-0.1, 0.075, 0],
  };
  return (
    <Shot time={time} light={lampLight} area={3.4} middle={[0, 0.7, 0]} lens={{ eye: [1.15 - 0.1 * time, 2.12, 2.0], look: [0.0, Y + 0.24, 0.1], fov: 38, focus: 2.2, blur: 0.25 }}>
      <mesh geometry={desk} material={surface("plan", { painted: true, grain: 0.01, stain: 0.12, bump: 0.05, double: true })} receiveShadow castShadow />
      <mesh geometry={ruler} material={surface("ruler", { painted: true, rough: 0.5, bump: 0 })} castShadow receiveShadow />
      <mesh geometry={line} material={surface("line", { painted: true, stain: 0, bump: 0 })} />
      <mesh geometry={pencil} position={[...tip]} rotation={[0.3, 0, -0.1]} material={surface("pencil", { painted: true, rough: 0.45, bump: 0, hold: "self" })} castShadow />
      <Person at={[ox, 0, oz]} turn={Math.PI} cell={0.0068} rest={{ ...pose, rightHand: [-0.06, Y + 0.052, 0.45] }} pose={pose} />
    </Shot>
  );
};

/** Shot 2, seen from the side: he in half shade, the street passing behind him. */
const Side = ({ time }: { time: number }) => {
  const he = walker(time + 1.3, -0.32, -4.2, 1, { step: 0.585, speed: WALK, start: 0.3, bag: true });
  const z = he.at[2];
  return (
    <Shot time={time} light={MORNING} area={14} middle={[0, 0, -7]} lens={{ eye: [4.6, 1.42 + 0.01 * life(time, 2), z - 1.5], look: [-0.32, 1.28, z + 0.06], fov: 24, focus: 5.15, blur: 0.5 }}>
      <Street town="hiroshima" time={time + 9} ahead={-z} />
      <Person {...he} pose={{ ...he.pose, head: [he.pose.head[0] + 0.1, 0.05, 0] }} dress={{ bag: true, cap: true }} cell={0.0085} />
      <Sweeper at={[-2.3, 0.03, -8.4]} turn={0.4} time={time} />
    </Shot>
  );
};

/** Where he stands at 8:15, and which way he will fall. */
export const PLACE: V = [-0.5, 0, -1.5];
export const FALLS = Math.PI + 0.16;
const SHADE: Pose = {
  ...REST, hips: [0.01, 0.855, 0], pelvis: [0, 0.02, 0], chest: [-0.1, -0.08, 0.02], head: [-0.12, -0.42, 0.03], leftArm: undefined, rightArm: undefined, rightHand: [-0.13, 1.585, 0.2], rightElbow: [-1, -0.25, 0.25], rightFingers: [[0.95, 0.3, 0.12], [-0.05, -0.8, -0.5]], rightCurl: 0.08,
  leftHand: [0.27, 0.8, 0.06], leftElbow: [0.3, -0.3, -1], leftFingers: [[0, -1, 0.15], [-1, 0, 0]], leftCurl: 0.3, leftFoot: [0.11, 0.075, 0.12], rightFoot: [-0.105, 0.075, -0.1],
};

/** Shot 3: he stops, close and from below. Nobody else has noticed. */
const Stops = ({ time, looks }: { time: number; looks: number }) => {
  const stop = 0.72;
  const gait = { step: 0.56, speed: 1.0, start: 0.02, bag: true };
  const t = time < stop ? time : stop + 0.12 * (1 - Math.exp(-(time - stop) * 8)); // the last step runs out
  const he = walker(t, PLACE[0], PLACE[2] + gait.speed * (stop + 0.12), 1, gait);
  const up = act(time, [[looks - 0.7, 0], [looks - 0.12, 1], [looks + 2, 1]]), hand = act(time, [[looks - 0.5, 0], [looks + 0.02, 1], [looks + 2, 1]]);
  const arm = mix([-0.28, 0.82, 0.12], [-0.13, 1.585, 0.2], hand);
  const lifted: V = [arm[0] - 0.12 * Math.sin(Math.PI * hand), arm[1], arm[2] + 0.12 * Math.sin(Math.PI * hand)];
  const raised: Pose = { rightArm: undefined, rightHand: lifted, rightElbow: [-1, -0.4, -0.3 + 0.4 * hand], rightFingers: [mix([0.05, -1, 0.2], [0.95, 0.3, 0.12], hand), mix([1, 0, 0], [-0.05, -0.8, -0.5], hand)], rightCurl: 0.13 };
  const pose: Pose = { ...he.pose, chest: [he.pose.chest[0] - 0.08 * up, he.pose.chest[1] - 0.12 * up, 0], head: [he.pose.head[0] - 0.12 * up, he.pose.head[1] - 0.4 * up, 0], ...(hand > 0 ? raised : {}) };
  const other = walker(time, 1.0, -13, 1, { step: 0.62, speed: 1.15, start: 0.4 });
  return (
    <Shot time={time} light={MORNING} area={16} middle={[0, 0, -8]} lens={{ eye: [PLACE[0] + 0.62 + 0.02 * time, 0.82 + 0.01 * life(time, 3), PLACE[2] + 2.15 - 0.12 * time + 1.05 * act(time, [[0, 1], [stop + 0.25, 0]])], look: [PLACE[0] - 0.02, 1.62 + 0.12 * up, PLACE[2] - 1.4], fov: 42, focus: 2.35, blur: 0.3 }}>
      <Street town="hiroshima" time={time + 12} ahead={2} />
      <Person {...he} pose={pose} rest={REST} dress={{ bag: true, cap: true }} cell={0.0085} />
      <Person {...other} dress={{ hat: true, girth: 1.1 }} cloth={{ shirt: "#D6CEBA", trousers: "#8A806C", cap: "#CDBE96" }} cell={0.015} />
      <Sweeper at={[-2.2, 0.03, -14.6]} turn={0.9} time={time} />
    </Shot>
  );
};

/** What he sees: a very large sky, and one very small point of light. */
const Sky = ({ time, light }: { time: number; light: number }) => {
  const s = 4.2 * (0.34 + 0.1 * Math.sin(time * 21));
  const flash = motionAt(time, { from: 0, to: 1, at: light, duration: 0.13, ease: "linear" });
  return (
    <Shot time={time} light={{ ...MORNING, zenith: "#4C82B2", clouds: 0.55 }} area={16} middle={[0, 0, -8]} flash={flash} lens={{ eye: [-0.8, 1.62, -1.6], look: [-0.8 + 0.03 * life(time, 2), 7.6, -11], fov: 50, focus: 30, blur: 0.12 }}>
      <Street town="hiroshima" time={time + 14} ahead={2} />
      <mesh position={[34 - 10 * time, 226, -330]} scale={s}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color={[9, 9, 9]} /></mesh>
    </Shot>
  );
};

/** The light, and after it the pressure wave: dust that runs towards us along the street. Same view as the walk, and as the ash that follows. */
const White = ({ time, wave, end }: { time: number; wave: number; end: number }) => {
  const flash = act(time, [[0.0, 1], [0.13, 1], [0.42, 0.12], [0.8, 0]]);
  const fade = motionAt(time, { from: 0, to: 1, at: 0.15, duration: wave, ease: "linear" });
  const t = time - wave, gale = t < 0 ? 0 : Math.min(1, t * 7);
  const light: Light = { ...MORNING, sun: [-1.6, 3.4, -9], color: "#FFF6E6", power: 15 - 6 * fade, fill: 3.4, above: "#DCE2E4", exposure: 1.12 - 0.26 * fade, colour: 0.6 + 0.1 * fade, horizon: "#FFF4DC", zenith: "#C9C6B8", halo: "#C9A26A", haze: "#EADFC8", thick: 0.006, contrast: 0.55 };
  const smoke: Puff[] = [];
  const bits = new Builder();
  if (t > 0) {
    for (let i = 0; i < 150; i++) {
      const [a, b, c] = [noise(i * 3.7, 1, 2), noise(i * 5.3, 8, 1), noise(i * 7.1, 3, 6)];
      const front = -62 + 78 * t, z = Math.min(front - 22 * a * a, 1.0 - 1.5 * a);
      if (z > front) continue;
      const near = Math.min(1, (z + 62) / 40);
      smoke.push({ at: [-5 + 11 * b, 0.4 + 3.4 * c * (0.35 + 0.65 * near) + 0.6 * t, z], size: 1.3 + 2.4 * a + 1.2 * t, seed: i * 1.7, turn: i + t * (a - 0.5) * 5, much: 0.62 * Math.min(1, (front - z) / 5), light: "#D8C6A6", dark: "#7E6D58" });
    }
    for (let i = 0; i < 130; i++) {
      const [a, b, c] = [noise(i * 2.9, 4, 2), noise(i * 4.3, 2, 9), noise(i * 6.7, 5, 1)], z = -50 * a - 2 + (22 + 16 * c) * (t - 0.05 * b), late = Math.max(0, t - 0.1);
      if (z > 1.4) continue;
      bits.box([-4.4 + 9 * b + 1.2 * late * (c - 0.5), 0.2 + 3.4 * c + 1.4 * late - 3 * late * late, z], [0.05 + 0.1 * c, 0.012, 0.06 + 0.12 * a], i % 4 ? "#5A554C" : "#C9BFA6", frameOf(i + 9 * t, i * 2 + 13 * t, 7 * t * c));
    }
  }
  const shake = t < 0 ? 0 : 0.09 * Math.exp(-t * 2.4);
  const lens = following(9, 0);
  return (
    <Shot time={time} light={light} area={20} middle={[0, 0, -11]} flash={flash} smoke={smoke} dust={{ color: "#B9A88C", much: motionAt(time, { from: 0, to: 1, at: end - 0.3, duration: 0.27, ease: "linear" }) }}
      lens={{ ...lens, eye: [0.1 + shake * Math.sin(t * 71), 1.3 + shake * Math.sin(t * 57 + 1), 3], look: [shake * 3 * Math.sin(t * 63), 2 + shake * 3 * Math.sin(t * 49), -8] }}>
      <Street town="hiroshima" time={9 + time} ahead={0} gale={gale} />
      {t > 0 ? <mesh geometry={bits.build()} material={surface("bits", { painted: true, bump: 0, stain: 0, double: true })} castShadow /> : null}
      <Person at={PLACE} turn={FALLS} cell={0.0095} rest={{ ...DROP_REST, bagSwing: [0, 0] }} dress={{ bag: true, cap: true }} pose={{ ...drop(time - 0.02, SHADE), bagSwing: act(time, [[0, [0.03, -0.02]], [0.35, [0.5, 0.1]], [0.6, [0.2, 0]], [0.8, [0.25, 0]]]) as unknown as readonly [number, number] }} />
    </Shot>
  );
};

/** Hiroshima, 6 August 1945. */
export const Hiroshima = () => {
  const { time, duration } = useClock();
  const c = { tsutomu: useCue("Tsutomu"), engineer: useCue("engineer"), is: useCue("is here"), at: useCue("At eight"), looks: useCue("looks"), up: useCue(FLASH_ONE.word) };
  const flash = c.up + FLASH_ONE.light, wave = c.up + FLASH_ONE.wave;
  const cut = { draws: c.engineer - 0.12, side: c.is - 0.12, stops: c.at - 0.06, sky: c.up - 0.06, white: flash + 0.13 };
  let picture;
  if (time < cut.draws) picture = <Morning time={time} />;
  else if (time < cut.side) picture = <Draws time={time - cut.draws} />;
  else if (time < cut.stops) picture = <Side time={time - cut.side} />;
  else if (time < cut.sky) picture = <Stops time={time - cut.stops} looks={c.looks - cut.stops} />;
  else if (time < cut.white) picture = <Sky time={time - cut.sky} light={flash - cut.sky} />;
  else picture = <White time={time - cut.white} wave={wave - cut.white} end={duration - cut.white} />;
  return (
    <>
      {picture}
      <Note at={0.15} until={c.tsutomu - 0.1} size={92}>Hiroshima<div style={{ fontSize: 48, fontWeight: 600, letterSpacing: 0, marginTop: 4 }}>6 August 1945</div></Note>
      <Note at={c.tsutomu - 0.02} until={cut.side - 0.02} size={62}>Tsutomu Yamaguchi, 29<div style={{ fontSize: 40, fontWeight: 600, letterSpacing: 0, marginTop: 4 }}>ship engineer</div></Note>
      <Note at={c.at + 0.1} until={flash} size={120}>8:15</Note>
      <Spoken />
    </>
  );
};
