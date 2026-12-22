import { motionAt, Sound, Stage, Text, useClock, useCue } from "@motionstudio/engine";
import { Bottle, Bucket, FLOOR, FRESH, INK, Source } from "../parts";

/** Ten equal portions, bottom row first. Seven of them are ice. */
const CELLS = Array.from({ length: 10 }, (_, i) => ({ x: ((i % 2) - 0.5) * 66, y: -18 - Math.floor(i / 2) * 33, ice: i >= 3 }));

export const Ice = () => {
  const { time } = useClock();
  const frozen = useCue("frozen");
  const take = useCue("take");
  const bottle = useCue("one bottle");
  const pour = bottle - 0.35;
  const emptied = motionAt(time, { from: 0, to: 1, at: pour, duration: 0.9, ease: "linear" });
  const filled = motionAt(time, { from: 0, to: 1, at: pour + 0.15, duration: 0.9, ease: "linear" });
  const water = CELLS.filter(({ ice }) => !ice);
  const flow = time > pour && time < pour + 1;
  // The lip stays above the bottle while the bucket tips further and further, so the water leaves over it.
  const tip = motionAt(time, { from: 0, to: 1, at: pour - 0.4, duration: 0.4 }) - motionAt(time, { from: 0, to: 1, at: pour + 1.05, duration: 0.45 });
  const angle = tip * (64 + 32 * emptied);
  const turn = (angle * Math.PI) / 180;
  const scale = 3.1 - 0.55 * motionAt(time, { from: 0, to: 1, at: take + 0.2, duration: 0.5, ease: "glide" });
  const lip = { x: 785, y: 500 };
  const held = { x: lip.x - scale * (80 * Math.cos(turn) + 180 * Math.sin(turn)), y: lip.y - scale * (80 * Math.sin(turn) - 180 * Math.cos(turn)) };
  const started = time > pour - 0.4;
  const aside = motionAt(time, { from: 0, to: 1, at: take + 0.2, duration: 0.5, ease: "glide" });
  return (
    <>
      <Stage>
        <rect y={1270} width={1080} height={660} fill={FLOOR} />
        <g transform={`translate(${800 + (1 - aside) * 500} 1325) scale(2.55)`}><Bottle id="bottle" level={filled} cap={motionAt(time, { from: 0, to: 1, at: pour + 1.35, duration: 0.25, ease: "overshoot" })} /></g>
        {flow ? <path d={`M 782 506 Q 802 512 802 560 V ${1300 - 515 * filled}`} fill="none" stroke={FRESH} strokeWidth={30} strokeLinecap="round" /> : null}
        <g transform={`translate(${(540 - aside * 230) * (1 - tip) + held.x * tip} ${1325 * (1 - tip) + held.y * tip}) rotate(${angle}) scale(${scale})`}>
          <Bucket id="big-bucket" handle={1 - 1.5 * tip}>
            {started ? (
              // Level water: it reaches from the bottom to the lip, however the bucket is turned.
              emptied < 1 ? <g transform={`translate(${62 + 18 * Math.max(0.3, tip)} ${-180 * Math.max(0.3, tip)}) rotate(${-angle})`}><rect x={-500} y={0} width={1000} height={600} fill={FRESH} /></g> : null
            ) : water.map(({ x, y }, i) => <rect key={i} x={x - 45} y={y - 17} width={90} height={36} fill={FRESH} />)}
          </Bucket>
          {CELLS.filter(({ ice }) => ice).map(({ x, y }, i) => {
            const cold = motionAt(time, { from: 0, to: 1, at: frozen + i * 0.07, duration: 0.2 });
            const off = motionAt(time, { from: 0, to: 1, at: take + (6 - i) * 0.06, duration: 0.5, ease: "exit" });
            if (off >= 1) return null;
            return (
              <g key={i} transform={`translate(${x * (1 - 0.06 * cold)} ${y - off * 420}) rotate(${off * (i % 2 ? 30 : -30)}) scale(${1 + 0.12 * Math.sin(cold * Math.PI)})`} opacity={1 - off}>
                <rect x={-32} y={-15.5} width={64} height={31} rx={cold * 7} fill={FRESH} />
                <rect x={-30} y={-14} width={60} height={28} rx={7} fill="#F4FCFF" stroke={INK} strokeWidth={3} opacity={cold} />
                <path d="M -18 4 L -8 -7 M -2 7 L 8 -5" stroke={FRESH} strokeWidth={3.4} strokeLinecap="round" opacity={cold} />
              </g>
            );
          })}
        </g>
      </Stage>
      <Source />
      <Text y={390} size={150} at={frozen - 0.1} out={take} emphasis={["69%"]} by="all">69% is ice</Text>
      <Text y={390} size={150} at={pour + 1.45} emphasis={["1.2"]} by="all">1.2 litres left</Text>
      {[0, 2, 4, 6].map((i) => <Sound key={i} name="tick" at={frozen + i * 0.07} volume={0.4} rate={1.3 + i * 0.08} />)}
      <Sound name="whoosh" at={take + 0.3} volume={0.45} />
    </>
  );
};
