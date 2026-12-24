import { AnimeSky, Camera, Cel, Layer, Particles, Stage, useCue, useFormat } from "@motionstudio/engine";
import { colors, Sword } from "../warden";

export const Grave = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const ground = height * 0.74;
  const nobody = useCue("nobody");
  return (
    <Camera shots={[{ at: 0, zoom: 1.5, y: height * 0.56 }, { at: nobody, zoom: 1.42, y: height * 0.55 }, { at: nobody + 3, zoom: 1 }]}>
      <Stage>
        <AnimeSky top="#3C4A6E" bottom="#E6B98C" orb={{ x: 0.5, y: 0.6, r: 0.16, color: "#FFF4DC" }} clouds={0.35} ridges={4} ridgeColor="#2B2C4A" wash={0.2} seed="dawn" />
        {/* The gate, closed. It frames the sword once the camera is far enough away. */}
        <g fill="#1B1A33">
          <path d={`M ${width * 0.5 - 520 * size} ${ground + 40} V ${ground - 620 * size} H ${width * 0.5 - 400 * size} V ${ground + 40} Z M ${width * 0.5 + 400 * size} ${ground + 40} V ${ground - 620 * size} H ${width * 0.5 + 520 * size} V ${ground + 40} Z`} />
          <path d={`M ${width * 0.5 - 640 * size} ${ground - 690 * size} Q ${width * 0.5} ${ground - 620 * size} ${width * 0.5 + 640 * size} ${ground - 690 * size} L ${width * 0.5 + 600 * size} ${ground - 600 * size} Q ${width * 0.5} ${ground - 545 * size} ${width * 0.5 - 600 * size} ${ground - 600 * size} Z`} />
        </g>
        <path d={`M ${-width} ${ground + 30 * size} Q ${width * 0.5} ${ground - 40 * size} ${width * 2} ${ground + 30 * size} V ${height * 2} H ${-width} Z`} fill="#14122A" />
        <g transform={`translate(${width / 2} ${ground + 40 * size}) scale(${0.9 * size}) rotate(4)`}>
          <Sword />
          <Cel ink={4} shade={12} rim={colors.rim} rimWidth={3}><path d="M -26 -338 Q 0 -326 28 -338 L 60 -250 L 130 -190 L 76 -196 L 66 -140 L 20 -290 L -16 -300 Z" fill={colors.scarf} /></Cel>
        </g>
        <path d={`M ${-width} ${ground + 60 * size} Q ${width * 0.5} ${ground + 4 * size} ${width * 2} ${ground + 60 * size} V ${height * 2} H ${-width} Z`} fill="#0C0914" />
        <Layer depth={1.4}><Particles kind="embers" x={width / 2} y={height * 1.02} width={width} duration={8} count={40} colors={["#FFF1DC", "#FFC98A"]} /></Layer>
      </Stage>
    </Camera>
  );
};
