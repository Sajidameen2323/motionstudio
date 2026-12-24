import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { finite, MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import { motionAt } from "../core/motion";
import { createRandom } from "../core/random";
import { useStyle } from "../styles/context";
import { useFormat } from "../timeline/context";

export interface SpeedLinesProps {
  /** "focus" runs to a point and leaves it free, "side" flies past behind a moving figure. Default "focus". */
  kind?: "focus" | "side";
  /** Point that stays free, in pixels. Default: the middle of the frame. */
  x?: number;
  /** Vertical position of that point. Default: the middle of the frame. */
  y?: number;
  /** Radius that stays free around the point, in pixels. Default: 38% of the short side. */
  clear?: number;
  /** Seconds into the scene at which they appear. Default 0. */
  at?: number;
  /** How long they are seen, in seconds. Default: until the scene ends. */
  seconds?: number;
  /** Default 90. */
  count?: number;
  /** Direction of "side" lines in degrees. Default 0, level. */
  angle?: number;
  /** Default: the style's ink. */
  color?: string;
  /** Default 0.9. */
  opacity?: number;
}

/**
 * Lines of speed and force, drawn anew twelve times a second as in anime. For one strong moment, not as wallpaper. Use inside a `Stage`.
 * @capability anime
 * @preview anime-action
 * @example <SpeedLines x={960} y={480} at={strike} seconds={0.6} />
 */
export const SpeedLines = ({ kind = "focus", x, y, clear, at = 0, seconds = Infinity, count = 90, angle = 0, color, opacity = 0.9 }: SpeedLinesProps) => {
  const { palette } = useStyle();
  const { time } = useClock();
  const { width, height } = useFormat();
  if (!Number.isInteger(count) || count < 1 || count > 400) throw new MotionStudioError(`SpeedLines \`count\` must be a whole number from 1 to 400, got ${count}.`);
  if (time < finite(at, "SpeedLines `at`") || time >= at + seconds) return null;
  const drawing = Math.floor(time * 12 + 1e-6);
  const random = createRandom(`speed-${drawing}`);
  const short = Math.min(width, height);
  const [cx, cy, far] = [x ?? width / 2, y ?? height / 2, Math.hypot(width, height)];
  const paths = Array.from({ length: count }, (_, i) => {
    if (kind === "side") {
      const [left, long, thick] = [random.range(`x${i}`, -far * 0.6, far * 0.4), random.range(`l${i}`, 0.15, 0.7) * far, random.range(`w${i}`, 0.0008, 0.006) * short];
      const top = random.range(`y${i}`, -far / 2, far / 2);
      return `M ${left} ${top} L ${left + long * 0.4} ${top - thick} L ${left + long} ${top} L ${left + long * 0.4} ${top + thick} Z`;
    }
    const turn = ((i + random.range(`a${i}`, -0.45, 0.45)) / count) * 2 * Math.PI;
    const inner = (clear ?? short * 0.38) * random.range(`r${i}`, 1, 1.55);
    const thick = random.range(`w${i}`, 0.0015, 0.012);
    const point = (radius: number, spread: number) => `${cx + Math.cos(turn + spread) * radius} ${cy + Math.sin(turn + spread) * radius}`;
    return `M ${point(inner, 0)} L ${point(far, thick)} L ${point(far, -thick)} Z`;
  });
  return <path d={paths.join(" ")} fill={color ?? palette.ink} opacity={opacity} transform={kind === "side" ? `translate(${width / 2} ${height / 2}) rotate(${angle})` : undefined} />;
};

export interface SlashProps {
  /** Where the blade enters, in pixels: [x, y]. */
  from: readonly [number, number];
  /** Where it leaves. */
  to: readonly [number, number];
  /** Seconds into the scene at which it cuts. */
  at: number;
  /** How far the path bows to the side, in pixels. 0 is straight. Default 120. */
  bend?: number;
  /** Greatest thickness, in pixels. Default 26. */
  width?: number;
  /** Colour of the glow around the white middle. Default: the style's accent. */
  color?: string;
  /** Seconds until it is gone. The cut itself takes a quarter of that. Default 0.45. */
  seconds?: number;
}

/**
 * The bright trace of a blade: there almost at once, then it thins out. Use inside a `Stage`, on the frame of the sound.
 * @capability anime
 * @preview anime-action
 * @example <Slash from={[300, 900]} to={[1650, 160]} at={strike} />
 */
export const Slash = ({ from, to, at, bend = 120, width = 26, color, seconds = 0.45 }: SlashProps) => {
  const { palette } = useStyle();
  const { time } = useClock();
  if (finite(seconds, "Slash `seconds`") <= 0) throw new MotionStudioError("Slash `seconds` must be above 0.");
  if (time < finite(at, "Slash `at`") || time >= at + seconds) return null;
  // Already long on its first frame: an anime cut has no slow start.
  const head = motionAt(time, { from: 0.45, to: 1, at, duration: seconds * 0.25, ease: "enter" });
  const tail = motionAt(time, { from: 0, to: 0.75, at: at + seconds * 0.25, duration: seconds * 0.75, ease: "exit" });
  const thin = motionAt(time, { from: 1, to: 0.05, at: at + seconds * 0.2, duration: seconds * 0.8, ease: "move" });
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / long, dx / long];
  const edge = (side: number, thick: number) => Array.from({ length: 25 }, (_, i) => {
    const share = i / 24;
    const t = tail + (head - tail) * share;
    const off = bend * 4 * t * (1 - t) + side * thick * thin * Math.sin(Math.PI * share ** 1.6);
    return `${from[0] + dx * t + nx * off} ${from[1] + dy * t + ny * off}`;
  });
  const blade = (thick: number) => `M ${edge(1, thick).join(" L ")} L ${edge(-1, thick).toReversed().join(" L ")} Z`;
  return (
    <g>
      <path d={blade(width * 1.5)} fill={color ?? palette.accent} opacity={0.35} />
      <path d={blade(width * 0.85)} fill={color ?? palette.accent} />
      <path d={blade(width * 0.45)} fill="#FFFFFF" />
    </g>
  );
};

export interface ImpactFrameProps {
  /** Seconds into the scene at which the blow lands. */
  at: number;
  /** How long the picture stays in two colours. Default 0.13, four frames. At most 0.3: longer reads as a fault. */
  seconds?: number;
  /** What was light becomes this. Default: the style's ink. */
  color?: string;
  /** What was dark becomes this. Default: the style's line colour. */
  dark?: string;
  children?: ReactNode;
}

/**
 * Shows whatever is inside in two hard colours for a few frames, the way anime marks a blow. Put it around the `Camera`
 * or `Stage`. Once or twice in a video: it does not flicker by itself, and several in a row can harm people with epilepsy.
 * @capability anime
 * @preview anime-action
 * @example <ImpactFrame at={strike}><Stage>...</Stage></ImpactFrame>
 */
export const ImpactFrame = ({ at, seconds = 0.13, color, dark, children }: ImpactFrameProps) => {
  const { palette } = useStyle();
  const { time } = useClock();
  if (!(finite(seconds, "ImpactFrame `seconds`") > 0 && seconds <= 0.3)) throw new MotionStudioError(`ImpactFrame \`seconds\` must be above 0 and at most 0.3, got ${seconds}.`);
  const now = time >= finite(at, "ImpactFrame `at`") && time < at + seconds;
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <AbsoluteFill style={now ? { filter: "grayscale(1) contrast(1.6) brightness(1.7) contrast(14)" } : undefined}>{children}</AbsoluteFill>
      {now ? (
        <>
          <AbsoluteFill style={{ backgroundColor: color ?? palette.ink, mixBlendMode: "multiply" }} />
          <AbsoluteFill style={{ backgroundColor: dark ?? palette.line ?? "#000000", mixBlendMode: "lighten" }} />
        </>
      ) : null}
    </AbsoluteFill>
  );
};
