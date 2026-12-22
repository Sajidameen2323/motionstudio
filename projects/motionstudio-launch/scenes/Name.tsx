import { Backdrop, Scene3D, Sound, Text, Text3D, useStyle, type Shot3D } from "@motionstudio/engine";

const shots: Shot3D[] = [{ at: 0, position: [-3.4, 0.6, 9.5], target: [0, 1.8, 0] }, { at: 2.6, position: [0, 2, 11.6], target: [0, 1.15, 0] }];

export const Name = () => {
  const { palette } = useStyle();
  return (
    <>
      <Backdrop pattern="spot" />
      <Scene3D shots={shots} floor={0} shadow={0.3}>
        <Text3D size={1.35} depth={0.6} bevel={0.06} color={palette.accent} position={[0, 1.75, 0]} enter="drop" at={-0.62} gap={0.06}>MOTION</Text3D>
        <Text3D size={1.35} depth={0.6} bevel={0.06} color={palette.series[2]} position={[0, 0.02, 0]} enter="pop" at={0.25} gap={0.06}>STUDIO</Text3D>
      </Scene3D>
      <Text y={935} size={64} at={2} gap={0.1} duration="fast" reveal="pop">Describe it. Watch it.</Text>
      <Sound name="chime" at={1} volume={0.7} />
      <Sound name="pop" at={2} volume={0.4} /><Sound name="pop" at={2.5} volume={0.4} rate={1.15} />
    </>
  );
};
