import { Camera, Layer, Stage, Text, useStyle } from "@motionstudio/engine";

export const CameraMove = () => {
  const { palette } = useStyle();
  return (
    <Camera shots={[{ at: 0 }, { at: 1.6, x: 1250, y: 620, zoom: 1.7, rotate: 3 }]} shake={[{ at: 1.6 }]} handheld={6}>
      <Stage>
        <Layer depth={0.3}><circle cx={1450} cy={300} r={130} fill={palette.series[1]} /></Layer>
        <Layer depth={0.6}><path d="M -600 800 L 300 420 L 900 800 L 1500 380 L 2600 800 L 2600 1500 L -600 1500 Z" fill={palette.series[3]} /></Layer>
        <rect x={-900} y={780} width={3800} height={1100} fill={palette.series[0]} />
        <rect x={1150} y={580} width={200} height={200} rx={12} fill={palette.accent} />
        <Layer depth={1.5}><circle cx={500} cy={1050} r={180} fill={palette.ink} /></Layer>
      </Stage>
      <Layer depth={0} as="div">
        <Text y={130} size={56} role="body" reveal="drift">Depth 0 stays fixed to the screen</Text>
      </Layer>
    </Camera>
  );
};
