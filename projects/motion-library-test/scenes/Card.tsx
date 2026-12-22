import { useStyle } from "@motionstudio/engine";

export const CARD = { width: 300, height: 400, radius: 42, rise: 240 };

/** Height of the bouncing ball at `u`, from 0 at one bounce to 1 at the next. */
export const bounce = (u: number) => 4 * u * (1 - u);

/** Distance of the ball's centre from the card's centre, downwards. */
export const ballY = (u: number) => 130 - CARD.radius - bounce(u) * CARD.rise + 20;

/** One still picture: a ball caught somewhere in its bounce. */
export const Card = ({ x, y, u }: { x: number; y: number; u: number }) => {
  const { palette, shape } = useStyle();
  const { width, height, radius } = CARD;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={shape.radius * 2} fill={palette.surface} />
      <line x1={-width / 2 + 40} x2={width / 2 - 40} y1={150} y2={150} stroke={palette.ink} strokeWidth={6} strokeLinecap="round" />
      <circle cy={ballY(u)} r={radius} fill={palette.accent} />
    </g>
  );
};
