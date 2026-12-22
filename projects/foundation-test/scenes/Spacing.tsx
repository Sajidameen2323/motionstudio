import {
  motionAt, Stage, useClock, useMotion, useStagger, useStyle, type EaseName,
} from "@motionstudio/engine";

const LANES: EaseName[] = ["linear", "move", "snap", "overshoot"];
const START = 600;
const END = 1620;
const TRAVEL = 1.5;

const Lane = ({ ease, index }: { ease: EaseName; index: number }) => {
  const { palette } = useStyle();
  const { time } = useClock();
  const color = [palette.accent, palette.series[0], palette.series[2], palette.series[1]][index];
  const at = 0.55;
  const y = 450 + index * 135;
  const arriveAt = useStagger({ gap: "normal", at: -0.12 })(index);
  const reveal = useMotion({ from: 0, to: 1, at: arriveAt, duration: "medium" });
  const leaveAt = useStagger({ gap: "normal", at: 2.75 })(index);
  const leave = useMotion({ from: 0, to: 560, at: leaveAt, duration: "medium", ease: "anticipate" });

  const positionAt = (t: number) =>
    motionAt(t, { from: START, to: END, at, duration: TRAVEL, ease });
  // One mark every two frames at 30 fps: wide gaps are fast, tight gaps are slow.
  const marks = Array.from({ length: Math.round(TRAVEL * 15) + 1 }, (_, i) => at + i / 15);
  const x = START - 760 * (1 - reveal) + positionAt(time) - START + leave;

  return (
    <g>
      <text x={150} y={y + 14} fontSize={44} fill={palette.ink} opacity={reveal}>
        {ease}
      </text>
      {marks
        .filter((mark) => mark <= time)
        .map((mark) => (
          <circle
            key={mark} cx={positionAt(mark)} cy={y} r={9} fill={color}
            opacity={0.55 * (1 - Math.min(1, Math.max(0, leave / 400)))}
          />
        ))}
      <circle cx={x} cy={y} r={40} fill={color} />
    </g>
  );
};

export const Spacing = () => {
  const { palette, type } = useStyle();
  const y = useMotion({ from: 220, to: 0, at: -0.12, duration: "medium" });
  return (
    <Stage>
      <defs>
        <clipPath id="title-line">
          <rect width={1920} height={330} />
        </clipPath>
      </defs>
      <g clipPath="url(#title-line)">
        <text
          x={150} y={270 + y} fontSize={190} fill={palette.ink} fontFamily={`"${type.display}"`}
          fontWeight={type.displayWeight} letterSpacing={`${type.tracking}em`}
        >
          Spacing
        </text>
      </g>
      {LANES.map((ease, index) => (
        <Lane key={ease} ease={ease} index={index} />
      ))}
    </Stage>
  );
};
