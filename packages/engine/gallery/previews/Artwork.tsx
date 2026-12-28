import { Artwork, Artwork3D, Backdrop, Move3D, Scene3D, shapesAt, Sketch, Stage, useFormat, type ShapeArt } from "@motionstudio/engine";

/** What `ms art` writes to `art/<name>.json`. */
const badge: ShapeArt = {
  width: 1000,
  height: 1000,
  shapes: [
    { fill: "#1D3557", d: "M 500 0 C 776 0 1000 224 1000 500 C 1000 776 776 1000 500 1000 C 224 1000 0 776 0 500 C 0 224 224 0 500 0 Z" },
    { fill: "#F1FAEE", d: "M 500 90 C 726 90 910 274 910 500 C 910 726 726 910 500 910 C 274 910 90 726 90 500 C 90 274 274 90 500 90 Z M 500 150 C 307 150 150 307 150 500 C 150 693 307 850 500 850 C 693 850 850 693 850 500 C 850 307 693 150 500 150 Z" },
    { fill: "#E63946", d: "M 500 220 L 740 640 L 260 640 Z" },
    { fill: "#FFB703", d: "M 300 690 L 700 690 L 700 760 L 300 760 Z" },
  ],
};

export const ArtworkPreview = () => {
  const { width, height } = useFormat();
  return (
    <Stage>
      <Artwork art={badge} x={width * 0.28} height={height * 0.6} enter="pop" each={0.15} />
      <Sketch strokes={shapesAt(badge, { x: width * 0.72, y: height / 2, height: height * 0.6 })} duration={2.4} />
    </Stage>
  );
};

export const Artwork3DPreview = () => (
  <>
    <Backdrop />
    <Scene3D>
      <Move3D rotation={[0, -28, 0]} position={[-1.7, 0, 0]}><Artwork3D art={badge} size={2.8} /></Move3D>
      <Move3D rotation={[0, 28, 0]} position={[1.7, 0, 0]}><Artwork3D art={badge} size={2.8} finish="metal" color="#D9A441" enter="pop" /></Move3D>
    </Scene3D>
  </>
);
