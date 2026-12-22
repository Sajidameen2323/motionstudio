import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useLayoutEffect, type ReactNode } from "react";
import { AbsoluteFill, getInputProps } from "remotion";
import { NeutralToneMapping, PerspectiveCamera, PMREMGenerator } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { useFormat } from "../timeline/context";
import { viewAt, type Shot3D, type Vec3, type View3D } from "./view";

interface Lighting {
  /** Light from all sides, and reflections on shiny surfaces. */
  around: number;
  key: { position: Vec3; intensity: number; color: string };
  rim: { position: Vec3; intensity: number; color: string };
}

/**
 * Ready-made light for 3D scenes.
 * - `studio`: bright and even, with a soft shadow. Products and titles.
 * - `soft`: almost no contrast. Friendly and flat.
 * - `dramatic`: one strong side light and a cool edge.
 * - `space`: one hard sun and deep shadow.
 * @capability 3d
 * @preview three-d-light
 * @example <Scene3D lighting="dramatic">...</Scene3D>
 */
export const lightings = {
  studio: {
    around: 0.55,
    key: { position: [4, 8, 6], intensity: 2.2, color: "#FFF6EA" },
    rim: { position: [-6, 4, -5], intensity: 1, color: "#DCEBFF" },
  },
  soft: {
    around: 0.95,
    key: { position: [2, 9, 5], intensity: 1, color: "#FFFFFF" },
    rim: { position: [-4, 3, -4], intensity: 0.3, color: "#FFFFFF" },
  },
  dramatic: {
    around: 0.12,
    key: { position: [7, 5, 3], intensity: 3.6, color: "#FFE2C0" },
    rim: { position: [-6, 3, -5], intensity: 3, color: "#7FA8FF" },
  },
  space: {
    around: 0.05,
    key: { position: [-9, 3, 6], intensity: 4, color: "#FFF4E0" },
    rim: { position: [6, -2, -6], intensity: 0.4, color: "#8FA8FF" },
  },
} satisfies Record<string, Lighting>;

export type LightingName = keyof typeof lightings;

/** Applies the view in the same commit as the objects, so a frame never shows the previous one. */
const ViewControl = ({ view, around }: { view: View3D; around: number }) => {
  const get = useThree((state) => state.get);
  useLayoutEffect(() => {
    const { camera } = get();
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.position.set(...view.position);
    camera.fov = view.fov;
    camera.lookAt(...view.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  useLayoutEffect(() => {
    const { gl, scene, invalidate } = get();
    const maker = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const map = maker.fromScene(room, 0.04);
    scene.environment = map.texture;
    invalidate();
    return () => {
      scene.environment = null;
      map.dispose();
      room.dispose();
      maker.dispose();
    };
  }, [get]);
  useLayoutEffect(() => {
    const { scene, invalidate } = get();
    scene.environmentIntensity = around;
    invalidate();
  }, [get, around]);
  return null;
};

export interface Scene3DProps {
  /** Camera places in time order. Give every move a reason. Default: one still view from the front. */
  shots?: readonly Shot3D[];
  /** Default "studio". */
  lighting?: LightingName;
  /** Height of an invisible floor that catches shadows. Default: no floor. */
  floor?: number;
  /** Darkness of shadows on the floor, 0 to 1. Default 0.25. */
  shadow?: number;
  /**
   * Where shadows on the floor come from. "above" is a soft patch right under each thing, which suits anything that
   * stands, floats or lands. "key" follows the main light: a long, hard shape beside it. Default "above".
   */
  shadowFrom?: "above" | "key";
  /** Half the width of the area with shadows, in 3D units. Smaller is sharper. Default 9. */
  reach?: number;
  /** Colour behind the scene. Default: transparent, so 2D can lie behind it. */
  background?: string;
  /** 3D content: `Solid`, `Text3D`, `Extrude`, `Move3D`, or any React Three Fiber element. */
  children?: ReactNode;
}

/**
 * A full-frame 3D picture. It is transparent, so stack it between 2D stages to mix both. One unit
 * is about a metre, and the view is centred on 0, 0, 0. Use at most two at the same time, and never
 * `useFrame`: take the time from `useClock`.
 * @capability 3d
 * @preview three-d
 * @example <><Backdrop /><Scene3D shots={shots} floor={0}><Solid shape="ball" position={[0, 1, 0]} /></Scene3D><Stage background="transparent">...</Stage></>
 */
export const Scene3D = ({ shots = [], lighting = "studio", floor, shadow = 0.25, shadowFrom = "above", reach = 9, background, children }: Scene3DProps) => {
  const { width, height } = useFormat();
  const { time } = useClock();
  const { around, key, rim } = pick<Lighting>(lightings, lighting, "lighting");
  // The pass that only collects sound needs no picture, and 3D is by far the slowest part of one.
  if (getInputProps().soundOnly === true) return null;
  return (
    <AbsoluteFill style={background === undefined ? {} : { backgroundColor: background }}>
      <ThreeCanvas
        width={width} height={height} shadows={shadowFrom === "above" ? "variance" : "percentage"}
        gl={{ antialias: true, alpha: true, toneMapping: NeutralToneMapping }}
        camera={{ near: 0.1, far: 500 }}
      >
        <ViewControl view={viewAt(time, shots)} around={around} />
        {/* It only makes the shadow. Any brightness of its own would flatten the light. */}
        {shadowFrom === "above" ? (
          <directionalLight
            castShadow position={[0, 20, 0.01]} intensity={0.0001}
            shadow-mapSize={[1024, 1024]} shadow-radius={14} shadow-blurSamples={20} shadow-bias={-0.0004}
          >
            <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, 0.1, 60]} />
          </directionalLight>
        ) : null}
        <directionalLight
          castShadow={shadowFrom === "key"} position={[...key.position]} intensity={key.intensity} color={key.color}
          shadow-mapSize={[2048, 2048]} shadow-radius={5} shadow-bias={-0.0004} shadow-normalBias={0.03}
        >
          <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, 0.1, 60]} />
        </directionalLight>
        <directionalLight position={[...rim.position]} intensity={rim.intensity} color={rim.color} />
        {floor === undefined ? null : (
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, floor, 0]}>
            <planeGeometry args={[200, 200]} />
            <shadowMaterial opacity={shadow} />
          </mesh>
        )}
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
