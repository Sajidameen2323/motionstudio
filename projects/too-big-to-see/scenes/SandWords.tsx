import { motionAt, Stage, useFormat, useStyle } from "@motionstudio/engine";
import { inFrame, type FieldView } from "./Field";
import type { SandCues } from "./sandView";
import { Spoken } from "./Spoken";


const shown = (time: number, from: number, to: number) =>
  motionAt(time, { from: 0, to: 1, at: from, duration: 0.25 }) * (1 - motionAt(time, { from: 0, to: 1, at: to - 0.2, duration: 0.2 }));

/** A house as high as the ripple behind it, at the foot of that ripple, in metres. */
const HOUSE = { east: 13, wide: 11, y: -16, high: 15 };
const SHADOW = "0 2px 14px rgba(0,0,0,0.55), 0 0 3px rgba(0,0,0,0.5)";

export const SandWords = ({ view, cues }: { view: FieldView; cues: SandCues }) => {
  const format = useFormat();
  const { type } = useStyle();
  const { time } = view;
  const truck = inFrame(view, [view.truck.x, view.truck.y, 4], format);
  const ring = shown(time, cues.truck - 0.05, cues.truck + 0.95);
  const grow = motionAt(time, { from: 0.55, to: 1, at: cues.truck - 0.05, duration: 0.3, ease: "enter" });
  const foot = inFrame(view, [HOUSE.east, HOUSE.y, 0], format);
  const top = inFrame(view, [HOUSE.east, HOUSE.y, HOUSE.high], format);
  const m = foot.size;
  const drawn = motionAt(time, { from: 0, to: 1, at: cues.storey - 0.1, duration: 0.55, ease: "enter" });
  const scale = shown(time, cues.storey - 0.1, cues.ground - 0.4);
  const [left, wide] = [foot.x + 1.4 * m, HOUSE.wide * m];
  const roof = foot.y - (foot.y - top.y) * drawn;
  const words = { position: "absolute", color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 700, textShadow: SHADOW, whiteSpace: "nowrap" } as const;
  return (
    <>
      <div style={{ position: "absolute", inset: "0 0 auto 0", height: 620, background: "linear-gradient(rgba(0,0,0,0.62), rgba(0,0,0,0.5) 55%, rgba(0,0,0,0))", opacity: shown(time, cues.gravel, cues.ground - 0.05) }} />
      <Stage background="transparent">
        {ring > 0 ? <circle cx={truck.x} cy={truck.y} r={62 * grow} fill="none" stroke="#FFFFFF" strokeWidth={3.5} opacity={ring} /> : null}
        {scale > 0 ? (
          <g opacity={scale} stroke="#FFFFFF" fill="none" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
            <path d={`M ${foot.x - 14} ${foot.y} H ${foot.x + 14} M ${foot.x} ${foot.y} V ${roof} M ${foot.x - 14} ${roof} H ${foot.x + 14}`} />
            <path d={`M ${left} ${foot.y} V ${roof + 0.16 * (foot.y - roof)} L ${left + wide / 2} ${roof} L ${left + wide} ${roof + 0.16 * (foot.y - roof)} V ${foot.y} Z`} fill="rgba(255,255,255,0.10)" />
            {[0, 1, 2, 3].flatMap((floor) => [0, 1, 2].map((k) => {
              const h = (foot.y - top.y) * 0.84;
              const y = foot.y - (floor + 0.76) * (h / 4);
              const on = motionAt(time, { from: 0, to: 1, at: cues.storey + 0.12 + floor * 0.12, duration: 0.15 });
              return <rect key={`${floor}${k}`} x={left + wide * (0.14 + k * 0.28)} y={y} width={wide * 0.16} height={h * 0.13} fill="#FFFFFF" stroke="none" opacity={on * 0.9} />;
            }))}
          </g>
        ) : null}
      </Stage>
      <div style={{ ...words, left: truck.x + 84, top: truck.y - 40, fontSize: 62, opacity: ring }}>a truck</div>
      <div style={{ ...words, right: format.width - foot.x + 34, top: (foot.y + top.y) / 2 - 62, textAlign: "right", opacity: scale }}>
        <div style={{ fontSize: 92, lineHeight: 1, letterSpacing: "-0.03em" }}>15 m</div>
        <div style={{ fontSize: 38, fontWeight: 600, marginTop: 6 }}>the tallest</div>
      </div>
      <div style={{ ...words, left: 80, top: 230, fontSize: 48, fontWeight: 600, lineHeight: 1.35, opacity: shown(time, cues.gravel, cues.ground - 0.05) }}>
        Camas Prairie, Montana
        <div style={{ fontFamily: `"${type.body}"`, fontWeight: 500, fontSize: 34 }}>Real terrain, from USGS data<br />Heights drawn 1.55 times higher</div>
      </div>
      <Spoken />
    </>
  );
};
