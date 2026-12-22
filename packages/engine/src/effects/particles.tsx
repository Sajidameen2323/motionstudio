import type { ReactNode } from "react";
import { finite, MotionStudioError, pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { createRandom } from "../core/random";
import { useStyle } from "../styles/context";

interface Mark {
  size: number;
  color: string;
  /** Share of its life that has passed, 0 to 1. */
  age: number;
  /** Degrees. */
  turn: number;
  /** A fixed number from 0 to 1 that differs per particle. */
  luck: number;
}

interface Kind {
  /** Seconds each one lives. */
  life: readonly [number, number];
  /** Pixels per second at the start. */
  speed: readonly [number, number];
  /** Direction in degrees: 0 is right, -90 is up. */
  angle: number;
  /** Width of the cone, in degrees. */
  spread: number;
  /** Pixels per second squared. Negative rises. */
  gravity: number;
  /** Air resistance. 0 flies on, 5 stops almost at once. */
  drag: number;
  /** Sideways flutter in pixels. */
  sway: number;
  size: readonly [number, number];
  spin: number;
  colors?: readonly string[];
  draw: (mark: Mark) => ReactNode;
}

const fadeOut = (age: number, from = 0.7) => (age < from ? 1 : 1 - (age - from) / (1 - from));
const STAR = "M 0 -1 Q 0.12 -0.12 1 0 Q 0.12 0.12 0 1 Q -0.12 0.12 -1 0 Q -0.12 -0.12 0 -1 Z";

/**
 * Ready-made particles.
 * - `confetti`: paper that flies up, then flutters down. Success and celebration.
 * - `sparks`: short hot streaks. Metal, electricity, a hard hit.
 * - `smoke`: soft puffs that rise and grow. Chimneys, steam, something broken.
 * - `dust`: low puffs to both sides. Footsteps and landings.
 * - `bubbles`: wobble upwards and pop.
 * - `embers`: glowing dots that drift up from a fire.
 * - `sparkles`: twinkling stars. Magic, clean, new.
 * - `drops`: a splash of liquid.
 * @capability effects
 * @preview particles
 * @example <Particles kind="confetti" x={960} y={900} at={1.2} />
 */
export const particles = {
  confetti: {
    life: [2.4, 3.8], speed: [900, 2100], angle: -90, spread: 70, gravity: 950, drag: 1.9, sway: 26, size: [13, 24], spin: 420,
    draw: ({ size, color, age, turn, luck }) => {
      // Paper shows its edge as it tumbles, which reads as flutter.
      const flip = Math.cos(age * (16 + luck * 14) + luck * 6);
      return luck < 0.25
        ? <ellipse rx={size * 0.5} ry={size * 0.5 * Math.max(0.12, Math.abs(flip))} transform={`rotate(${turn})`} fill={color} opacity={fadeOut(age, 0.85)} />
        : <rect x={-size / 2} y={-size * 0.32 * Math.abs(flip)} width={size} height={Math.max(2, size * 0.64 * Math.abs(flip))} transform={`rotate(${turn})`} fill={color} opacity={fadeOut(age, 0.85)} />;
    },
  },
  sparks: {
    life: [0.35, 0.8], speed: [500, 1500], angle: -90, spread: 360, gravity: 1900, drag: 1.4, sway: 0, size: [3, 6], spin: 0,
    colors: ["#FFF3B0", "#FFC93C", "#FF8A1F"],
    draw: ({ size, color, age }) => <path d={`M ${-size * 6 * (1 - age)} 0 L 0 0`} stroke={color} strokeWidth={size * (1 - age * 0.7)} strokeLinecap="round" />,
  },
  smoke: {
    life: [1.8, 3.2], speed: [70, 150], angle: -90, spread: 24, gravity: -26, drag: 0.5, sway: 18, size: [26, 46], spin: 0,
    colors: ["#B9BEC6", "#A5ABB5", "#CDD1D7"],
    draw: ({ size, color, age }) => <circle r={size * (0.45 + age * 1.5)} fill={color} opacity={0.6 * Math.min(1, age * 8) * (1 - age)} />,
  },
  dust: {
    life: [0.45, 0.9], speed: [160, 560], angle: -90, spread: 172, gravity: -60, drag: 5, sway: 0, size: [14, 30], spin: 0,
    colors: ["#E9DCC3", "#D9C9AB"],
    draw: ({ size, color, age }) => <circle r={size * (0.5 + age * 0.8) * (1 - age ** 3)} fill={color} opacity={0.9 * fadeOut(age, 0.4)} />,
  },
  bubbles: {
    life: [2.2, 4], speed: [90, 210], angle: -90, spread: 30, gravity: -50, drag: 0.4, sway: 20, size: [8, 24], spin: 0,
    colors: ["#FFFFFF"],
    draw: ({ size, color, age }) => {
      const pop = age > 0.96 ? 1.35 : Math.min(1, age * 10);
      return (
        <g transform={`scale(${pop})`} opacity={age > 0.96 ? 0.5 : 0.85} fill="none" stroke={color} strokeLinecap="round">
          <circle r={size} strokeWidth={size * 0.13} fill={color} fillOpacity={0.14} />
          {age > 0.96 ? null : <path d={`M ${-size * 0.6} ${-size * 0.12} A ${size * 0.62} ${size * 0.62} 0 0 1 ${-size * 0.12} ${-size * 0.6}`} strokeWidth={size * 0.17} />}
        </g>
      );
    },
  },
  embers: {
    life: [1.4, 3], speed: [80, 260], angle: -90, spread: 36, gravity: -90, drag: 0.6, sway: 30, size: [3, 8], spin: 0,
    colors: ["#FFB347", "#FF7B29", "#FFE08A"],
    draw: ({ size, color, age, luck }) => {
      const glow = (0.7 + 0.3 * Math.sin(age * 40 * (0.5 + luck))) * (1 - age);
      return <><circle r={size * 2.6} fill={color} opacity={glow * 0.22} /><circle r={size} fill={color} opacity={glow} /></>;
    },
  },
  sparkles: {
    life: [0.6, 1.3], speed: [40, 260], angle: -90, spread: 360, gravity: 0, drag: 3, sway: 0, size: [14, 34], spin: 40,
    colors: ["#FFFFFF", "#FFE89A"],
    draw: ({ size, color, age, turn }) => <path d={STAR} transform={`rotate(${turn * 0.1}) scale(${Math.max(0.001, size * Math.sin(Math.PI * age))})`} fill={color} />,
  },
  drops: {
    life: [0.5, 1.1], speed: [350, 1000], angle: -90, spread: 90, gravity: 2600, drag: 0.3, sway: 0, size: [6, 15], spin: 0,
    colors: ["#7CC6F2", "#B8E3FA"],
    draw: ({ size, color, age }) => <ellipse rx={size * 1.35} ry={size * 0.75} fill={color} opacity={fadeOut(age, 0.8)} />,
  },
} satisfies Record<string, Kind>;

export type ParticleName = keyof typeof particles;

export interface ParticlesProps {
  /** Look and behaviour. */
  kind: ParticleName;
  /** Where they come from, in pixels of the video format. */
  x: number;
  /** Vertical position of the source, in pixels of the video format. */
  y: number;
  /** Seconds into the scene at which they start. Default 0. */
  at?: number;
  /** Seconds during which new ones keep appearing. 0 is a single burst. Default 0. */
  duration?: number;
  /** Total number, at most 400. Default 40. */
  count?: number;
  /** Width of the source in pixels. Default 0, a point. */
  width?: number;
  /** Direction in degrees: 0 is right, -90 is up. Default depends on the kind. */
  angle?: number;
  /** Width of the cone they fly into, in degrees. Default depends on the kind. */
  spread?: number;
  /** Multiplies how fast and far they fly. Default 1. */
  force?: number;
  /** Multiplies their size. Default 1. */
  size?: number;
  /** Sideways push in pixels per second squared. Default 0. */
  wind?: number;
  /** Default: natural colours for the kind, or the style's series colours for confetti. */
  colors?: readonly string[];
  /** Change it to get another arrangement. Default "a". */
  seed?: string;
}

/** Distance covered after `t` seconds with air resistance, for a starting speed and a steady push. */
const flight = (speed: number, push: number, drag: number, t: number) => {
  if (drag <= 0) return speed * t + (push * t * t) / 2;
  const eased = (1 - Math.exp(-drag * t)) / drag;
  return speed * eased + (push / drag) * (t - eased);
};

/** Where one particle is, or null when it is not alive. Pure, so every frame can be drawn on its own. */
export const particleAt = (kind: Kind, index: number, time: number, {
  duration = 0, count = 40, width = 0, angle = kind.angle, spread = kind.spread, force = 1, wind = 0, seed = "a",
}: Omit<ParticlesProps, "kind" | "x" | "y">) => {
  const random = createRandom(`particles-${seed}-${index}`);
  const born = duration > 0 ? (index / count) * duration : random.range("born", 0, 0.05);
  const life = random.range("life", ...kind.life);
  const t = time - born;
  if (t < 0 || t >= life) return null;
  const direction = ((angle + random.range("angle", -spread / 2, spread / 2)) * Math.PI) / 180;
  const speed = random.range("speed", ...kind.speed) * force;
  const [vx, vy] = [Math.cos(direction) * speed, Math.sin(direction) * speed];
  const place = (at: number) => ({
    x: flight(vx, wind, kind.drag, at) + Math.sin(at * 5 + index) * kind.sway * Math.min(1, at),
    y: flight(vy, kind.gravity, kind.drag, at),
  });
  const now = place(t);
  const next = place(t + 0.01);
  return {
    x: now.x + random.range("x", -width / 2, width / 2),
    y: now.y,
    heading: (Math.atan2(next.y - now.y, next.x - now.x) * 180) / Math.PI,
    age: t / life,
    turn: random.range("turn", 0, 360) + kind.spin * t * random.range("spin", -1, 1),
    size: random.range("size", ...kind.size),
    luck: random.range("luck", 0, 1),
  };
};

/**
 * Many small things flying, rising or falling from one place. Use inside a `Stage`.
 * Tie them to a cause: a landing, a success, a fire.
 * @capability effects
 * @preview particles
 * @example <Particles kind="smoke" x={1200} y={300} duration={4} count={30} wind={40} />
 */
export const Particles = ({ kind: name, x, y, at = 0, size = 1, colors, ...options }: ParticlesProps) => {
  const { palette } = useStyle();
  const { time } = useClock();
  const kind = pick<Kind>(particles, name, "particles");
  const count = options.count ?? 40;
  if (!Number.isInteger(count) || count < 1 || count > 400) {
    throw new MotionStudioError(`Particles \`count\` must be a whole number from 1 to 400, got ${count}.`);
  }
  if (colors?.length === 0) throw new MotionStudioError("Particles `colors` must not be empty.");
  const all = colors ?? kind.colors ?? [...palette.series, palette.accent];
  const since = time - finite(at, "particles `at`");
  return (
    <g transform={`translate(${finite(x, "particles `x`")} ${finite(y, "particles `y`")})`}>
      {Array.from({ length: count }, (_, i) => {
        const now = particleAt(kind, i, since, options);
        if (!now) return null;
        const aimed = name === "sparks" || name === "drops" ? ` rotate(${now.heading})` : "";
        return (
          <g key={i} transform={`translate(${now.x} ${now.y})${aimed}`}>
            {kind.draw({ ...now, size: now.size * size, color: all[i % all.length] as string })}
          </g>
        );
      })}
    </g>
  );
};
