import { useMemo } from "react";
import { Builder, surface, type V } from "./short";

const usePaperLamp = () => useMemo(() => {
  const lantern = new Builder();
  lantern.box([0, 0, 0], [0.34, 0.035, 0.34], "#8A6A45");
  for (const x of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) lantern.box([x, 0.15, z], [0.014, 0.3, 0.014], "#5A4028");
  lantern.box([0, 0.3, 0.12], [0.254, 0.014, 0.014], "#5A4028").box([0, 0.3, -0.12], [0.254, 0.014, 0.014], "#5A4028").box([-0.12, 0.3, 0], [0.014, 0.014, 0.254], "#5A4028").box([0.12, 0.3, 0], [0.014, 0.014, 0.254], "#5A4028");
  const paper = new Builder();
  for (let i = 0; i < 40; i++) {
    const [y, shade] = [0.03 + (i + 0.5) * 0.0065, 0.3 + 1.5 * Math.exp(-(((i - 10) / 11) ** 2))];
    for (const [o, f] of [[[0, y, 0.114], 0], [[0, y, -0.114], 0], [[0.114, y, 0], 1], [[-0.114, y, 0], 1]] as const) paper.box(o as unknown as V, f ? [0.002, 0.0066, 0.228] : [0.228, 0.0066, 0.002], "#FFB765", undefined, shade);
  }
  return { lantern: lantern.build(), paper: paper.build() };
}, []);

/** A paper lamp on a wooden foot. In the hall it stands on a table, on the river it floats: the same thing in the same place of the picture. */
export const Lantern = ({ at, turn = [0, 0, 0], glow = 1, seed = 1, time, power = 4.2 }: { at: V; turn?: V; glow?: number; seed?: number; time: number; power?: number }) => {
  const { lantern, paper } = usePaperLamp();
  return (
    <group position={[...at]} rotation={[...turn]}>
      <mesh geometry={lantern} material={surface("lantern", { painted: true, double: true, hold: "self" })} />
      <mesh geometry={paper}><meshBasicMaterial vertexColors color={[1.25 * glow, 1.12 * glow, glow]} /></mesh>
      <pointLight position={[0, 0.17, 0]} color="#FFA24E" intensity={glow * (power + 0.12 * Math.sin(time * 9 + seed) * Math.sin(time * 5.3))} distance={9} decay={1.7} />
    </group>
  );
};
