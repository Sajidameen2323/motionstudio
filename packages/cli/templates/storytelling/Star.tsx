import { Glow, oscillate, useClock } from "@motionstudio/engine";

/** The star, about 110 pixels wide. Draw it inside a moved group. */
export const Star = ({ scale = 1, strength = 1 }: { scale?: number; strength?: number }) => {
  const { time } = useClock();
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * 2 * Math.PI - Math.PI / 2;
    const reach = i % 2 === 0 ? 56 : 27;
    return `${Math.cos(angle) * reach},${Math.sin(angle) * reach}`;
  }).join(" ");
  return (
    <g transform={`scale(${scale}) rotate(${oscillate(time, { period: 2.6, amplitude: 8 })})`}>
      <Glow color="#FFD65C" radius={38} strength={strength * (1 + oscillate(time, { period: 1.9, amplitude: 0.25 }))}>
        <polygon points={points} fill="#FFD65C" stroke="#FFF1B8" strokeWidth={9} strokeLinejoin="round" />
      </Glow>
      <circle cx={-11} cy={-1} r={4.5} fill="#5A3A12" /><circle cx={11} cy={-1} r={4.5} fill="#5A3A12" />
    </g>
  );
};
