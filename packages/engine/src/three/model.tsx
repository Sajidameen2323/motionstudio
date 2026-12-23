import { useLoader, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import { AnimationMixer, Euler, LoopOnce, LoopRepeat, MathUtils, Mesh, Quaternion, Vector3, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import type { Vec3 } from "./view";

export interface PartChange {
  /** Metres from where the part belongs, in the directions of its parent. */
  move?: Vec3;
  /** Degrees around each axis, on top of how it stands. */
  turn?: Vec3;
  /** 1 is its own size. */
  scale?: number;
  /** false takes it away. */
  show?: boolean;
}

export interface Model3DProps {
  /** A .glb file: `asset("blender/robot.glb")`. Without Draco or Meshopt compression. */
  src: string;
  /** Default [0, 0, 0]. */
  position?: Vec3;
  /** Degrees around each axis. Default [0, 0, 0]. */
  rotation?: Vec3;
  /** Default 1. */
  scale?: number;
  /** Name of the movement in the file to play. Default: the first one, if there is any. "none" stands still. */
  clip?: string;
  /** Seconds into the scene at which the movement starts. Default 0. */
  at?: number;
  /** Speed of the movement. Default 1. */
  speed?: number;
  /** Repeats the movement. Default false: it rests on its last picture. */
  loop?: boolean;
  /** Moves single objects of the file by the name they have in Blender: `{ Lid: { turn: [-60 * open, 0, 0] } }`. */
  parts?: Readonly<Record<string, PartChange>>;
}

/** The loader replaces spaces in names and drops dots, so both spellings find the part. */
const same = (a: string, b: string) => a.replace(/[\s.:/[\]]/g, "").replaceAll("_", "") === b.replace(/[\s.:/[\]]/g, "").replaceAll("_", "");

const radians = ([x, y, z]: Vec3): Vec3 => [MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z)];

/** A model of its own for each `Model3D`, and how every part of it stands in the file. */
interface Body {
  root: Object3D;
  mixer: AnimationMixer;
  rest: Map<Object3D, { position: Vector3; quaternion: Quaternion; scale: Vector3 }>;
}

/** Every frame starts from the rest position, so it looks the same whichever frame was drawn before. */
const pose = ({ root, mixer, rest }: Body, src: string, clip: AnimationClip | undefined, time: number, loop: boolean, parts: Readonly<Record<string, PartChange>>) => {
  for (const [node, from] of rest) {
    node.position.copy(from.position);
    node.quaternion.copy(from.quaternion);
    node.scale.copy(from.scale);
    node.visible = true;
  }
  mixer.stopAllAction();
  if (clip) {
    const action = mixer.clipAction(clip).reset();
    action.setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
    action.clampWhenFinished = true;
    action.play();
    mixer.setTime(loop ? Math.max(0, time) : Math.min(Math.max(0, time), Math.max(0, clip.duration - 1e-4)));
  }
  for (const [name, { move, turn, scale = 1, show = true }] of Object.entries(parts)) {
    const nodes = [...rest.keys()].filter((node) => node !== root && node.name !== "");
    const node = nodes.find((candidate) => candidate.name === name) ?? nodes.find((candidate) => same(candidate.name, name));
    if (!node) throw new MotionStudioError(`No part "${name}" in ${src}. Valid: ${nodes.map((candidate) => candidate.name).join(", ")}.`);
    if (move) node.position.add(new Vector3(...move));
    if (turn) node.quaternion.multiply(new Quaternion().setFromEuler(new Euler(...radians(turn))));
    node.scale.multiplyScalar(scale);
    node.visible = show;
  }
};

/**
 * A 3D model from a .glb file, built in Blender or given by the user, lit and moved by the engine. Use inside `Scene3D` or
 * `Film3D`. Metal and glass need the reflections of `Scene3D`. Wrap it in `Move3D` for an entrance.
 * @capability 3d
 * @preview model
 * @example <Scene3D floor={0}><Model3D src={asset("blender/robot.glb")} rotation={[0, 30, 0]} /></Scene3D>
 */
export const Model3D = ({ src, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, clip, at = 0, speed = 1, loop = false, parts }: Model3DProps) => {
  const { time } = useClock();
  const invalidate = useThree((state) => state.invalidate);
  const { scene, animations } = useLoader(GLTFLoader, src);
  const body = useMemo<Body>(() => {
    const root = clone(scene);
    const rest: Body["rest"] = new Map();
    root.traverse((node) => {
      rest.set(node, { position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone() });
      if (!(node instanceof Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      // The box of a moving body is that of its first picture, so it would vanish at the edge.
      node.frustumCulled = false;
    });
    return { root, mixer: new AnimationMixer(root), rest };
  }, [scene]);

  const chosen = clip === "none" ? undefined : clip === undefined ? animations[0] : animations.find(({ name }) => name === clip);
  if (clip !== undefined && clip !== "none" && !chosen) {
    throw new MotionStudioError(`No movement "${clip}" in ${src}. Valid: ${[...animations.map(({ name }) => name), "none"].join(", ")}.`);
  }

  useLayoutEffect(() => {
    pose(body, src, chosen, (time - at) * speed, loop, parts ?? {});
    invalidate();
  });

  return (
    <group position={[...position]} rotation={radians(rotation)} scale={scale}>
      <primitive object={body.root} />
    </group>
  );
};
