import type { ReactNode } from "react";
import { createRandom, Move3D, oscillate, Solid, Stage, useClock, useFormat, type Vec3 } from "@motionstudio/engine";

const rng = createRandom("stars");
const STARS = Array.from({ length: 130 }, (_, i) => ({ x: rng.range(`x${i}`, 0, 1), y: rng.range(`y${i}`, 0, 1), r: rng.range(`r${i}`, 1.2, 3.8), phase: rng.range(`p${i}`, 0, 1) }));

/** A quiet night sky. */
export const Sky = ({ children }: { children?: ReactNode }) => {
  const { time } = useClock();
  const { width, height } = useFormat();
  return (
    <Stage background="#121A3E">
      {STARS.map((star, i) => <circle key={i} cx={star.x * width} cy={star.y * height} r={star.r} fill="#DCE4FF" opacity={0.6 + oscillate(time, { period: 3 + star.phase * 3, amplitude: 0.3, phase: star.phase })} />)}
      {children}
    </Stage>
  );
};

/** Land: middle as latitude and longitude, and half its width, all in degrees. Overlapping pieces make a continent. */
const LAND: readonly (readonly [lat: number, lon: number, wide: number])[] = [
  [48, -100, 22], [36, -92, 15], [58, -78, 13], [20, -100, 9], [-6, -62, 15], [-20, -60, 13], [-38, -68, 8],
  [12, 8, 17], [4, 24, 15], [-18, 24, 13], [50, 14, 12], [58, 40, 17], [46, 70, 19], [58, 100, 20], [32, 100, 15], [20, 78, 9],
  [-25, 134, 14], [-22, 122, 9], [72, -40, 10], [38, 137, 5], [-20, 47, 5],
];
/** How far a piece of land stands out of the sea, as a share of the radius. */
const RISE = 0.018;

/** The Earth, centred on 0,0,0. Each piece of land is a ball nearly as large as the Earth, set slightly off its middle. */
export const Earth = ({ radius, spin = 0 }: { radius: number; spin?: number }) => (
  <Move3D rotation={[0, spin, 0]}>
    <Solid shape="ball" size={radius * 2} finish="plastic" color="#2F8FD8" />
    {LAND.map(([lat, lon, wide], i) => {
      const [a, b, c] = [lat, lon, wide].map((degrees) => (degrees * Math.PI) / 180) as [number, number, number];
      const off = (RISE + RISE ** 2 / 2) / (1 + RISE - Math.cos(c));
      const at: Vec3 = [Math.cos(a) * Math.sin(b) * off * radius, Math.sin(a) * off * radius, Math.cos(a) * Math.cos(b) * off * radius];
      return <Solid key={i} shape="ball" size={(1 + RISE - off) * 2 * radius} position={at} finish="matte" color="#58B868" />;
    })}
    <Solid shape="ball" size={1.9 * radius} position={[0, -0.072 * radius, 0]} finish="matte" color="#FFFFFF" />
  </Move3D>
);

/** The space station, about 2.4 wide, centred on 0,0,0. */
export const Station = () => (
  <group>
    <Solid shape="capsule" size={[0.5, 1.3, 0.5]} rotation={[0, 0, 90]} finish="plastic" color="#F4F6FA" />
    <Solid shape="capsule" size={[0.42, 1, 0.42]} rotation={[90, 0, 0]} finish="plastic" color="#DDE3EE" />
    <Solid shape="box" size={[2.3, 0.07, 0.07]} position={[0, 0.2, 0]} finish="metal" color="#C5CEDB" />
    {[-1.05, -0.72, 0.72, 1.05].map((x) => (
      <Solid key={x} shape="box" size={[0.27, 1.15, 0.03]} position={[x, 0.2, 0]} rotation={[-24, 0, 0]} round={0.01} finish="plastic" color="#FFB238" />
    ))}
  </group>
);

/** An astronaut about 620 tall, centred on 0,0. `wave` from 0 to 1 lifts the right arm. */
export const Astronaut = ({ wave = 0 }: { wave?: number }) => {
  const { time } = useClock();
  const drift = (period: number, amplitude: number, phase = 0) => oscillate(time, { period, amplitude, phase });
  const limb = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const part = (d: string, width: number, key: string) => (
    <g key={key} {...limb}><path d={d} stroke="#101632" strokeWidth={width + 14} /><path d={d} stroke="#F2F5FB" strokeWidth={width} /></g>
  );
  const armR = 34 - wave * (84 + drift(0.7, 13));
  return (
    <g>
      <rect x={-128} y={-96} width={256} height={236} rx={56} fill="#B9C4DC" stroke="#101632" strokeWidth={8} />
      {part(`M -46 130 Q ${-74 + drift(4, 10)} 210 ${-52 + drift(4, 18)} 276`, 78, "legL")}
      {part(`M 46 130 Q ${96 + drift(4, 8, 0.3)} 196 ${72 + drift(4, 16, 0.3)} 264`, 78, "legR")}
      <path d={`M ${-92 + drift(4, 18)} 286 h 84 M ${32 + drift(4, 16, 0.3)} 274 h 84`} stroke="#101632" strokeWidth={56} {...limb} />
      <path d={`M ${-92 + drift(4, 18)} 286 h 84 M ${32 + drift(4, 16, 0.3)} 274 h 84`} stroke="#8C9BC4" strokeWidth={42} {...limb} />
      <g transform={`rotate(${drift(5, 6)} -90 -30)`}>
        {part("M -88 -30 Q -180 10 -206 -54", 62, "armL")}
        <circle cx={-210} cy={-76} r={36} fill="#FF6B6B" stroke="#101632" strokeWidth={8} />
      </g>
      <g transform={`rotate(${armR} 90 -30)`}>
        {part("M 88 -30 Q 170 -24 214 4", 62, "armR")}
        <circle cx={228} cy={12} r={36} fill="#FF6B6B" stroke="#101632" strokeWidth={8} />
      </g>
      <path d="M -104 -62 Q 0 -108 104 -62 L 96 128 Q 0 172 -96 128 Z" fill="#F2F5FB" stroke="#101632" strokeWidth={8} strokeLinejoin="round" />
      <rect x={-54} y={16} width={108} height={66} rx={12} fill="#C9D3EA" stroke="#101632" strokeWidth={7} />
      <circle cx={-26} cy={49} r={11} fill="#FF6B6B" /><circle cx={4} cy={49} r={11} fill="#FFC23D" /><circle cx={32} cy={49} r={9} fill="#4FE0C0" />
      <circle cy={-182} r={136} fill="#F2F5FB" stroke="#101632" strokeWidth={8} />
      <rect x={-104} y={-262} width={208} height={158} rx={76} fill="#26386F" stroke="#101632" strokeWidth={8} />
      <g fill="#FFFFFF"><circle cx={-36} cy={-186} r={17} /><circle cx={36} cy={-186} r={17} /></g>
      <g fill="#101632"><circle cx={-32 + drift(6, 4)} cy={-184} r={8} /><circle cx={40 + drift(6, 4)} cy={-184} r={8} /></g>
      <path d="M -24 -146 Q 0 -126 24 -146" fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" />
      <path d="M -72 -216 Q -58 -242 -26 -246" fill="none" stroke="#9FB4F0" strokeWidth={12} strokeLinecap="round" />
    </g>
  );
};
