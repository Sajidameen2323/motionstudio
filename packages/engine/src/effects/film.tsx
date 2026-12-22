import { AbsoluteFill } from "remotion";
import { useClock } from "../core/hooks";
import { createRandom } from "../core/random";

const SIZE = 320;
const noise = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`,
)}")`;

export interface GrainProps {
  /** 0 to 1. Default 0.12. */
  strength?: number;
  /** Changes of pattern per second. 0 is still paper texture. Default 12, like hand-drawn film. */
  rate?: number;
}

/**
 * Film grain or paper texture over the whole frame. Put it last in a scene.
 * @capability effects
 * @preview effects
 * @example <Grain strength={0.1} />
 */
export const Grain = ({ strength = 0.12, rate = 12 }: GrainProps) => {
  const { time } = useClock();
  // One tile, moved to a new place at each step: far cheaper than computing noise for every frame.
  const step = Math.floor(time * rate + 1e-6);
  const random = createRandom("grain");
  return (
    <AbsoluteFill
      style={{
        backgroundImage: noise, mixBlendMode: "overlay", opacity: strength, pointerEvents: "none",
        backgroundPosition: `${random.int(`x${step}`, 0, SIZE)}px ${random.int(`y${step}`, 0, SIZE)}px`,
      }}
    />
  );
};

export interface VignetteProps {
  /** Darkness of the corners, 0 to 1. Default 0.35. */
  strength?: number;
  /** Default black. */
  color?: string;
}

/**
 * Darkens the edges, to hold attention in the middle. Put it above the scene and below `Grain`.
 * @capability effects
 * @preview effects
 * @example <Vignette strength={0.3} />
 */
export const Vignette = ({ strength = 0.35, color = "#000000" }: VignetteProps) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 75% 75% at 50% 50%, transparent 55%, ${color} 130%)`,
      opacity: strength, pointerEvents: "none",
    }}
  />
);
