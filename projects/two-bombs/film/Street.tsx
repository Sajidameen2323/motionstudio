import { createRandom, filmLights } from "@motionstudio/engine";
import { useEffect, useMemo } from "react";
import { PlaneGeometry } from "three";
import { crane, grass, hills, house, pole, wire } from "./built";
import { cloth, handcart, tram, tree, WHEELS, wheels } from "./tram";
import { Builder, frameOf, life, mix, noise, Person, REST, stride, surface, type Gait, type Lens, type Light, type Pose, type V } from "./short";

/** One street, three times: Hiroshima before 8:15, the same place some minutes later, and Nagasaki three days later. */
export type Town = "hiroshima" | "ruin" | "nagasaki";
export const RAIL = 2.5, RIDE = 6;

/** A clear summer morning: the sun stands about 35 degrees high in the east, here to the right. The same light for both cities. */
export const MORNING: Light = filmLights.morning;
/** The view that comes back: Hiroshima, the white, the ash, and Nagasaki. `ahead` is how far it has followed him, `aside` how far it looks to the right. */
export const following = (time: number, ahead: number, aside = 0): Lens => ({
  eye: [0.1 + 0.018 * life(time, 1), 1.3 + 0.012 * life(time, 5) + 0.003 * Math.sin(time * 12), 3.0 - ahead + 0.03 * life(time, 9)],
  look: [aside + 0.05 * life(time, 2.2), 2.0 + 0.04 * life(time, 7), -8 - ahead], fov: 51, focus: 4.1, blur: 0.24,
});

export const ground = (x: number, z: number) => {
  const rail = Math.abs(Math.abs(x - RAIL) - 0.72);
  const rut = Math.exp(-(((x + 0.9) / 0.13) ** 2)) + Math.exp(-(((x - 0.35) / 0.13) ** 2));
  return 0.04 * noise(x * 0.5, 0, z * 0.5) + 0.02 * noise(x * 3, 1, z * 3) + 0.01 * noise(x * 9, 4, z * 9) - 0.022 * rut * (0.5 + noise(x, 2, z * 0.4)) - (rail < 0.1 ? 0.02 : 0);
};

const useTown = (town: Town) => useMemo(() => {
  const b = new Builder();
  const dice = createRandom("street");
  const [ruin, other] = [town === "ruin", town === "nagasaki"];
  const broken = ruin ? 1 : 0;
  for (let i = 0; i < 8; i++) {
    const wide = (other ? [5.6, 6.8, 5.4, 7.0, 6.2, 5.6, 7.4, 6] : [6.6, 5.4, 7.6, 5.8, 6.4, 7.2, 5.6, 6.8])[i] ?? 6;
    const z = [1.5, -5.1, -11.9, -19.0, -25.5, -32.7, -39.5, -46.2][i] ?? 0;
    house(b, { at: [-6.6 - (i % 3) * 0.25, 0, z], yaw: Math.PI / 2, wide: wide - 0.4, deep: 6.4, floors: i === (other ? 1 : 3) ? 1 : 2, seed: i + (other ? 31 : 2), fine: i < 4, broken });
    // Low houses on the sunny side, so that the light reaches the fronts across the street.
    if (i > 2) house(b, { at: [11.2 + (i % 2) * 0.5, 0, z - 6], yaw: -Math.PI / 2, wide: wide - 0.3, deep: 6.2, floors: i === 6 ? 2 : 1, seed: i + (other ? 47 : 21), fine: false, broken });
  }
  b.place([0, 0, 0]);
  let leaf = 0;
  const roll = () => dice.range(`leaf${leaf++}`, 0, 1);
  if (other) {
    // Nagasaki: a wall of big stones on the right, and houses that climb the hill behind it.
    for (let r = 0; r < 5; r++) for (let i = 0; i < 60; i++) { const w = 0.8 + 0.35 * noise(i * 1.9, r, 2); b.box([5.9 + r * 0.05, 0.24 + r * 0.46, 4 - i * 0.92 + (r % 2) * 0.4], [0.5, 0.45, w], "#8C877A", frameOf(0, 0, 0.02 * (i % 3)), 0.68 + 0.6 * noise(i * 3.3, r * 2, 7)); }
    b.box([8.4, 2.3, -24], [5, 0.12, 58], "#6C6B4B");
    for (let i = 0; i < 26; i++) {
      const x = 16 + 26 * noise(i * 3.1, 2, 5), z = -34 - i * 3.6, y = 3.5 + (x - 14) * 0.5 + i * 0.35;
      house(b, { at: [i % 3 === 0 ? -x - 2 : x, y, z], yaw: -Math.PI / 2 + 0.6 * (noise(i, 1, 1) - 0.5), wide: 6.4, deep: 5.6, floors: 1, seed: i + 60, fine: false });
    }
    b.place([0, 0, 0]);
    for (const [x, z, h] of [[8.4, -3, 5], [8.8, -9.5, 6.2], [8.2, -16, 5.2], [-10.5, -24, 9], [9, -27, 6.4], [12, -36, 8]] as const) tree(b, [x, x > 0 ? 2.2 : 0, z], h, roll);
  } else {
    for (let i = 0; i < 9; i++) {
      const z = 3 - i * 2.4;
      if (ruin && [2, 3, 6].includes(i)) { for (let q = 0; q < 9; q++) b.box([6.2 + dice.range(`wx${i}-${q}`, -0.7, 0.4), 0.14, z + dice.range(`wz${i}-${q}`, -1.1, 1.1)], [0.4, 0.26, 0.5], "#BDB29A", frameOf(q, 0.3 * (q % 3), 0.2), 0.7); continue; }
      b.box([6.7, 0.85, z], [0.24, 1.7, 2.36], "#D2C8B0", frameOf(0), 0.92 + 0.03 * (i % 4)).box([6.7, 0.25, z], [0.3, 0.5, 2.4], "#7F776A").box([6.7, 1.78, z], [0.62, 0.09, 2.4], "#55595B").box([6.7, 1.87, z], [0.24, 0.12, 2.4], "#4C5054");
    }
    if (ruin) for (const [x, z, h] of [[8.6, -4, 5.2], [9.4, -10.5, 6], [8.3, -15.5, 4.6]] as const) {
      b.tube([[x, 0, z], [x + 0.1, h * 0.4, z + 0.2], [x + 0.2, h * 0.75, z + 0.7]], 0.14, "#3F342B", 8);
      for (let q = 0; q < 7; q++) { const y = h * (0.3 + q * 0.07); b.tube([[x + 0.1, y, z + 0.2], [x + dice.range(`bx${x}${q}`, -1.1, 1.1), y + 0.5, z + 1.1]], 0.04, "#3F342B", 5); }
    }
    else for (const [x, z, h] of [[8.6, -4, 5.2], [9.4, -10.5, 6], [8.3, -15.5, 4.6], [10, 1.5, 5.5], [-10.5, -22, 9], [9, -29, 6]] as const) tree(b, [x, 0, z], h, roll);
  }
  const hooks: V[][] = [];
  if (ruin) {
    // Poles lean away from the city, their wires lie on the road.
    for (const [z, lean] of [[4, 0.1], [-11, 0.34], [-26, 0.16], [-41, 0.5], [-56, 0.2]] as const) { b.place([-2.75, 0, z], 0, lean, 0.08); b.tube([[0, 0, 0], [0, 8.4, 0]], 0.115, "#3E342B", 9).box([0, 8.05, 0.1], [1.9, 0.11, 0.1], "#443930", frameOf(0, 0, 0.12)).box([0.1, 7.45, 0.1], [1.9, 0.11, 0.1], "#443930", frameOf(0, 0, -0.2)); }
    b.place([0, 0, 0]);
    for (let i = 0; i < 4; i++) { const pts: V[] = []; const x0 = -2.4 + i * 0.75; for (let q = 0; q <= 26; q++) { const z = -10.2 - q * 0.9, x = q < 5 ? -2.7 + 0.35 * i * (1 - q / 5) + (x0 + 2.7) * (q / 5) ** 0.7 : x0 + 0.55 * Math.sin(q * 0.5 + i * 2) + 0.3 * Math.sin(q * 1.3 + i); pts.push([x, q < 5 ? 7.2 * (1 - q / 5) ** 2.2 + 0.05 : ground(x, z) + 0.02, z]); } b.tube(pts, 0.012, "#17161A", 4); }
    const tiles = createRandom("fallen");
    for (let i = 0; i < 1500; i++) {
      const near = tiles.range(`n${i}`, 0, 1) ** 2, left = i % 5 !== 0, x = left ? -3.1 + near * 4.6 : 5.9 - near * 3.4, z = 2.6 - 40 * tiles.range(`z${i}`, 0, 1) ** 1.3, s = tiles.range(`s${i}`, 0.05, 0.16);
      b.box([x, ground(x, z) + s * 0.16, z], i % 7 === 0 ? [s * 0.5, 0.03, s * 6] : [s * 1.5, 0.02, s * 1.5], i % 7 === 0 ? "#5F5040" : "#4A4C4D", frameOf(i, 0.35 * ((i % 7) / 7 - 0.4), 0.3 * ((i % 5) / 5 - 0.5)), 0.7 + 0.5 * tiles.range(`c${i}`, 0, 1));
    }
  } else for (const z of [4, -11, -26, -41, -56]) hooks.push(pole(b, [-2.75, 0, z], 8.4));
  if (!other) {
    const arms = [-3, -18, -33, -48].map((z, i): V => {
      if (ruin) b.place([5.4, 0, z], 0, i === 1 ? 0.05 : 0.2 * (i + 1) * 0.6, -0.12).tube([[0, 0, 0], [0, 6.6, 0]], 0.1, "#4B3E32", 8);
      else b.place([0, 0, 0]).tube([[5.4, 0, z], [5.4, 6.6, z]], 0.1, "#5E4D3E", 8).beam([5.4, 6.2, z], [2.3, 6.0, z], 0.05, 0.05, "#3C3934").beam([5.4, 6.5, z], [3.2, 6.05, z], 0.02, 0.02, "#3C3934");
      return [RAIL, 5.85, z];
    });
    if (!ruin) { arms.forEach((a, i) => { const n = arms[i + 1]; if (n) wire(b, a, n, 0.06, 0.012); }); wire(b, [RAIL, 5.85, 14], [RAIL, 5.85, -3], 0.06, 0.012); }
    b.place([0, 0, 0]);
    for (const s of [-1, 1]) b.box([RAIL + s * 0.72, 0.055, -30], [0.065, 0.05, 90], "#A79E8E");
  }
  b.place([0, 0, 0]);
  // Stone edge of the ditch along the houses.
  for (let i = 0; i < 60; i++) b.box([-3.02, 0.06, 3 - i * 0.9], [0.22, 0.14, 0.87], "#9A9384", frameOf(0), 0.85 + 0.3 * noise(i * 2.3, 1, 4));
  if (town === "hiroshima") handcart(b, [-2.4, 0.03, -9.2], 0.12);
  if (other) { hills(b, 150, 70, 5, "#5B7050"); hills(b, 230, 120, 12, "#617A58"); hills(b, 400, 190, 17, "#6B8168"); crane(b, [-46, 4, -210], 0.7, "#5A666A"); }
  else if (!ruin) { hills(b, 190, 30, 3, "#5F6B58"); hills(b, 270, 62, 8, "#66735F"); hills(b, 420, 120, 14, "#6F7C70"); }
  // The street goes on into the town.
  for (let i = 0; i < 14; i++) { const x = (i - 6.5) * 7.5; house(b, { at: [x, 0, -78 - 10 * noise(i, 2, 2)], yaw: 0.2 * (noise(i, 5, 1) - 0.5), wide: 6.8, deep: 6, floors: i % 3 ? 2 : 1, seed: i + 90, fine: false, broken }); }
  b.place([0, 0, 0]);
  for (let i = 0; i < 1500; i++) {
    const s = 0.005 + 0.014 * dice.range(`s${i}`, 0, 1) ** 3, x = dice.range(`x${i}`, -2.7, 5), z = 3 - 28 * dice.range(`z${i}`, 0, 1) ** 1.2;
    b.box([x, ground(x, z) + s * 0.2, z], [s * 1.5, s, s * 1.2], i % 3 ? "#B0A590" : "#948A78", frameOf(i, 0.3 * (i % 5), 0.4 * (i % 3)));
  }
  const g = new Builder();
  const dry = ruin ? ["#4C4636", "#3E3A2E", "#5A513E"] : undefined;
  grass(g, ruin ? 3500 : 7000, (r) => { const left = r() < 0.55; const x = left ? -2.72 + (r() - 0.5) * 0.4 : 4.3 + r() * (other ? 1.2 : 1.9); return [x, 0.01, 3 - r() ** 1.4 * 40]; }, "verge", ruin ? 0.13 : 0.22, dry);
  if (!other) grass(g, 1100, (r) => [RAIL + (r() - 0.5) * 1.2, 0.02, 2 - r() * 32], "between", 0.13, dry);
  const plane = new PlaneGeometry(26, 80, 330, 700);
  plane.rotateX(-Math.PI / 2); plane.translate(0, 0, -34);
  const p = plane.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  plane.computeVertexNormals();
  return { town: b.build(), green: g.build(), plane, hooks };
}, [town]);

const WASHING = [
  [-3.3, 0.55, 0.6, "#E4DECB"], [-4.1, 0.5, 0.5, "#A3ABAB"], [-5.0, 0.9, 0.75, "#D9D0B8"], [-10.4, 0.6, 0.6, "#E8E2D2"], [-11.3, 0.5, 0.55, "#B9A98C"], [-12.0, 1.1, 0.8, "#84908F"], [-13.4, 0.6, 0.55, "#E4DECB"], [-24.6, 1.2, 0.8, "#DDD5C0"], [-26, 0.7, 0.6, "#8C9AA0"],
] as const;
/** What the light wind moves: wires, washing on the rails, cloths over the doors, dust in the sun. Built new for each frame from its time. `gale` is the pressure wave, 0 to 1. */
const useWind = (time: number, hooks: readonly (readonly V[])[], town: Town, ahead: number, gale: number) => {
  const air = useMemo(() => {
    const b = new Builder();
    if (town === "ruin") return b.quad([0, -9, 0], [0.01, -9, 0], [0.01, -9, 0.01], [0, -9, 0.01], "#000000").build();
    const gust = (seed: number) => 0.6 + 0.4 * Math.sin(time * 0.9 + seed) + 0.25 * Math.sin(time * 2.3 + seed * 3);
    hooks.forEach((row, i) => { const next = hooks[i + 1]; if (next) row.forEach((h, k) => { const n = next[k]; if (n) wire(b, h, n, 0.32 + (k % 3) * 0.07 + (0.018 + 0.35 * gale) * Math.sin(time * (1.9 + 14 * gale) + k * 1.3 + i)); }); });
    const hang = (o: V, wide: number, drop: number, color: string, seed: number, much: number, cells = 7) => cloth(b, o, [0, 0, -wide], drop, [1, 0, 0.9 * gale], (u, v) => much * (gust(seed) * (0.5 + 0.5 * v) + 0.35 * Math.sin(time * 3.1 - v * 3.2 + u * 4 + seed)) + gale * drop * (0.95 + 0.25 * Math.sin(time * 40 + v * 5 + seed)), color, cells);
    const second = town === "nagasaki";
    // Towels and a blanket over the rails of the upper floors.
    for (const [z, w, d, c] of WASHING) hang([z < -9 && z > -20 ? -3.54 : -3.29, 3.88, second ? z - 1.1 : z], w, d, second ? "#CFC8B4" : c, z, 0.07);
    // Short plain cloths over two doors, in strips.
    for (const [x, z, c] of second ? ([[-3.75, -12.4, "#6B7466"]] as const) : ([[-3.28, -6.4, "#54677A"], [-3.75, -13.6, "#7A3F33"]] as const)) for (let i = 0; i < 4; i++) hang([x, 2.32, z - i * 0.43], 0.41, 0.62, c, z + i * 0.7, 0.09, 6);
    const dice = createRandom("motes");
    b.place([0, 0, 0]);
    for (let i = 0; i < 260; i++) {
      const [x0, y0, z0, s] = [dice.range(`x${i}`, -2.6, 2), dice.range(`y${i}`, 0.15, 2.9), dice.range(`z${i}`, -14, 1.5), dice.range(`s${i}`, 0.0011, 0.0024)];
      if (z0 > -1.4 - ahead || z0 < -8 - ahead) continue; // only behind him: closer to the lens each grain would become a disc
      const o: V = [x0 + 0.1 * time + 0.05 * Math.sin(time * 0.8 + i), y0 + 0.05 * Math.sin(time * 0.6 + i * 2.1) - 0.02 * time, z0 + 0.06 * Math.sin(time * 0.7 + i * 1.3)];
      b.tri([o[0] - s, o[1] - s, o[2]], [o[0] + s, o[1] - s, o[2]], [o[0], o[1] + s, o[2]], "#FFF0D0", [[0.6, 0.8, 0], [0.6, 0.8, 0], [0.6, 0.8, 0]], 1.5);
    }
    return b.build();
  }, [time, hooks, town, ahead, gale]);
  useEffect(() => () => { air.dispose(); }, [air]);
  return air;
};

/** Houses, road, grass, wires and washing. */
export const Street = ({ town, time, ahead = 0, gale = 0 }: { town: Town; time: number; ahead?: number; gale?: number }) => {
  const built = useTown(town);
  const air = useWind(time, built.hooks, town, ahead, gale);
  const soot = town === "ruin" ? 0.55 : 0;
  return (
    <>
      <mesh geometry={built.plane} material={surface(town === "ruin" ? "#7F7466" : "#A09079", { grain: 0.035, stain: 0.4, bump: 0.5 })} receiveShadow />
      <mesh geometry={built.town} material={surface("town", { painted: true, grain: 0.03, stain: 0.28, bump: 0.18, double: true, soot })} castShadow receiveShadow />
      <mesh geometry={built.green} material={surface("green", { painted: true, grain: 0.1, stain: 0.3, bump: 0, soft: 1.2, double: true })} castShadow receiveShadow />
      <mesh geometry={air} material={surface("air", { painted: true, stain: 0.02, bump: 0, soft: 1.5, double: true })} castShadow receiveShadow frustumCulled={false} />
    </>
  );
};

const RIDERS = [
  { x: 0.55, z: 3.4, turn: 1.4, y: 0.84, shirt: "#D2C9B5", dress: { cap: true } }, { x: 0.7, z: 2.2, turn: 1.9, y: 0.45, shirt: "#6C7682", dress: { woman: true, sleeve: "long" } }, { x: 0.35, z: 1.3, turn: -1.2, y: 0.84, shirt: "#C6BDA6", dress: {} },
  { x: 0.62, z: -1.4, turn: 1.6, y: 0.84, shirt: "#7E7460", dress: { cap: true } }, { x: 0.75, z: -2.7, turn: 1.75, y: 0.45, shirt: "#D8D0BE", dress: { hat: true } }, { x: 0.3, z: -3.7, turn: 0.4, y: 0.84, shirt: "#5F6672", dress: { woman: true, sleeve: "long" } }, { x: 0.15, z: 5.35, turn: 0, y: 0.84, shirt: "#4E5661", dress: { cap: true, sleeve: "long", jacket: true } },
] as const;
/** The streetcar with its riders. `middle` is where it is along the street, `rolled` how far it has come. */
export const Streetcar = ({ middle, rolled, time }: { middle: number; rolled: number; time: number }) => {
  const { car, axle } = useMemo(() => { const [a, b] = [new Builder(), new Builder()]; tram(a); wheels(b); return { car: a.build(), axle: b.build() }; }, []);
  const rock = noise(time * 2.3, 1, 1) - 0.5, nod = noise(time * 3.1, 5, 2) - 0.5;
  return (
    <group position={[RAIL, 0.075, middle]} rotation={[0, Math.PI, 0]}>
      <group position={[0, 0.006 * nod, 0]} rotation={[0.0016 * nod, 0, 0.012 * rock]}>
        <mesh geometry={car} material={surface("car", { painted: true, rough: 0.45, grain: 0.05, stain: 0.24, bump: 0.05, double: true, hold: "self" })} castShadow receiveShadow />
        {RIDERS.map(({ x, z, turn, y, shirt, dress }, i) => <group key={i} rotation={[0, 0, 0.01 * life(time, i)]}><Person at={[-x, y, z]} turn={-turn} size={0.95} cell={0.02} pose={REST} dress={dress} cloth={{ shirt }} /></group>)}
      </group>
      {WHEELS.map((z) => <mesh key={z} geometry={axle} position={[0, 0.33, z]} rotation={[rolled / 0.33, 0, 0]} material={surface("axle", { painted: true, rough: 0.5, bump: 0, hold: "self" })} castShadow receiveShadow />)}
    </group>
  );
};

/** Somebody who walks along the street. `way` is 1 away from us, -1 towards us. */
export const walker = (time: number, x: number, z: number, way: 1 | -1, gait: Gait) => ({
  at: [x, 0, z - way * gait.speed * time] as V, turn: way > 0 ? Math.PI : 0, rest: REST,
  pose: stride(time, { ...gait, ground: (side, ahead) => ground(x - way * side, z - way * ahead) }),
});

const Broom = ({ top, tip }: { top: V; tip: V }) => {
  const b = new Builder();
  b.tube([mix(tip, top, 1.2), mix(top, tip, 0.8)], 0.013, "#B79B66", 6);
  for (let i = 0; i < 22; i++) { const [a, r] = [(i / 22) * 6.283, 0.09 + 0.05 * ((i * 7) % 3)]; b.beam(mix(top, tip, 0.76), [tip[0] + r * Math.cos(a), 0.02, tip[2] + r * Math.sin(a)], 0.008, 0.008, "#8E7549"); }
  return <mesh geometry={b.build()} material={surface("broom", { painted: true, hold: "self" })} castShadow />;
};
/** Somebody sweeps in front of the door: both hands hold the stick, and it pivots where the upper hand is. */
export const Sweeper = ({ at, turn, time }: { at: V; turn: number; time: number }) => {
  const sweep = Math.sin(time * 3.3);
  const top: V = [0.02, 1.12, 0.26], tip: V = [sweep * 0.32, 0.05, 0.72 - 0.06 * Math.abs(sweep)];
  const pose: Pose = { ...REST, leftArm: undefined, rightArm: undefined, hips: [0.02 * sweep, 0.835, 0], pelvis: [0.1 * sweep, 0.08, 0], chest: [0.2 * sweep, 0.3, 0], head: [0.12 * sweep, 0.35, 0], rightHand: top, leftHand: mix(top, tip, 0.36) };
  return (
    <group position={[...at]} rotation={[0, turn, 0]}>
      <Person rest={{ ...REST, leftArm: undefined, rightArm: undefined, chest: [0, 0.3, 0], rightHand: top, leftHand: mix(top, [0, 0.05, 0.72], 0.36) }} cell={0.015} dress={{ woman: true }} cloth={{ shirt: "#D9D2C0", trousers: "#6A5D55" }} pose={pose} />
      <Broom top={top} tip={tip} />
    </group>
  );
};
