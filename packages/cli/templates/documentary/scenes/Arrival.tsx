import { Camera, Environment, groundOf, Stage, Text, useClock, useCue, useFormat } from "@motionstudio/engine";
import { ice } from "../ice";

export const Arrival = () => {
  const { width, height } = useFormat();
  const { time, duration } = useClock();
  const size = Math.min(width, height) / 1080;
  const ground = groundOf({ width, height });
  const later = useCue("Scott");
  // Cloth: each part of the flag follows the one nearer to the pole a moment later.
  const wave = (x: number) => Math.sin(time * 5 - x / 38) * x * 0.07;
  const edge = Array.from({ length: 13 }, (_, i) => i * 18);
  const band = (top: number, bottom: number) =>
    `M ${edge.map((x) => `${x} ${top + wave(x)}`).join(" L ")} L ${edge.toReversed().map((x) => `${x} ${bottom + wave(x)}`).join(" L ")} Z`;
  const column = (left: number, right: number) =>
    `M ${left} ${wave(left)} L ${right} ${wave(right)} L ${right} ${150 + wave(right)} L ${left} ${150 + wave(left)} Z`;
  return (
    <>
      <Camera shots={[{ at: 0, x: width * 0.5, zoom: 1.2 }, { at: duration, x: width * 0.52, y: height * 0.56, zoom: 1.4, ease: "linear" }]}>
        <Stage>
          <Environment place={ice} weather="snow">
            <g transform={`translate(${width * 0.6} ${ground + 30 * size}) scale(${size})`}>
              <path d="M 0 0 V -420" stroke="#4A3527" strokeWidth={12} strokeLinecap="round" />
              <g transform="translate(5 -410)">
                <path d={band(0, 150)} fill="#BA2F2B" />
                <path d={band(52, 98)} fill="#FFFFFF" /><path d={column(56, 102)} fill="#FFFFFF" />
                <path d={band(64, 86)} fill="#26407A" /><path d={column(68, 90)} fill="#26407A" />
              </g>
            </g>
          </Environment>
        </Stage>
      </Camera>
      <Text x={width * 0.08} y={height * 0.24} width={width * 0.8} align="left" size={96 * size} reveal="drift" by="all" at={0.8} out={later - 0.3}>14 December 1911</Text>
      <Text x={width * 0.08} y={height * 0.24} width={width * 0.8} align="left" size={96 * size} reveal="drift" by="all" at={later + 0.4}>17 January 1912</Text>
    </>
  );
};
