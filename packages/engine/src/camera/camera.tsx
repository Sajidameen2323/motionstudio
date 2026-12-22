import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import type { Ease } from "../core/easing";
import { finite, MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import { keyframesAt } from "../core/motion";
import { oscillate } from "../core/principles";
import { useStyle } from "../styles/context";
import { useFormat } from "../timeline/context";

export interface Shot {
  /** Seconds into the scene at which the camera has reached this framing. */
  at: number;
  /** Point of the stage in the middle of the frame. Default: the frame's middle. */
  x?: number;
  y?: number;
  /** 2 shows everything twice as large. Default 1. */
  zoom?: number;
  /** Tilt in degrees. Default 0. */
  rotate?: number;
  /** How it travels here from the previous shot. Default "glide". */
  ease?: Ease;
}

export interface Shake {
  /** Moment of impact, in seconds. */
  at: number;
  /** Largest movement in pixels. Default 24. */
  strength?: number;
  /** Seconds until it has died away. Default 0.5. */
  duration?: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  rotate: number;
}

/**
 * Where the camera is at a given time. `Camera` uses it: call it yourself to make something react
 * to the camera. Zoom is blended by ratio, so a push-in feels even from start to end.
 * @capability camera
 * @example const { zoom } = cameraAt(time, shots, { width: 1920, height: 1080 })
 */
export const cameraAt = (
  time: number,
  shots: readonly Shot[],
  frame: { width: number; height: number },
  shakes: readonly Shake[] = [],
): CameraState => {
  const track = (value: (shot: Shot) => number) =>
    shots.length === 0
      ? value({ at: 0 })
      : keyframesAt(time, shots.map((shot) => ({ at: shot.at, value: value(shot), ease: shot.ease ?? "glide" })));
  const state = {
    x: track((shot) => shot.x ?? frame.width / 2),
    y: track((shot) => shot.y ?? frame.height / 2),
    zoom: Math.exp(
      track(({ zoom = 1 }) => {
        if (finite(zoom, "camera zoom") > 0) return Math.log(zoom);
        throw new MotionStudioError(`Camera zoom must be above 0, got ${zoom}.`);
      }),
    ),
    rotate: track((shot) => shot.rotate ?? 0),
  };
  for (const { at, strength = 24, duration = 0.5 } of shakes) {
    const since = time - at;
    if (since < 0 || since >= duration) continue;
    const force = strength * (1 - since / duration) ** 2;
    state.y += Math.cos(since * 70) * force;
    state.x += Math.sin(since * 53) * force * 0.6;
    state.rotate += Math.sin(since * 61) * force * 0.02;
  }
  return state;
};

/** Transform, and its inverse, that show `camera` to something at the given depth. */
const transforms = (camera: CameraState, depth: number, frame: { width: number; height: number }) => {
  const [cx, cy] = [frame.width / 2, frame.height / 2];
  const scale = camera.zoom ** depth;
  // Tilt turns near and far alike. Only what is fixed to the screen stays level.
  const tilt = depth === 0 ? 0 : camera.rotate;
  const [px, py] = [cx + (camera.x - cx) * depth, cy + (camera.y - cy) * depth];
  return {
    forward: `translate(${cx}px, ${cy}px) rotate(${-tilt}deg) scale(${scale}) translate(${-px}px, ${-py}px)`,
    inverse: `translate(${px}px, ${py}px) scale(${1 / scale}) rotate(${tilt}deg) translate(${-cx}px, ${-cy}px)`,
  };
};

const CameraContext = createContext<CameraState | null>(null);

/** True inside a `Camera`, where a `Layer` can be used. */
export const useHasCamera = (): boolean => useContext(CameraContext) !== null;

export interface CameraProps {
  /** Framings in time order. The camera holds the first before its time, and the last after it. */
  shots?: readonly Shot[];
  /** Impacts that shake the frame. */
  shake?: readonly Shake[];
  /** Handheld sway in pixels. 6 is barely noticed, 20 is nervous. Default 0. */
  handheld?: number;
  /** Colour behind everything, seen if the camera looks past the stage. Default: the style's background. */
  background?: string;
  children?: ReactNode;
}

/**
 * Looks at whatever is inside it: stages, text and layers. Give every move a reason, such as
 * following the subject or revealing the next one.
 * @capability camera
 * @preview camera
 * @example <Camera shots={[{ at: 0 }, { at: 2, x: 1400, y: 500, zoom: 1.8 }]}><Stage>...</Stage></Camera>
 */
export const Camera = ({ shots = [], shake = [], handheld = 0, background, children }: CameraProps) => {
  const { palette } = useStyle();
  const format = useFormat();
  const { time } = useClock();
  const camera = cameraAt(time, shots, format, shake);
  if (handheld > 0) {
    camera.x += oscillate(time, { period: 3.1, amplitude: handheld }) + oscillate(time, { period: 1.3, amplitude: handheld * 0.3 });
    camera.y += oscillate(time, { period: 2.3, amplitude: handheld * 0.7, phase: 0.3 });
    camera.rotate += oscillate(time, { period: 4.1, amplitude: handheld * 0.02 });
  }
  return (
    <AbsoluteFill style={{ backgroundColor: background ?? palette.background, overflow: "hidden" }}>
      <CameraContext.Provider value={camera}>
        <AbsoluteFill style={{ transformOrigin: "0 0", transform: transforms(camera, 1, format).forward }}>
          {children}
        </AbsoluteFill>
      </CameraContext.Provider>
    </AbsoluteFill>
  );
};

export interface LayerProps {
  /**
   * How strongly the camera affects it. 0 is fixed to the screen, such as a caption or the sky,
   * 0.5 is far away, 1 moves with the stage, 1.5 is close to the camera.
   */
  depth: number;
  /** "g" inside a `Stage`, "div" beside one. Default "g". */
  as?: "g" | "div";
  children?: ReactNode;
}

/**
 * Parallax: places its children nearer to or further from the camera than the stage.
 * Use directly inside `Camera`, or inside a `Stage` in it. Layers cannot be nested.
 * @capability camera
 * @preview camera
 * @example <Stage background="transparent"><Layer depth={0.3}><Hills /></Layer><Layer depth={1}><House /></Layer></Stage>
 */
export const Layer = ({ depth, as = "g", children }: LayerProps) => {
  const format = useFormat();
  const camera = useContext(CameraContext);
  if (!camera) throw new MotionStudioError("<Layer> must be inside a <Camera>.");
  const style: CSSProperties = {
    transformOrigin: "0 0",
    transform: `${transforms(camera, 1, format).inverse} ${transforms(camera, finite(depth, "Layer depth"), format).forward}`,
  };
  return as === "g" ? (
    <g style={style}>{children}</g>
  ) : (
    <div style={{ ...style, position: "absolute", inset: 0 }}>{children}</div>
  );
};
