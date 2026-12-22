import {
  Echo, Glitch, Glow, MotionBlur, Particles, particles, Spotlight, Stage, Text, useClock, useStyle, type ParticleName,
} from "@motionstudio/engine";

export const ParticlesPreview = () => {
  const { palette } = useStyle();
  return (
    <Stage background="#24364B">
      {(Object.keys(particles) as ParticleName[]).map((kind, i) => {
        const [x, y] = [270 + (i % 4) * 460, 390 + Math.floor(i / 4) * 500];
        const steady = ["smoke", "bubbles", "embers", "sparkles"].includes(kind);
        return (
          <g key={kind}>
            <Particles kind={kind} x={x} y={y} at={steady ? 0 : 0.6} duration={steady ? 2 : 0} count={steady ? 34 : 46} force={kind === "confetti" ? 0.55 : 0.8} />
            <text x={x} y={y + 80} fontSize={34} textAnchor="middle" fill={palette.surface}>{kind}</text>
          </g>
        );
      })}
    </Stage>
  );
};

export const Lighting = () => {
  const { palette } = useStyle();
  return (
    <>
      <Stage>
        <Glow color="#FFC23C" radius={60} strength={1.4}><circle cx={520} cy={500} r={90} fill="#FFE9A8" /></Glow>
        <rect x={1200} y={380} width={260} height={260} rx={24} fill={palette.accent} />
        <rect x={860} y={420} width={180} height={180} rx={24} fill={palette.series[0]} />
      </Stage>
      <Spotlight x={[{ at: 0, value: 520 }, { at: 0.8, value: 1330 }]} y={510} radius={250} strength={0.6} />
    </>
  );
};

export const GlitchPreview = () => (
  <Glitch at={[0.7]} duration={0.5}>
    <Stage />
    <Text size={300}>SIGNAL</Text>
  </Glitch>
);

const Swing = ({ y, color }: { y: number; color: string }) => {
  const { time } = useClock();
  return <circle cx={960 - Math.cos(time * 5.2) * 620} cy={y} r={80} fill={color} />;
};
export const MotionBlurPreview = () => {
  const { palette } = useStyle();
  return (
    <Stage>
      <MotionBlur shutter={0.9} samples={16}><Swing y={330} color={palette.accent} /></MotionBlur>
      <Echo copies={6}><Swing y={720} color={palette.series[0]} /></Echo>
    </Stage>
  );
};
