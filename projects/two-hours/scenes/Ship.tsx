import { Builder, Film3D, surface, type FilmLens, type Vec3 } from "@motionstudio/engine";
import { useMemo } from "react";
import { EARLY, makeWater, waterMesh, waterValues } from "./ShoreWorld";
import { setUniforms } from "./uniforms";

/** A small freighter of about 60 metres. Bow towards +x. */
const makeShip = () => {
  const b = new Builder(), n = 30;
  const ring = (i: number) => { const u = i / n, bow = Math.max(0, (u - 0.72) / 0.28), stern = Math.max(0, (0.1 - u) / 0.1); return { x: -30 + 60 * u + 0, wide: 5 * (1 - bow ** 2.2) * (1 - 0.25 * stern), top: 4.2 + 2.2 * bow ** 2 + 0.5 * stern, rake: 2.5 * bow }; };
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const a = ring(i), c = ring(i + 1);
    const strip = (y0: number, y1: number, color: string) => {
      const p = (r: typeof a, t: number): Vec3 => [r.x + r.rake * t, -3 + (r.top + 3) * t, s * r.wide * (0.82 + 0.18 * t)];
      const q = [p(a, y0), p(c, y0), p(c, y1), p(a, y1)] as const;
      if (s > 0) b.quad(q[0], q[1], q[2], q[3], color); else b.quad(q[0], q[3], q[2], q[1], color);
    };
    strip(0, 0.47, "#7E3428"); strip(0.47, 0.94, "#243B52"); strip(0.94, 1, "#D8D5CB");
    b.tri([a.x + a.rake, a.top - 0.5, 0], [a.x + a.rake, a.top - 0.5, s * a.wide], [c.x + c.rake, c.top - 0.5, s * c.wide], "#7D6B58"); b.tri([a.x + a.rake, a.top - 0.5, 0], [c.x + c.rake, c.top - 0.5, s * c.wide], [c.x + c.rake, c.top - 0.5, 0], "#7D6B58");
    b.tri([a.x + a.rake, a.top - 0.5, 0], [c.x + c.rake, c.top - 0.5, s * c.wide], [a.x + a.rake, a.top - 0.5, s * a.wide], "#7D6B58"); b.tri([a.x + a.rake, a.top - 0.5, 0], [c.x + c.rake, c.top - 0.5, 0], [c.x + c.rake, c.top - 0.5, s * c.wide], "#7D6B58");
  }
  b.box([-22, 6.4, 0], [9, 5.4, 8.6], "#E6E3DA").box([-22.2, 10.2, 0], [7.4, 2.6, 7.6], "#E6E3DA").box([-21.6, 12.6, 0], [6, 2.4, 10], "#EDEAE1").box([-18.55, 12.8, 0], [0.12, 1.1, 9.4], "#1D2830");
  b.box([-25.2, 14.6, 0], [2.6, 3.6, 2.2], "#B4532F").tube([[-20.6, 13.6, 0], [-20.6, 18, 0]], 0.16, "#D8D5CB");
  for (const y of [6.2, 8, 10.4]) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box([-25 + i * 1.5, y, s * (y > 10 ? 3.82 : 4.32)], [0.7, 0.7, 0.06], "#1D2830");
  for (const x of [-10, 1.5, 13]) { b.box([x, 4.5, 0], [9.4, 1.5, 7.2], "#9A9C92"); for (let i = 0; i < 4; i++) b.box([x - 3.5 + i * 2.3, 5.3, 0], [0.18, 0.18, 7.2], "#7F827A"); }
  for (const x of [-4.3, 7.4]) { b.tube([[x, 4, 0], [x, 14.5, 0]], 0.42, "#D9B25C", 10); b.tube([[x, 12.5, 0], [x + 9, 9.5, 0]], 0.22, "#D9B25C", 8); }
  return b.build();
};

/** The long, low swell of the wave in deep water. It takes many minutes to pass, so nobody on board can tell it from the sea. */
const swellAt = (x: number, z: number, time: number) =>
  0.5 * Math.sin((z + time * 5) * 0.045) + 0.16 * Math.sin(z * 0.23 + x * 0.09 + time * 1.2) + 0.1 * Math.sin(x * 0.31 - z * 0.12 + time * 1.5);

export const Ship = ({ time }: { time: number }) => {
  const ship = useMemo(() => makeShip(), []), water = useMemo(() => makeWater(), []);
  const sea = useMemo(() => waterMesh((x, z) => swellAt(x, z, time), () => [-1, 6], 90), [time]);
  const lens: FilmLens = { eye: [14 - time * 0.45, 13, 88], look: [2, 9, 0], fov: 46, focus: 88, blur: 0 };
  const light = { ...EARLY, sun: [5.5, 3.6, -7] as const, haze: "#B9B4AC", thick: 0.0006, horizon: "#C9BBA8", exposure: 0.84 };
  setUniforms(water.uniforms, waterValues(lens, light, time));
  return (
    <Film3D time={time} light={light} lens={lens} area={42} middle={[0, 0, 0]}>
      <mesh geometry={sea} material={water} frustumCulled={false} />
      <group position={[-3 + time * 0.35, swellAt(0, 0, time) * 0.8 - 0.3, 0]} rotation={[0.012 * Math.sin(time * 0.9), -0.98, 0.01 * Math.sin(time * 0.7 + 1)]}>
        <mesh geometry={ship} material={surface("ship", { painted: true, hold: "self", grain: 0.2, stain: 0.2, rough: 0.55, double: true })} castShadow receiveShadow />
      </group>
    </Film3D>
  );
};
