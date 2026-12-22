import { useId, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Freeze, useCurrentFrame } from "remotion";
import { finite, MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import { keyframesAt, type Keyframe } from "../core/motion";
import { createRandom } from "../core/random";
import { useStyle } from "../styles/context";
import { useFormat } from "../timeline/context";

export interface GlowProps {
  /** Colour of the light. Default: the style's accent. */
  color?: string;
  /** How far it reaches, in pixels. Default 30. */
  radius?: number;
  /** 0 is off, 1 is normal, 2 is glaring. Animate it to switch a light on. Default 1. */
  strength?: number;
  children?: ReactNode;
}

/**
 * Makes a drawing shine. Use inside a `Stage`, around only the part that is a light.
 * @capability effects
 * @preview lighting
 * @example <Glow color="#FFD86B" strength={1.2}><circle cx={960} cy={300} r={60} fill="#FFF3C4" /></Glow>
 */
export const Glow = ({ color, radius = 30, strength = 1, children }: GlowProps) => {
  const { palette } = useStyle();
  const level = Math.max(0, finite(strength, "Glow `strength`"));
  const shine = color ?? palette.accent;
  const light = (reach: number, share: number) =>
    `drop-shadow(0 0 ${radius * reach}px color-mix(in srgb, ${shine} ${Math.min(100, level * share)}%, transparent))`;
  return <g style={level > 0 ? { filter: `${light(0.25, 90)} ${light(1, 70)}` } : {}}>{children}</g>;
};

export interface SpotlightProps {
  /** Centre of the light, as a number or as keyframes to follow something. */
  x: number | readonly Keyframe[];
  /** Vertical centre, as a number or as keyframes. */
  y: number | readonly Keyframe[];
  /** Radius in pixels, as a number or as keyframes. Default 260. */
  radius?: number | readonly Keyframe[];
  /** How dark everything else gets, 0 to 1. Keyframes fade it in or out. Default 0.72. */
  strength?: number | readonly Keyframe[];
  /** Width of the soft edge in pixels. Default 40. */
  softness?: number;
  /** Default: a dark version of the style's ink. */
  color?: string;
}

/**
 * Darkens the frame except for one circle, to say "look here". Put it after the stage.
 * @capability effects
 * @preview lighting
 * @example <Spotlight x={1200} y={500} strength={[{ at: 1, value: 0 }, { at: 1.4, value: 0.75 }]} />
 */
export const Spotlight = ({ x, y, radius = 260, strength = 0.72, softness = 40, color }: SpotlightProps) => {
  const { palette } = useStyle();
  const { time } = useClock();
  const now = (value: number | readonly Keyframe[]) => (typeof value === "number" ? finite(value, "Spotlight") : keyframesAt(time, value));
  const reach = Math.max(0, now(radius));
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at ${now(x)}px ${now(y)}px, transparent ${Math.max(0, reach - softness / 2)}px, ${color ?? `color-mix(in srgb, ${palette.ink} 70%, black)`} ${reach + softness / 2}px)`,
        opacity: now(strength), pointerEvents: "none",
      }}
    />
  );
};

export interface GlitchProps {
  /** Moments at which the picture breaks, in seconds. */
  at: readonly number[];
  /** Seconds each one lasts. Default 0.35. */
  duration?: number;
  /** How far parts jump, in pixels. Default 40. */
  strength?: number;
  /** Seconds between jumps. Default 0.066, so each is seen for two frames. */
  hold?: number;
  children?: ReactNode;
}

/**
 * Digital breakup: bands of the picture jump sideways and its colours separate. Wrap a whole scene.
 * For errors, hacks and bad signals. Contents are drawn four times while it lasts, so keep sounds outside.
 * @capability effects
 * @preview glitch
 * @example <Glitch at={[1.2]}><Stage>...</Stage></Glitch>
 */
export const Glitch = ({ at, duration = 0.35, strength = 40, hold = 0.066, children }: GlitchProps) => {
  const { time } = useClock();
  const { width, height } = useFormat();
  const id = useId().replaceAll(":", "");
  const start = at.find((moment) => time >= moment - 1e-6 && time < moment + duration - 1e-6);
  if (start === undefined) return <AbsoluteFill>{children}</AbsoluteFill>;
  const step = Math.floor((time - start) / hold + 1e-6);
  const random = createRandom(`glitch-${start}-${step}`);
  const shift = random.range("split", 0.25, 0.5) * strength;
  // Slightly larger, so that shifting a colour never uncovers the edge of the frame.
  const cover = `scale(${1 + (2 * shift + 2) / width})`;
  const channel = (matrix: string, dx: number) => (
    <>
      <feOffset in="SourceGraphic" dx={dx} result="moved" />
      <feColorMatrix in="moved" values={matrix} />
    </>
  );
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "black" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id={`${id}-warm`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">{channel("1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0", -shift)}</filter>
        <filter id={`${id}-cool`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">{channel("0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0", shift)}</filter>
      </svg>
      <AbsoluteFill style={{ filter: `url(#${id}-warm)`, transform: cover }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ filter: `url(#${id}-cool)`, mixBlendMode: "screen", transform: cover }}>{children}</AbsoluteFill>
      {[0, 1].map((band) => {
        const top = random.range(`top${band}`, 0.05, 0.85) * height;
        const tall = random.range(`tall${band}`, 0.03, 0.12) * height;
        const jump = random.range(`jump${band}`, 0.6, 2) * strength * (band === 0 ? 1 : -1);
        return (
          <AbsoluteFill key={band} style={{ clipPath: `inset(${top}px 0 ${Math.max(0, height - top - tall)}px 0)`, transform: `translateX(${jump}px)` }}>
            {children}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};

const BlurGroup = ({ style, children }: { style: CSSProperties; children?: ReactNode }) => <g style={style}>{children}</g>;

export interface MotionBlurProps {
  /** Share of a frame during which the shutter is open, 0 to 1. Film uses 0.5, the default. */
  shutter?: number;
  /** Pictures averaged per frame. More is smoother and slower. Default 8. */
  samples?: 2 | 4 | 8 | 16;
  /** "g" inside a `Stage`, "div" around a whole scene. Default "g". */
  as?: "g" | "div";
  children?: ReactNode;
}

/**
 * Blurs what moves, like a film camera. Contents are drawn once per sample, so wrap only what is
 * fast, for short moments, and keep sounds and 3D outside.
 * @capability effects
 * @preview motion-blur
 * @example <MotionBlur shutter={0.8}><Ball x={x} /></MotionBlur>
 */
export const MotionBlur = ({ shutter = 0.5, samples = 8, as = "g", children }: MotionBlurProps) => {
  const frame = useCurrentFrame();
  if (![2, 4, 8, 16].includes(samples)) throw new MotionStudioError(`MotionBlur \`samples\` must be 2, 4, 8 or 16, got ${samples}.`);
  const Group = as === "g" ? BlurGroup : AbsoluteFill;
  // Averaged in pairs, and then pairs of pairs. Adding many faint pictures at once would round each
  // of them up and brighten the colours. This also works where the drawing is transparent.
  const average = (first: number, count: number): ReactNode =>
    count === 1 ? (
      <Freeze frame={Math.max(0, frame - (shutter * first) / samples)}>{children}</Freeze>
    ) : (
      <Group style={{ isolation: "isolate" }}>
        {[first, first + count / 2].map((from) => (
          <Group key={from} style={{ opacity: 0.5, mixBlendMode: "plus-lighter" }}>{average(from, count / 2)}</Group>
        ))}
      </Group>
    );
  return average(0, samples);
};

export interface EchoProps {
  /** Number of copies behind it, 1 to 8. Default 4. */
  copies?: number;
  /** Seconds between copies. Default 0.05. */
  gap?: number;
  /** Opacity of the nearest copy. Further ones fade. Default 0.45. */
  strength?: number;
  children?: ReactNode;
}

/**
 * Leaves fading copies behind something fast, such as a dash or a swing. Use inside a `Stage`.
 * @capability effects
 * @preview motion-blur
 * @example <Echo copies={5}><Ball x={x} /></Echo>
 */
export const Echo = ({ copies = 4, gap = 0.05, strength = 0.45, children }: EchoProps) => {
  const frame = useCurrentFrame();
  const { fps } = useClock();
  if (!Number.isInteger(copies) || copies < 1 || copies > 8) {
    throw new MotionStudioError(`Echo \`copies\` must be a whole number from 1 to 8, got ${copies}.`);
  }
  return (
    <>
      {Array.from({ length: copies }, (_, i) => copies - i).map((age) => (
        <g key={age} opacity={strength * (1 - (age - 1) / copies)}>
          <Freeze frame={Math.max(0, frame - age * gap * fps)}>{children}</Freeze>
        </g>
      ))}
      {children}
    </>
  );
};
