import { createRandom, motionAt, useClock, useCue } from "@motionstudio/engine";
import { useMemo } from "react";
import { PlaneGeometry } from "three";
import { grass, hills } from "../film/built";
import { OFFICE, Room, sheet } from "../film/Room";
import { Ash } from "./After";
import { Mark, Note, Spoken } from "./Words";
import { Builder, column, frameOf, life, noise, Person, REST, rise, RISE_REST, Shot, surface, type Light, type V } from "../film/short";

const grey: Light = { ...OFFICE, sun: [-3.2, 8.5, -6.5], color: "#EBDCC4", power: 5.2, above: "#8E8F8C", below: "#54483C", fill: 2.5, horizon: "#B5A893", zenith: "#8F8678", halo: "#2A1E12", clouds: 0.2, haze: "#B3A892", thick: 0.02, thin: 0.02, beams: 0.13, air: 7, exposure: 0.84, colour: 0.72 };

const falling = Array.from({ length: 34 }, (_, i) => { const { range } = createRandom(`sink${i}`); const x = range("x", -3.3, 1.4), z = range("z", -2.4, 0.0); return { x, z: Math.abs(x + 1.3) < 1 && z > -1.15 ? z - 1.3 : z, y: range("y", 0.6, 4.2), s: range("s", 0, 6.28), v: range("v", 0.55, 0.85), w: range("w", 0.7, 1.2) }; });
/** Sheets that come down slowly: they swing from side to side and slide where they lean. */
const Falling = ({ time }: { time: number }) => {
  const b = new Builder();
  falling.forEach(({ x, z, y, s, v, w }, i) => {
    const land = (y - 0.02) / v, t = Math.min(time, land), left = 1 - Math.min(1, Math.max(0, (t - land + 0.35) / 0.35)), swing = Math.sin(t * 2.6 * w + s);
    sheet(b, [x + 0.24 * swing, Math.max(0.018 + i * 0.001, y - v * t + 0.05 * Math.abs(swing) * left), z + 0.12 * Math.cos(t * 1.9 + s)], frameOf(s + 0.5 * t, 0.2 * Math.sin(t * 2 + s) * left, -0.55 * Math.cos(t * 2.6 * w + s) * left), 0.02 + 0.14 * left, 0.34, 0.95);
  });
  return <mesh geometry={b.build()} material={surface("sheets", { painted: true, bump: 0, stain: 0.08, double: true, soot: 0.15 })} castShadow receiveShadow frustumCulled={false} />;
};

/** He sits up among the paper, and looks at his hands. */
const Wreck = ({ time }: { time: number }) => {
  const smoke = [
    ...column(time + 20, { from: [0.8, 0.5, -2.2], rise: [0.1, 0.35, 0.12], every: 0.5, life: 7, size: [0.7, 2.0], much: 0.2, light: "#CBBEA6", dark: "#8F826E", seed: 4 }),
    ...column(time + 20, { from: [-3.0, 0.2, -2.4], rise: [0.1, 0.25, 0.1], every: 0.6, life: 7, size: [0.6, 1.6], much: 0.18, light: "#CBBEA6", dark: "#8F826E", seed: 9 }),
  ];
  return (
    <Shot time={time} light={grey} area={6} middle={[-0.5, 1, -0.6]} smoke={smoke} dust={{ color: "#CFC3AA", much: 1 - motionAt(time, { from: 0, to: 1, at: 0, duration: 0.36, ease: "linear" }) }}
      lens={{ eye: [-0.95 + 0.012 * life(time, 2), 0.72, 2.0 - 0.09 * time], look: [-1.12, 0.74, -1.0], fov: 47 - 1.5 * time, focus: 2.65, blur: 0.24 }}>
      <Room wreck />
      <Falling time={time + 0.3} />
      <pointLight position={[-2.2, 1.6, 1.4]} color="#E8D2B0" intensity={2.6} distance={6} decay={1.5} />
      <Person at={[-1.42, 0, -0.62]} turn={1.95} cell={0.0085} soot={0.6} dress={{ bandage: true }} rest={RISE_REST} pose={rise(time)} />
    </Shot>
  );
};

const slope = (x: number, z: number) => 0.55 * Math.exp(-((x / 7) ** 2)) - 0.035 * Math.max(0, -z - 6) ** 1.35 + 0.12 * noise(x * 0.4, 1, z * 0.4) + 0.03 * noise(x * 2, 3, z * 2);
const brown: Light = {
  sun: [9, 4.4, -9], color: "#EBC79C", power: 2.5, above: "#8B8680", below: "#4C4237", fill: 2.3, horizon: "#B59D7E", zenith: "#6B6157", halo: "#4A3018", clouds: 0.35, haze: "#A8937A",
  thick: 0.0026, thin: 0.006, beams: 0.003, exposure: 0.84, shade: "#86888A", shine: "#FFEBD2", colour: 0.76, contrast: 0.4,
};
/** Very wide and very still. He is small, and behind the ridge smoke rises over the valley of Urakami. */
const Hill = ({ time }: { time: number }) => {
  const { land, green, far } = useMemo(() => {
    const plane = new PlaneGeometry(90, 60, 260, 200);
    plane.rotateX(-Math.PI / 2); plane.translate(0, 0, -20);
    const p = plane.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, slope(p.getX(i), p.getZ(i)));
    plane.computeVertexNormals();
    const [g, f] = [new Builder(), new Builder()];
    grass(g, 16000, (r) => { const x = (r() - 0.5) * 26, z = 6 - 22 * r(); return Math.abs(x - 0.9 * Math.sin(z * 0.3)) < 0.45 && r() < 0.93 ? [x, -9, z] : [x, slope(x, z), z]; }, "hill", 0.34, ["#5B5638", "#6B6442", "#474530"]);
    // Two bare trees and a fence at the edge of the path.
    for (const [x, z, h] of [[-4.6, -5, 4.2], [5.6, -8, 3.6]] as const) { const y = slope(x, z) - 0.1; f.tube([[x, y, z], [x + 0.12, y + h * 0.45, z], [x + 0.5, y + h * 0.8, z]], 0.08, "#352D26", 7); for (let i = 0; i < 9; i++) { const k = 0.35 + i * 0.055, s = i % 2 ? 1 : -1; f.tube([[x + 0.12, y + h * k, z], [x + s * (0.5 + 0.3 * noise(i, 1, 1)), y + h * (k + 0.12), z + 0.2], [x + s * (0.8 + 0.5 * noise(i, 2, 1)) + 0.3, y + h * (k + 0.27), z + 0.3]], 0.025, "#352D26", 5); } }
    hills(f, 105, 12, 6, "#4A4639"); hills(f, 330, 74, 13, "#6A6354"); hills(f, 620, 170, 3, "#766E60");
    return { land: plane, green: g.build(), far: f.build() };
  }, []);
  const o = { every: 0.6, life: 20, light: "#8C7763", dark: "#2E2722" };
  const smoke = [
    ...column(time + 60, { ...o, from: [-7, 4, -150], rise: [0.9, 2.7, 0], size: [11, 30], much: 0.8, seed: 3, wild: 0.36 }),
    ...column(time + 60, { ...o, from: [13, 3, -152], rise: [1.1, 2.3, 0], size: [10, 28], much: 0.8, seed: 7, wild: 0.38 }),
    ...column(time + 60, { ...o, from: [2, 3, -145], rise: [0.8, 1.4, 0], size: [10, 21], much: 0.7, seed: 12, wild: 0.6 }),
    ...column(time + 60, { ...o, from: [34, 2, -160], rise: [1.2, 1.7, 0], size: [9, 24], much: 0.6, seed: 17, wild: 0.5 }),
  ];
  const at: V = [0.35, 0, -5.4];
  return (
    <Shot time={time} light={brown} area={14} middle={[0, 0, -6]} smoke={smoke} lens={{ eye: [0, 1.75, 7.4], look: [0, 2.35, -8], fov: 38, focus: 13, blur: 0.08 }}>
      <mesh geometry={land} material={surface("#6B6048", { grain: 0.05, stain: 0.4, bump: 0.4 })} receiveShadow />
      <mesh geometry={green} material={surface("green", { painted: true, grain: 0.1, stain: 0.3, bump: 0, soft: 1.2, double: true })} castShadow receiveShadow />
      <mesh geometry={far} material={surface("far", { painted: true, grain: 9, stain: 0.35, bump: 0, double: true })} />
      <Ash time={time} around={[0, 1.6, 6.5]} count={240} wide={4} />
      <Person at={[at[0], slope(at[0], at[2]) - 0.01, at[2]]} turn={Math.PI - 0.12} cell={0.012} soot={0.6} dress={{ bandage: true }} rest={REST} pose={{ ...REST, hips: [0.02 + 0.006 * life(time, 1), 0.845, 0], pelvis: [0, 0.05, 0.03], chest: [0, 0.17 + 0.014 * life(time * 1.3, 3), -0.03], head: [0, 0.16 + 0.1 * motionAt(time, { from: 0, to: 1, at: 0.9, duration: 0.9 }), 0.02], leftArm: [0.05, 0.12, 0.2], rightArm: [0.02, 0.12, 0.25] }} />
    </Shot>
  );
};

/** Nagasaki, some minutes later. */
export const Again = () => {
  const { time, duration } = useClock();
  const [three, tens] = [useCue("three"), useCue("Tens")];
  const cut = tens - 0.1;
  return (
    <>
      {time < cut ? <Wreck time={time} /> : <Hill time={time - cut} />}
      <Mark at={0.5} until={cut} />
      <Note at={three} until={cut - 0.1} size={120}>3 km</Note>
      <Note at={cut + 0.15} until={duration - 0.02} size={76}>About 74,000<div style={{ fontSize: 42, fontWeight: 600, letterSpacing: 0, marginTop: 6 }}>people had died in Nagasaki<br />by the end of 1945</div></Note>
      <Spoken />
    </>
  );
};
