import { Backdrop, motionAt, Sound, Text, useClock, useStyle } from "@motionstudio/engine";
import { Bakery } from "../parts";

/** In the order they turn to us. Sizes are pixels of the frame, `zoom` enlarges the bakery in it. */
const FRAMES = [
  { name: "Landscape", x: 500, w: 720, h: 405, zoom: 0.56, at: 0.5 },
  { name: "Reel", x: 1150, w: 342, h: 608, zoom: 0.68, at: 1 },
  { name: "Square", x: 1612, w: 380, h: 380, zoom: 0.58, at: 1.5 },
];
const THICK = 14;

export const Formats = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const colors = [palette.accent, palette.series[1], palette.series[2]];
  const push = motionAt(time, { from: 1, to: 1.05, at: 0, duration: 4, ease: "linear" });
  return (
    <>
      <Backdrop pattern="spot" />
      <div style={{ position: "absolute", inset: 0, transform: `scale(${push})` }}>
        {FRAMES.map(({ name, x, w, h, zoom, at }, i) => {
          const turn = motionAt(time, { from: -112, to: -9 + i * 9, at: at - 0.4, duration: 0.55, ease: "overshoot" });
          const color = colors[i] ?? palette.accent;
          return (
            <div key={name} style={{ position: "absolute", left: x - w / 2, top: 480 - h / 2, width: w, height: h, perspective: 1500 }}>
              <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${turn}deg)` }}>
                {Array.from({ length: THICK }, (_, layer) => (
                  <div key={layer} style={{ position: "absolute", inset: -22, borderRadius: 40, backgroundColor: color, filter: `brightness(${layer === THICK - 1 ? 1 : 0.72})`, transform: `translateZ(${(layer - THICK) * 4}px)` }} />
                ))}
                <div style={{ position: "absolute", inset: 0, borderRadius: 22, overflow: "hidden", transform: "translateZ(2px)", backfaceVisibility: "hidden" }}>
                  <svg width={w} height={h} viewBox={`${-w / 2 / zoom} ${-h / 2 / zoom - 10} ${w / zoom} ${h / zoom}`}><Bakery /></svg>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {FRAMES.map(({ name, x, at }) => <Text key={name} x={960 + (x - 960) * 1.03} y={905} size={56} width={700} by="all" at={at}>{name}</Text>)}
      {FRAMES.map(({ at }, i) => <Sound key={at} name="whoosh" at={at} volume={0.6} rate={1 + i * 0.15} />)}
      <Sound name="riser" at={4} volume={0.5} />
    </>
  );
};
