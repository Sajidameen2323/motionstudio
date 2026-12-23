import { createRandom, filmLights, motionAt, useClock, useCue } from "@motionstudio/engine";
import { useMemo } from "react";
import { PlaneGeometry } from "three";
import { hills } from "../film/built";
import { Lantern } from "../film/Lantern";
import { FIRST, VIEW } from "./Third";
import { Note, Spoken } from "./Words";
import { act, add, Builder, Crowd, frameOf, life, mix, noise, Person, REST, Shot, surface, through, type Kind, type Lens, type Light, type Pose, type Someone, type V } from "../film/short";

/** One low warm light behind all of them. Their shadows come towards us. */
const low: Light = {
  sun: [-3.2, 2.7, -9], color: "#FFC98C", power: 5.6, above: "#5C6E88", below: "#2A2420", fill: 1.3, horizon: "#6B4F3B", zenith: "#141B28", halo: "#5A3518", clouds: 0.3, haze: "#4A3A30",
  thick: 0.0075, thin: 0.09, beams: 0.0085, exposure: 0.98, shade: "#6E8096", shine: "#FFEBCB", colour: 0.95, contrast: 0.42,
};
const STAND: Pose = { hips: [0.012, 0.856, 0], pelvis: [0, 0.03, 0.03], chest: [0, 0.04, -0.02], head: [0, 0.06, 0], leftFoot: [0.1, 0.075, 0.01], rightFoot: [-0.11, 0.075, -0.02], leftArm: [0.03, 0.13, 0.2], rightArm: [0.0, 0.14, 0.22], leftCurl: 0.3, rightCurl: 0.3 };
const KINDS: Kind[] = [
  { pose: { ...STAND, head: [0.2, 0.12, 0] }, dress: { sleeve: "long" }, cloth: { shirt: "#8C8674" } },
  { pose: { ...STAND, head: [-0.25, 0.05, 0.05], leftArm: [0.1, 0.12, 0.5] }, dress: { cap: true, girth: 1.08 }, cloth: { shirt: "#A79F8B", trousers: "#5E5A4C" } },
  { pose: { ...STAND, head: [0.1, 0.2, 0], leftHand: [0.04, 0.98, 0.2], rightHand: [-0.04, 0.96, 0.21], leftArm: undefined, rightArm: undefined }, dress: { woman: true, sleeve: "long" }, cloth: { shirt: "#7E828A", trousers: "#565064" } },
  { pose: { ...STAND, head: [-0.1, 0.0, 0] }, dress: { woman: true, sleeve: "long", girth: 1.05 }, cloth: { shirt: "#A3907F", trousers: "#4F5558" } },
  { pose: { ...STAND, chest: [0.05, 0.28, 0], head: [0.15, 0.2, 0] }, dress: { old: true, sleeve: "long", jacket: true }, cloth: { shirt: "#6A675E", hair: "#A9A69E" } },
  { pose: { ...STAND, head: [0.35, 0.02, 0], rightArm: [0.12, 0.14, 0.7] }, dress: { hat: true }, cloth: { shirt: "#BDB49E", trousers: "#716A59", cap: "#A5966F" } },
];
/** 164 people in small groups. He is the one hundred and sixty-fifth. */
const useOthers = () => useMemo(() => {
  const dice = createRandom("one of 165");
  const list: Someone[] = [];
  for (let g = 0; list.length < 164 && g < 900; g++) {
    const [x, z] = [dice.range(`x${g}`, -9.5, 9.5), dice.range(`z${g}`, -20, 1.1)];
    const facing = Math.PI + dice.range(`f${g}`, -0.4, 0.4), many = dice.int(`n${g}`, 1, 5);
    for (let i = 0; i < many && list.length < 164; i++) {
      const [a, r] = [dice.range(`a${g}-${i}`, 0, 6.28), i === 0 ? 0 : dice.range(`r${g}-${i}`, 0.55, 0.95)];
      const at: V = [x + r * Math.cos(a), 0, z + r * Math.sin(a)];
      // Room around him, and a way for the camera.
      if (Math.hypot(at[0], at[2]) < 1.15 || (Math.abs(at[0]) < 1.0 + 0.35 * at[2] && at[2] > 0) || Math.abs(at[0]) > 1.8 + 0.42 * (4.2 - at[2])) continue;
      if (list.some((p) => Math.hypot(p.at[0] - at[0], p.at[2] - at[2]) < 0.5)) continue;
      list.push({ at, turn: facing + dice.range(`t${g}-${i}`, -0.35, 0.35), kind: dice.int(`k${g}-${i}`, 0, 5), size: dice.range(`s${g}-${i}`, 0.9, 1.05) });
    }
  }
  return list;
}, []);

const YOUNG: Pose = { ...REST, hips: [0.012, 0.856, 0], leftArm: [0.02, 0.13, 0.2], rightArm: [0.02, 0.14, 0.2], leftFoot: [0.1, 0.075, 0.01], rightFoot: [-0.105, 0.075, -0.02], head: [0, 0.0, 0] };
const AGED: Pose = { ...YOUNG, hips: [-0.01, 0.832, -0.03], pelvis: [0, 0.12, -0.02], chest: [0, 0.4, 0.02], head: [0.05, 0.26, 0.03], leftArm: [0.18, 0.12, 0.35], rightArm: [0.2, 0.13, 0.4] };
const blend = (a: string, b: string, k: number) => { const [p, q] = [a, b].map((c) => parseInt(c.slice(1), 16)) as [number, number]; const s = Math.round(k * 24) / 24; return `#${[16, 8, 0].map((n) => Math.round(((p >> n) & 255) * (1 - s) + ((q >> n) & 255) * s).toString(16).padStart(2, "0")).join("")}`; };

const OneOfMany = ({ time, japan, one, end }: { time: number; japan: number; one: number; end: number }) => {
  const others = useOthers();
  const floor = useMemo(() => { const g = new PlaneGeometry(90, 90, 1, 1); g.rotateX(-Math.PI / 2); return g; }, []);
  const up = motionAt(time, { from: 0, to: 1, at: 0.15, duration: 2.95, ease: "move" }) * (1 - motionAt(time, { from: 0, to: 1, at: japan - 0.15, duration: 1.75, ease: "move" }));
  const close = motionAt(time, { from: 0, to: 1, at: japan + 0.5, duration: end - japan - 0.5, ease: "move" });
  const lit = motionAt(time, { from: 0, to: 1, at: japan + 0.55, duration: 0.9, ease: "move" }), age = motionAt(time, { from: 0, to: 1, at: one - 0.95, duration: 1.35, ease: "move" });
  const eye: V = [0.35 + 0.35 * up - 0.75 * close, 1.52 + 5.5 * up + 0.02 * life(time, 1), 2.15 + 6.7 * up + 0.35 * close];
  return (
    <Shot time={time} light={low} area={15} middle={[0, 0, -6]} lens={{ eye, look: [0.05, 1.32 - 1.0 * up, -0.2 - 6.1 * up], fov: 40, focus: mix([Math.hypot(eye[0], eye[2]), 0, 0], [12, 0, 0], up)[0], blur: 0.13 - 0.06 * up }}>
      <mesh geometry={floor} material={surface("#5A5148", { rough: 0.72, grain: 0.05, stain: 0.25, bump: 0.1 })} receiveShadow />
      <Crowd people={others} kinds={KINDS} time={time} cell={0.024} />
      {/* The others stay in half-light. Only he is picked out. */}
      <spotLight position={[1.5, 4.6, 2.4]} target-position={[0, 0.9, 0]} angle={0.3} penumbra={0.8} color="#FFE2B8" intensity={62 * lit} distance={12} decay={1.6} />
      <Person at={[0, 0, 0]} turn={Math.PI - 0.12} cell={0.0085} rest={YOUNG} dress={{ sleeve: "long" }} pose={{ ...through(age, [[0, YOUNG], [1, AGED]]), chest: [0, 0.05 + 0.36 * age + 0.012 * life(time, 2), 0.02 * age] }} cloth={{ hair: blend("#1C1815", "#D6D3CB", age), shirt: blend("#D9D3C2", "#8E939B", age), trousers: blend("#6A6550", "#55565A", age), skin: blend("#C09A7C", "#AE8B72", age) }} />
    </Shot>
  );
};

const dusk: Light = filmLights.evening;
/** He writes by the window in the evening, seen from behind. What he writes is not shown: any strokes of ours would be invented. */
const Writes = ({ time }: { time: number }) => {
  const still = useMemo(() => {
    const b = new Builder();
    for (let i = 0; i < 9; i++) b.box([-0.9 + i * 0.24, 0.715, -0.13], [0.236, 0.03, 0.96], "#6F5038", frameOf(0), 0.8 + 0.35 * noise(i * 2.7, 1, 1));
    for (const x of [-0.95, 1.05]) for (const z of [-0.55, 0.28]) b.box([x, 0.35, z], [0.06, 0.7, 0.06], "#4A3527");
    // His stool, the floor, and a low wall with a wide window over the bay.
    b.box([0.08, 0.39, 0.6], [0.44, 0.05, 0.4], "#5B4230"); for (const x of [-0.1, 0.26]) for (const z of [0.44, 0.76]) b.box([x, 0.18, z], [0.04, 0.37, 0.04], "#4A3527");
    for (let i = 0; i < 36; i++) b.box([-3.5 + i * 0.2, -0.03, 0], [0.194, 0.06, 6], "#5E4431", frameOf(0), 0.7 + 0.4 * noise(i * 2.3, 6, 1));
    b.box([0, 0.36, -1.5], [7, 0.72, 0.12], "#8A7760").box([0, 0.75, -1.45], [7, 0.06, 0.26], "#5B4230").box([0, 2.62, -1.5], [7, 0.1, 0.1], "#5B4230").box([0, 3.2, -1.5], [7, 1.1, 0.12], "#8A7760").box([0, 1.95, -1.5], [7, 0.035, 0.05], "#5B4230");
    for (let i = 0; i < 8; i++) b.box([-3 + i * 0.85, 1.7, -1.5], [i % 2 ? 0.035 : 0.08, 1.9, 0.07], "#5B4230");
    hills(b, 420, 70, 3, "#6E6A78");
    b.box([0.02, 0.7315, 0.02], [0.46, 0.002, 0.62], "#EFE8D6");
    b.box([-0.34, 0.75, -0.1], [0.1, 0.035, 0.16], "#2E2B2A").box([-0.34, 0.769, -0.11], [0.07, 0.004, 0.09], "#14161A"); // ink stone
    b.tube([[0.4, 0.73, -0.22], [0.4, 0.8, -0.22]], 0.036, "#C9C4B6", 18);
    return b.build();
  }, []);
  // Down a column in short strokes: press, pull, lift.
  const down = (time + 0.35) * 0.105, beat = (time * 2.6) % 1, press = beat < 0.68 ? 1 : 0;
  const row = Math.floor((time + 0.35) * 0), tip: V = [-0.055 - row * 0.05 + 0.011 * Math.sin(time * 9.4) * press + 0.004 * life(time * 3, 1), 0.7335 + (press ? 0 : 0.011 * Math.sin(Math.PI * (beat - 0.68) / 0.32)), -0.12 + down];
  const wrist: V = [tip[0] - 0.045, 0.79, tip[2] + 0.105];
  const brush = useMemo(() => { const b = new Builder(); b.tube([[0, 0, 0], [0, 0.016, 0]], 0.0028, "#17181B", 8).tube([[0, 0.014, 0], [0, 0.034, 0]], 0.0052, "#4A4038", 10).tube([[0, 0.032, 0], [0, 0.215, 0]], 0.0046, "#A5824E", 10); return b.build(); }, []);
  return (
    <Shot time={time} light={dusk} area={4} middle={[0, 0.8, 0.2]} lens={{ eye: [1.35 - 0.12 * time, 1.45, 2.1 - 0.06 * time], look: [-0.1, 1.0, 0.1], fov: 40, focus: 2.2, blur: 0.3 }}>
      <mesh geometry={still} material={surface("desk", { painted: true, grain: 0.012, stain: 0.2, bump: 0.05, double: true })} castShadow receiveShadow />
      <mesh geometry={brush} position={[...tip]} rotation={[0.16 + 0.05 * Math.sin(time * 9.4), 0, 0.1 + 0.05 * Math.sin(time * 9.4 + 1)]} material={surface("brush", { painted: true, rough: 0.5, bump: 0, hold: "self" })} castShadow />
      <Person at={[0.08, 0, 0.56]} turn={Math.PI} cell={0.0068} dress={{ old: true, sleeve: "long", jacket: true }} cloth={{ hair: "#D6D3CB", shirt: "#7C828C", trousers: "#55565A", skin: "#B08D74" }}
        rest={{ hips: [0, 0.46, 0], pelvis: [0, 0.12, 0], chest: [0, 0.42, 0], head: [0, 0.55, 0], rightHand: [0.1, 0.79, 0.5], leftHand: [0.26, 0.765, 0.36], rightFingers: [[-0.45, -0.35, 1], [-0.9, -0.5, -0.3]], leftFingers: [[-0.6, -0.05, 1], [0, -1, 0]], rightCurl: 0.5, leftCurl: 0.1, leftFoot: [0.15, 0.075, 0.42], rightFoot: [-0.15, 0.075, 0.42] }}
        pose={{ hips: [0, 0.46, 0], pelvis: [0, 0.12, 0], chest: [0, 0.42 + 0.01 * life(time, 2), 0], head: [0, 0.55, 0], rightHand: [0.08 - wrist[0], wrist[1], 0.56 - wrist[2]], leftHand: [0.26, 0.765, 0.36], rightFingers: [[-0.45, -0.35, 1], [-0.9, -0.5, -0.3]], leftFingers: [[-0.6, -0.05, 1], [0, -1, 0]], rightCurl: 0.5, leftCurl: 0.1, leftFoot: [0.15, 0.075, 0.42], rightFoot: [-0.15, 0.075, 0.42] }} />
    </Shot>
  );
};

/** The hall keeps the camera of the river scene, moved as a whole. So the lamp on the table lies exactly where the first lantern will float. */
const SHIFT: V = [0, 0.93, 0];
const LAMP = add(FIRST, SHIFT);
const HALL: Lens = { ...VIEW, eye: add(VIEW.eye, SHIFT), look: add(VIEW.look, SHIFT) };
const SIT: Pose = { hips: [0, 0.47, 0], pelvis: [0, -0.02, 0], chest: [0, 0.08, 0], head: [0, -0.05, 0], leftFoot: [0.12, 0.075, 0.42], rightFoot: [-0.12, 0.075, 0.42], leftHand: [0.1, 0.6, 0.3], rightHand: [-0.1, 0.6, 0.3], leftFingers: [[-0.5, -0.1, 1], [0, -1, 0]], rightFingers: [[0.5, -0.1, 1], [0, -1, 0]] };
const SEATED: Kind[] = [
  { pose: { ...SIT, head: [0.15, -0.05, 0] }, dress: { sleeve: "long", jacket: true }, cloth: { shirt: "#4E5562" } }, { pose: { ...SIT, head: [0.25, 0.0, 0.06] }, dress: { woman: true, sleeve: "long" }, cloth: { shirt: "#8A7F78" } },
  { pose: { ...SIT, head: [0.1, 0.02, 0] }, dress: { sleeve: "long", jacket: true, girth: 1.08 }, cloth: { shirt: "#6E6A62", hair: "#8D8A83" } }, { pose: { ...SIT, head: [0.2, -0.08, -0.04] }, dress: { woman: true, sleeve: "long" }, cloth: { shirt: "#A2A7AE" } },
];
const Hall = ({ time, length }: { time: number; length: number }) => {
  const { room, people } = useMemo(() => {
    const b = new Builder();
    b.box([0, -0.03, -8], [30, 0.06, 40], "#5A4433");
    b.box([LAMP[0], LAMP[1] - 0.045, LAMP[2]], [0.62, 0.05, 0.62], "#5B4230");
    for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as const) b.box([LAMP[0] + x, (LAMP[1] - 0.06) / 2, LAMP[2] + z], [0.05, LAMP[1] - 0.06, 0.05], "#4A3527");
    const rows: Someone[] = [];
    const dice = createRandom("listeners");
    for (let r = 0; r < 6; r++) for (let i = 0; i < 11; i++) {
      const [x, z] = [-9.6 + i * 0.98 + (r % 2) * 0.45, -5.0 - r * 1.35];
      if (dice.range(`gap${r}-${i}`, 0, 1) < 0.1) continue;
      rows.push({ at: [x, 0, z], turn: 0.32 + dice.range(`t${r}${i}`, -0.12, 0.12), kind: dice.int(`k${r}-${i}`, 0, 3), size: dice.range(`s${r}-${i}`, 0.88, 1.03) });
      b.place([x, 0, z], 0.32).box([0, 0.36, 0], [0.42, 0.04, 0.42], "#3C2C21").box([0, 0.66, -0.2], [0.42, 0.5, 0.03], "#3C2C21"); b.place([0, 0, 0]);
    }
    return { room: b.build(), people: rows };
  }, []);
  const dark = motionAt(time, { from: 0, to: 1, at: length - 0.95, duration: 0.85, ease: "move" });
  const bow = act(time, [[0.12, 0], [0.75, 1], [1.05, 1], [1.7, 0.45]]);
  const hall: Light = { sun: [4, 8, -5], color: "#FFE3BE", power: 3.4 * (1 - dark), above: "#77808C", below: "#4A3A2C", fill: 1.25 * (1 - 0.96 * dark), horizon: "#1D1A18", zenith: "#0E0E10", halo: "#000000", haze: "#2A2420", thick: 0.004, thin: 0.02, beams: 0.02 * (1 - dark), air: 12, exposure: 1.0 + 0.3 * dark, shade: "#7488A0", shine: "#FFF0DC", colour: 0.97, contrast: 0.38 };
  return (
    <Shot time={time} light={hall} area={9} middle={[-2, 0, -4]} lens={HALL}>
      <mesh geometry={room} material={surface("hall", { painted: true, grain: 0.04, stain: 0.25, bump: 0.05, rough: 0.6, double: true })} castShadow receiveShadow />
      <Crowd people={people} kinds={SEATED} time={time} cell={0.022} alive={0.5} />
      <Lantern time={time} at={LAMP} turn={[0, 0.35, 0]} seed={1} glow={0.75 + 0.25 * dark} />
      <Person at={[-0.42, 0, -0.75]} turn={Math.PI + 0.1} cell={0.009} dress={{ old: true, sleeve: "long", jacket: true }} cloth={{ hair: "#D0CDC5", shirt: "#4C525C", trousers: "#3E3F44", skin: "#A9836A" }}
        rest={{ ...REST, hips: [0, 0.84, 0], pelvis: [0, 0.12, 0], chest: [0, 0.32, 0] }}
        pose={{ ...REST, hips: [0, 0.845, -0.05 * bow], pelvis: [0, 0.06 + 0.34 * bow, 0], chest: [0, 0.24 + 0.42 * bow + 0.008 * life(time, 1), 0], head: [0, 0.2 + 0.6 * bow, 0], leftArm: [0.05 + 0.3 * bow, 0.12, 0.2], rightArm: [0.05 + 0.3 * bow, 0.12, 0.2], leftCurl: 0.1, rightCurl: 0.1 }} />
    </Shot>
  );
};

/** About 165, one of them recognised, and what he did with it. */
export const Many = () => {
  const { time, duration } = useClock();
  const [five, japan, one, he, world] = [useCue("hundred"), useCue("Japan"), useCue("one"), useCue("He spent"), useCue("a world")];
  const cut = { write: he - 0.08, hall: world - 0.05 };
  return (
    <>
      {time < cut.write ? <OneOfMany time={time} japan={japan} one={one} end={cut.write} /> : time < cut.hall ? <Writes time={time - cut.write} /> : <Hall time={time - cut.hall} length={duration - cut.hall} />}
      <Note at={five} until={japan - 0.05} size={88}>about 165</Note>
      <Note at={one - 0.75} until={cut.write} size={76}>2009, aged 93<div style={{ fontSize: 40, fontWeight: 600, letterSpacing: 0, marginTop: 8 }}>The only one officially recognised as a survivor of both</div></Note>
      <Spoken />
    </>
  );
};
