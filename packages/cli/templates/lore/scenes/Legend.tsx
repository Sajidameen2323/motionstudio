import { AnimeSky, Camera, Layer, Particles, Stage, useFormat } from "@motionstudio/engine";
import { Warden } from "../warden";

export const Legend = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const ground = height * 0.8;
  return (
    <Camera shots={[{ at: 0, zoom: 1.18, y: height * 0.47 }, { at: 4.5, zoom: 1 }]}>
      <Stage>
        <AnimeSky top="#171A38" bottom="#C2503F" orb={{ x: 0.5, y: 0.42, r: 0.33, color: "#FFE3B8" }} seed="gate" />
        <path d={`M ${-width} ${ground + 150 * size} L ${width * 0.2} ${ground + 40 * size} L ${width * 0.42} ${ground - 6 * size} L ${width * 0.6} ${ground} L ${width * 0.8} ${ground + 70 * size} L ${width * 2} ${ground + 190 * size} V ${height * 2} H ${-width} Z`} fill="#0C0914" />
        <g transform={`translate(${width / 2} ${ground + 6 * size}) scale(${0.92 * size})`}><Warden /></g>
        <Layer depth={1.4}><Particles kind="embers" x={width / 2} y={height * 1.05} width={width * 1.3} duration={9} count={110} wind={90} size={1.5} /></Layer>
      </Stage>
    </Camera>
  );
};
