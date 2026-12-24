import { Img } from "remotion";
import { Layer, useHasCamera } from "../camera/camera";
import { finite, MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import { motionAt } from "../core/motion";
import { oscillate } from "../core/principles";
import { useFormat } from "../timeline/context";

export interface PlateProps {
  /** A finished picture in `public/`: `asset("art/castle.png")`. */
  src: string;
  /**
   * A figure with a transparent background: its height in pixels, and where the middle of its lower edge stands.
   * Default: the picture fills the frame.
   */
  figure?: { x: number; y: number; height: number };
  /** The point of a full picture that always stays in view, as shares of the picture. Default [0.5, 0.5]. */
  focus?: readonly [number, number];
  /** Size at the start and the end of the scene. A slow push gives a still picture time to be read. Default [1.04, 1.12]. */
  push?: readonly [number, number];
  /** Inside a `Camera`: 0 is fixed to the screen, 0.3 far away, 1 the subject, 1.4 close to the lens. Default 1. */
  depth?: number;
  /** Breathing and wind for a figure, 0 to 1. Default 0 for a full picture, 0.5 for a figure. */
  life?: number;
}

/**
 * Brings a finished painting to life: a slow push, depth and breathing. For art that the user has, or that an image generator
 * made. Several on top of each other, from far to near, give a shot with depth. Place it beside a `Stage`, not inside it.
 * @capability anime
 * @preview anime-plate
 * @example <Camera shots={shots}><Plate src={asset("art/valley.png")} depth={0.3} /><Plate src={asset("art/hero.png")} figure={{ x: 960, y: 1120, height: 980 }} /></Camera>
 */
export const Plate = ({ src, figure, focus = [0.5, 0.5], push = figure ? [1, 1] : [1.04, 1.12], depth = 1, life = figure ? 0.5 : 0 }: PlateProps) => {
  const { width, height } = useFormat();
  const { time, duration } = useClock();
  const hasCamera = useHasCamera();
  const [first, last] = push;
  if (!figure && Math.min(first, last) < 1) throw new MotionStudioError("Plate `push` must be 1 or more, or the picture no longer fills the frame.");
  const zoom = motionAt(time, { from: first, to: last, duration, ease: "linear" });
  const breath = 1 + oscillate(time, { period: 3.6, amplitude: 0.006 * finite(life, "Plate `life`") });
  const sway = oscillate(time, { period: 5.2, amplitude: 0.5 * life });
  const place = `${focus[0] * 100}% ${focus[1] * 100}%`;
  const art = figure ? (
    <Img
      src={src}
      style={{
        position: "absolute", left: figure.x, top: figure.y - figure.height, height: figure.height, width: "auto", maxWidth: "none",
        transform: `translateX(-50%) skewX(${sway}deg) scale(${zoom}, ${zoom * breath})`, transformOrigin: "50% 100%",
      }}
    />
  ) : <Img src={src} style={{ position: "absolute", width, height, objectFit: "cover", objectPosition: place, transform: `scale(${zoom * breath})`, transformOrigin: place }} />;
  return hasCamera ? <Layer depth={depth} as="div">{art}</Layer> : <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>{art}</div>;
};
