import { Camera, motionAt, ShareBar, Sound, Stage, Text, useClock, useCue } from "@motionstudio/engine";
import { Bathtub, Bucket, FLOOR, FRESH, Source } from "../parts";

const SPOT = { x: 800, y: 1372 };

/** The fresh part leaves the bar and lands in a bucket that is to scale with the tub. */
export const Salt = () => {
  const { time } = useClock();
  const fresh = useCue("fresh");
  const bucket = useCue("bucket");
  const fly = motionAt(time, { from: 0, to: 1, at: fresh + 0.1, duration: 0.95, ease: "move" });
  const from = { x: 942, y: 560 };
  const landed = fly >= 1;
  const shown = motionAt(time, { from: 0, to: 1, at: fresh, duration: 0.3, ease: "overshoot" });
  return (
    <>
      <Camera shots={[{ at: 0 }, { at: bucket - 0.3 }, { at: bucket + 0.9, x: 776, y: 1140, zoom: 2.3 }]}>
        <Stage>
          <rect x={-500} y={1300} width={2080} height={1200} fill={FLOOR} />
          <g transform="translate(540 1330)"><Bathtub id="salt-tub" level={1} /></g>
          <ShareBar x={110} y={430} width={860} height={300} parts={[{ label: "Salt water", value: 97.5 }, { label: "Fresh", value: 2.5 }]} highlight="Fresh" at={0.25} />
          <g transform={`translate(${SPOT.x} ${SPOT.y}) scale(${0.58 * shown})`}><Bucket id="small-bucket" level={landed ? 1 : 0} /></g>
          {fly > 0 && !landed ? (
            <circle cx={from.x + (SPOT.x - from.x) * fly} cy={from.y + (SPOT.y - 130 - from.y) * fly - 130 * 4 * fly * (1 - fly) * 0.4} r={30} fill={FRESH} />
          ) : null}
        </Stage>
      </Camera>
      <Source />
      <Text y={350} size={104} by="all" at={-1} out={fresh + 0.2} emphasis={["97.5%"]}>97.5% is salty</Text>
      <Text y={440} size={150} at={bucket + 0.75} by="all" emphasis={["3.75"]}>{"3.75\nlitres"}</Text>
      <Sound name="pop" at={fresh + 1.05} volume={0.5} />
    </>
  );
};
