import { PerspectiveCamera, Vector3 } from "three";
import type { Ease } from "../core/easing";
import { MotionStudioError } from "../core/errors";
import { keyframesAt } from "../core/motion";

/** Right, up, and towards the viewer. */
export type Vec3 = readonly [x: number, y: number, z: number];

export interface Shot3D {
  /** Seconds into the scene at which the camera has reached this place. */
  at: number;
  /** Where the camera is. Default [0, 2, 10]. */
  position?: Vec3;
  /** The point it looks at. Default [0, 0, 0]. */
  target?: Vec3;
  /** Height of the view in degrees. 20 is a long lens, 60 is wide. Default 35. */
  fov?: number;
  /** How it travels here from the previous shot. Default "glide". */
  ease?: Ease;
}

export interface View3D {
  position: Vec3;
  target: Vec3;
  fov: number;
}

/**
 * Where the 3D camera is at a given time. For your own shaders, which need to know the place of the eye.
 * @capability 3d
 * @preview three-d
 * @example const { position } = viewAt(time, shots);
 */
export const viewAt = (time: number, shots: readonly Shot3D[]): View3D => {
  const list = shots.length === 0 ? [{ at: 0 }] : shots;
  const track = (value: (shot: Shot3D) => number) =>
    keyframesAt(time, list.map((shot) => ({ at: shot.at, value: value(shot), ease: shot.ease ?? "glide" })));
  const point = (read: (shot: Shot3D) => Vec3): Vec3 => [track((s) => read(s)[0]), track((s) => read(s)[1]), track((s) => read(s)[2])];
  const view = {
    position: point((shot) => shot.position ?? [0, 2, 10]),
    target: point((shot) => shot.target ?? [0, 0, 0]),
    fov: track((shot) => shot.fov ?? 35),
  };
  if (!(view.fov > 1 && view.fov < 150)) throw new MotionStudioError(`3D camera \`fov\` must be between 1 and 150, got ${view.fov}.`);
  return view;
};

/**
 * Where a point of a 3D scene appears in the frame, in pixels, so that 2D labels, lines and
 * characters can follow it. `size` is the number of pixels that one 3D unit covers there.
 * `visible` is false behind the camera. Give it the same shots as the `Scene3D`.
 * @capability 3d
 * @preview three-d
 * @example const { x, y } = screenPointAt(time, shots, [0, 1.2, 0], useFormat()); <text x={x} y={y}>Earth</text>
 */
export const screenPointAt = (
  time: number,
  shots: readonly Shot3D[],
  point: Vec3,
  frame: { width: number; height: number },
): { x: number; y: number; size: number; visible: boolean } => {
  const { position, target, fov } = viewAt(time, shots);
  const camera = new PerspectiveCamera(fov, frame.width / frame.height, 0.1, 500);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  const seen = new Vector3(...point).applyMatrix4(camera.matrixWorldInverse);
  const distance = -seen.z;
  const flat = new Vector3(...point).project(camera);
  return {
    x: ((flat.x + 1) / 2) * frame.width,
    y: ((1 - flat.y) / 2) * frame.height,
    size: distance > 0 ? frame.height / (2 * Math.tan((fov * Math.PI) / 360) * distance) : 0,
    visible: distance > 0.1,
  };
};
