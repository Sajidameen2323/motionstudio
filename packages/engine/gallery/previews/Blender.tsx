import { asset, Backdrop, Footage, Model3D, Scene3D, Stage, useMotion, useStyle, type Shot3D } from "@motionstudio/engine";

const view: Shot3D[] = [{ at: 0, position: [1.2, 2.6, 6.5], target: [0, 0.75, 0] }];

/** The same file three times: as it is, with its own movement, and with one part moved by the scene. */
export const Models = () => {
  const open = useMotion({ from: 0, to: 1, at: 0.2, duration: 0.5 });
  return (
    <>
      <Backdrop />
      <Scene3D shots={view} floor={0}>
        <Model3D src={asset("blender/chest.glb")} clip="none" position={[-2.2, 0, 0]} />
        <Model3D src={asset("blender/chest.glb")} />
        <Model3D src={asset("blender/chest.glb")} clip="none" position={[2.2, 0, 0]} rotation={[0, -25, 0]} parts={{ Lid: { move: [0, 0.8 * open, 0], turn: [0, 40 * open, 0] } }} />
      </Scene3D>
    </>
  );
};

/** A transparent shot from Blender between a background and a label. */
export const FootagePreview = () => {
  const { palette } = useStyle();
  return (
    <>
      <Backdrop pattern="dots" />
      <Footage src={asset("blender/ball.webm")} fit="contain" />
      <Stage background="transparent"><text x={960} y={980} textAnchor="middle" fontSize={56} fill={palette.ink}>Rendered in Blender</text></Stage>
    </>
  );
};
