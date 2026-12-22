import {
  Burst, Camera, Captions, keyframesAt, Layer, Sound, squashStretch, Stage, useClock, useCue, useStyle,
  velocityAt,
} from "@motionstudio/engine";

const GROUND = 820;
const TOP = 150;
const RADIUS = 80;

export const Weight = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const start = useCue("fall");
  // Lands on the word that names the result.
  const land = useCue("weight");
  const yAt = (t: number) =>
    keyframesAt(t, [
      { at: start, value: TOP },
      { at: land, value: GROUND - RADIUS, ease: "fall" },
      { at: land + 0.17, value: GROUND - RADIUS - 46, ease: "enter" },
      { at: land + 0.34, value: GROUND - RADIUS, ease: "fall" },
    ]);
  const contact = keyframesAt(time, [
    { at: land, value: 0 },
    { at: land + 0.04, value: -0.32, ease: "enter" },
    { at: land + 0.15, value: 0.06 },
    { at: land + 0.34, value: -0.1 },
    { at: land + 0.6, value: 0 },
  ]);
  const speed = Math.abs(velocityAt(yAt, time));
  const { scaleX, scaleY } = squashStretch(Math.min(0.16, speed / 7000) * (time < land ? 1 : 0) + contact);
  const y = yAt(time);
  const steps = 8;
  return (
    <>
      <Camera shots={[{ at: 0 }, { at: land, zoom: 1.1, ease: "linear" }]} shake={[{ at: land, strength: 26 }]}>
        <Stage>
          <Layer depth={0.5}><circle cx={1560} cy={250} r={110} fill={palette.series[1]} /></Layer>
          <rect x={-400} y={GROUND} width={2720} height={800} fill={palette.series[0]} />
          {/* Where it was at equal intervals: the gaps grow as it speeds up. */}
          {Array.from({ length: steps }, (_, i) => {
            const at = start + ((land - start) * i) / steps;
            return time > at + 0.12 ? (
              <g key={i}>
                <circle cx={960} cy={yAt(at)} r={RADIUS} fill="none" stroke={palette.muted} strokeWidth={4} />
                <line x1={1090} x2={1150} y1={yAt(at)} y2={yAt(at)} stroke={palette.ink} strokeWidth={6} strokeLinecap="round" />
              </g>
            ) : null;
          })}
          <Burst x={960} y={GROUND - 20} at={land} radius={420} count={18} color={palette.ink} />
          <g transform={`translate(960 ${y + RADIUS}) scale(${scaleX} ${scaleY})`}>
            <circle cy={-RADIUS} r={RADIUS} fill={palette.accent} />
          </g>
        </Stage>
      </Camera>
      <Captions />
      <Sound name="riser" at={land - 0.02} volume={0.3} />
      <Sound name="thud" at={land} volume={0.9} />
    </>
  );
};
