import { followThrough, oscillate, Stage, useClock, useStyle } from "@motionstudio/engine";

const LENGTH = 130;
const swing = (time: number) => oscillate(time, { period: 1.4, amplitude: 32 });

export const FollowThrough = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const link = (order: number): React.ReactNode =>
    order > 5 ? null : (
      <g transform={`rotate(${followThrough(swing, time, order) * (order === 0 ? 1 : 0.5)})`}>
        <line y2={LENGTH} stroke={palette.ink} strokeWidth={34 - order * 4} strokeLinecap="round" />
        <g transform={`translate(0 ${LENGTH})`}>
          <circle r={26 - order * 3} fill={palette.accent} />
          {link(order + 1)}
        </g>
      </g>
    );
  return (
    <Stage>
      <g transform="translate(960 150)">{link(0)}</g>
    </Stage>
  );
};
