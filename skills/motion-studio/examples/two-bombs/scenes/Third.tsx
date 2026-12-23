import { filmLights, motionAt, useClock, useCue } from "@motionstudio/engine";
import { useMemo } from "react";
import { hills } from "../film/built";
import { Lantern } from "../film/Lantern";
import { Mark, Note, Spoken } from "./Words";
import { Builder, frameOf, life, mix, noise, Person, Shot, surface, through, Water, type Lens, type Light, type Pose, type V } from "../film/short";

/** The blue half hour after sunset. All warmth comes from two paper lanterns. */
const light: Light = filmLights.night;
const WATER = -0.15;
/** Where the first lantern floats when the scene begins, and the first view. The hall before it is built around these. */
export const FIRST: V = [-0.62, WATER + 0.02, -2.05];
export const VIEW: Lens = { eye: [3.0, 1.2, 2.5], look: [-0.27, 0.42, -1.1], fov: 40, focus: 4.6, blur: 0.24 };

const useBank = () => useMemo(() => {
  const b = new Builder();
  // Stone steps down to the river, as on many rivers in western Japan.
  for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) {
    const w = 0.92 + 0.3 * noise(i * 2.1, s, 4);
    b.box([-4 + i * 1.05, -0.09 - 0.2 * s, s === 0 ? 0.72 : -0.16 - 0.36 * s], [w, 0.18, s === 0 ? 2.2 : 0.38], "#6F6E69", frameOf(0.01 * Math.sin(i * 7)), 0.75 + 0.5 * noise(i * 3.1, s, 9));
  }
  const far = new Builder();
  hills(far, 300, 60, 4, "#1B2830"); hills(far, 480, 120, 9, "#2B3D49");
  const lamps = new Builder();
  for (let i = 0; i < 90; i++) { const x = -330 + 330 * noise(i * 5.3, 1, 1), s = 0.35 + 0.5 * noise(i, 8, 1); lamps.box([x, 1 + 9 * noise(i * 3.3, 7, 2) ** 2, -240 + 40 * noise(i, 3, 3)], [s, s, s], "#FFD9A0", frameOf(0), 0.3 + noise(i * 9.1, 2, 2)); }
  return { bank: b.build(), far: far.build(), lamps: lamps.build() };
}, []);

/** One knee on the stone. Both hands bring the lantern to the water, let it go, wait a moment in the air, and sink. */
const REACH: Pose = {
  hips: [0, 0.36, 0], pelvis: [0, 0.45, 0], chest: [0.02, 1.12, 0], head: [-0.1, 0.78, 0], shut: 0.4, rightFoot: [-0.12, 0.1, -0.24], rightTip: 1.15, leftFoot: [0.14, 0.075, 0.26], leftTip: 0, leftYaw: 0.15, rightYaw: -0.1,
  leftHand: [0.165, 0.13, 0.6], rightHand: [-0.165, 0.13, 0.6], leftElbow: [1, 0.2, -0.8], rightElbow: [-1, 0.2, -0.8], leftFingers: [[-0.25, -0.25, 1], [-1, 0, -0.2]], rightFingers: [[0.25, -0.25, 1], [1, 0, -0.2]], leftCurl: 0.16, rightCurl: 0.16,
};
const OPEN: Pose = { ...REACH, chest: [0, 1.06, 0], leftHand: [0.23, 0.17, 0.6], rightHand: [-0.225, 0.19, 0.58], leftFingers: [[0.05, -0.1, 1], [-1, -0.3, 0]], rightFingers: [[0, -0.1, 1], [1, -0.4, 0]], leftCurl: 0.06, rightCurl: 0.08, head: [-0.12, 0.62, 0] };
const REST: Pose = { ...REACH, pelvis: [0, 0.28, 0], chest: [0, 0.62, 0], head: [-0.15, 0.3, 0.03], leftHand: [0.14, 0.5, 0.36], rightHand: [-0.1, 0.36, 0.34], leftFingers: [[-0.6, -0.5, 1], [-0.2, -1, -0.3]], rightFingers: [[0.6, -0.4, 1], [0.2, -1, -0.3]], leftCurl: 0.3, rightCurl: 0.3, shut: 0.35 };
const HOLDS: Pose = { ...REACH, chest: [0, 0.85, 0], leftHand: [0.26, 0.28, 0.5], rightHand: [-0.26, 0.28, 0.5] };

/** A symbol, and marked as one: two lanterns, and the dark water where no third one is. */
export const Third = () => {
  const { time, duration } = useClock();
  const { bank, far, lamps } = useBank();
  const [cities, never] = [useCue("cities"), useCue("never")];
  const free = cities + 0.04; // here the fingers open
  const pose = through(time, [[0, REACH], [free, REACH], [free + 0.32, OPEN], [free + 0.75, OPEN], [free + 1.9, REST], [9, REST]]);
  const gone = Math.max(0, time - free), away = 1.15 * (1 - Math.exp(-gone * 0.55)) * Math.min(1, gone * 1.6);
  const he: V = [-0.02, 0, 0.06];
  const second: V = [he[0] - 0.02 - 0.24 * away, WATER + 0.02, he[2] - 0.79 - 0.95 * away];
  const go = motionAt(time, { from: 0, to: 1, at: never - 0.05, duration: 2.0, ease: "move" });
  const lens: Lens = { ...VIEW, eye: mix(VIEW.eye, [2.9, 1.0, 1.35], go), look: mix(VIEW.look, [0.8, 0.02, -3.2], go), focus: 4.6 - 0.4 * go };
  const bob = (seed: number): V => [0.02 * Math.sin(time * 1.3 + seed), 0.35 + seed * 0.5 + 0.08 * Math.sin(time * 0.4 + seed), 0.025 * Math.sin(time * 1.1 + seed * 2)];
  return (
    <>
      <Shot time={time} light={light} area={5} water={WATER} lens={lens} dim={1 - motionAt(time, { from: 0, to: 1, at: duration - 0.85, duration: 0.83, ease: "linear" })}>
        <Water height={WATER} />
        <mesh geometry={bank} material={surface("bank", { painted: true, grain: 0.04, stain: 0.4, bump: 0.05, rough: 1, double: true })} receiveShadow />
        <mesh geometry={far} material={surface("night", { painted: true, bump: 0, double: true })} />
        <mesh geometry={lamps}><meshBasicMaterial vertexColors color={[2.2, 2.2, 2.2]} /></mesh>
        <Lantern time={time} at={[FIRST[0] - 0.05 * time, FIRST[1] + 0.006 * Math.sin(time * 1.7), FIRST[2] - 0.07 * time]} turn={bob(0)} seed={1} />
        <Lantern time={time} at={[second[0], second[1] + 0.006 * Math.sin(time * 1.7 + 2), second[2]]} turn={[bob(2)[0] * Math.min(1, gone), 0.1 + 0.5 * away, bob(2)[2] * Math.min(1, gone)]} seed={2} />
        <Person at={he} turn={Math.PI - 0.02} cell={0.009} rest={HOLDS} dress={{ old: true, sleeve: "long", jacket: true }} cloth={{ hair: "#C9C6BE", shirt: "#6B737E", trousers: "#55544F", skin: "#A9836A" }} pose={{ ...pose, chest: [pose.chest?.[0] ?? 0, (pose.chest?.[1] ?? 0) + 0.008 * life(time, 3), 0] }} />
      </Shot>
      <Mark at={0.1} until={never + 0.6}>Symbolic scene</Mark>
      <Note at={2.45} until={duration + 1} top={610} size={66}>Tsutomu Yamaguchi<div style={{ fontSize: 48, fontWeight: 600, letterSpacing: 0, marginTop: 4 }}>1916 – 2010</div></Note>
      <Spoken />
    </>
  );
};
