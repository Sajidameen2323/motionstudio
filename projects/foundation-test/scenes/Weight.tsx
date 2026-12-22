import {
  keyframesAt, motionAt, squashStretch, Stage, useClock, useMotion, useStyle, velocityAt,
} from "@motionstudio/engine";

const GROUND = 790;
const RADIUS = 80;
const IMPACT = 0.75;
const LAUNCH = 2.55;
const rise = (t: number) => 1 - (1 - t) ** 2;

/** Height of the bottom of the ball above the ground. */
const heightAt = (time: number) =>
  keyframesAt(time, [
    { at: 0.2, value: 960 },
    { at: IMPACT, value: 0, ease: "fall" },
    { at: 1.05, value: 270, ease: rise },
    { at: 1.35, value: 0, ease: "fall" },
    { at: 1.5, value: 70, ease: rise },
    { at: 1.65, value: 0, ease: "fall" },
    { at: LAUNCH, value: 0 },
    { at: 2.85, value: 330, ease: rise },
    { at: 3.15, value: 120, ease: "fall" },
  ]);

/** Deformation from contact with the ground: three landings, then a crouch before the jump. */
const contactAt = (time: number) =>
  keyframesAt(time, [
    { at: IMPACT, value: 0 },
    { at: IMPACT + 0.05, value: -0.42, ease: "enter" },
    { at: IMPACT + 0.16, value: 0 },
    { at: 1.35, value: 0 },
    { at: 1.4, value: -0.22, ease: "enter" },
    { at: 1.5, value: 0 },
    { at: 1.65, value: 0 },
    { at: 1.7, value: -0.1, ease: "enter" },
    { at: 1.9, value: 0 },
    { at: 2.15, value: 0 },
    { at: LAUNCH - 0.06, value: -0.38 },
    { at: LAUNCH + 0.04, value: 0.12, ease: "exit" },
    { at: LAUNCH + 0.3, value: 0 },
  ]);

export const Weight = () => {
  const { palette, type } = useStyle();
  const { time } = useClock();
  const height = heightAt(time);
  const x = motionAt(time, { from: 1380, to: 2080, at: LAUNCH, duration: 0.6, ease: "linear" });
  const stretch = Math.min(0.28, Math.abs(velocityAt(heightAt, time)) / 12000);
  const { scaleX, scaleY } = squashStretch(stretch + contactAt(time));
  const nearness = 1 - Math.min(1, height / 900);

  const titleY = useMotion({ from: 330, to: 0, at: IMPACT, duration: "medium", ease: "overshoot" });
  const line = useMotion({ from: 0, to: 1, duration: "medium" });

  return (
    <Stage>
      <defs>
        <clipPath id="above-ground">
          <rect width={1920} height={GROUND} />
        </clipPath>
      </defs>
      <g clipPath="url(#above-ground)">
        <text
          x={150} y={GROUND - 18 + titleY} fontSize={340} fill={palette.ink}
          fontFamily={`"${type.display}"`} fontWeight={type.displayWeight}
          letterSpacing={`${type.tracking}em`}
        >
          Mass
        </text>
      </g>
      <line
        x1={960 - 840 * line} x2={960 + 840 * line} y1={GROUND} y2={GROUND}
        stroke={palette.ink} strokeWidth={8} strokeLinecap="round"
      />
      <ellipse
        cx={x} cy={GROUND + 34} rx={30 + 70 * nearness} ry={4 + 7 * nearness}
        fill={palette.muted} opacity={0.5 * nearness}
      />
      <g transform={`translate(${x} ${GROUND - 4 - height}) scale(${scaleX} ${scaleY})`}>
        <circle cy={-RADIUS} r={RADIUS} fill={palette.accent} />
      </g>
    </Stage>
  );
};
