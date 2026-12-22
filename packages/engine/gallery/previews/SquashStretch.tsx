import {
  keyframesAt, squashStretch, Stage, useClock, useStyle, velocityAt,
} from "@motionstudio/engine";

const GROUND = 860;
const RADIUS = 110;
const heightAt = (time: number) =>
  keyframesAt(time % 1, [
    { at: 0, value: 0 },
    { at: 0.5, value: 560, ease: (t) => 1 - (1 - t) ** 2 },
    { at: 1, value: 0, ease: "fall" },
  ]);

export const SquashStretch = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const speed = Math.abs(velocityAt(heightAt, time));
  const ball = (x: number, amount: number, color: string) => {
    const { scaleX, scaleY } = squashStretch(amount);
    return (
      <g transform={`translate(${x} ${GROUND - heightAt(time)}) scale(${scaleX} ${scaleY})`}>
        <circle cy={-RADIUS} r={RADIUS} fill={color} />
      </g>
    );
  };
  return (
    <Stage>
      <line x1={300} x2={1620} y1={GROUND} y2={GROUND} stroke={palette.ink} strokeWidth={6} />
      {ball(700, 0, palette.muted)}
      {ball(1220, speed / 7000, palette.accent)}
    </Stage>
  );
};
