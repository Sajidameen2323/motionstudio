import { asset, Camera, motionAt, Sound, squashStretch, Stage, Text, useClock, useCue } from "@motionstudio/engine";
import { Bathtub, FLOOR, FRESH, INK, Source } from "../parts";

/** Centimetres times 5.73, as the tub is 150 cm and 860 wide. A drop of 0.05 ml is 0.46 cm across. */
const DROP = 0.46 * 5.73;
const CLOSE = 36;
const SPOT = { x: 540, y: 1418 };

export const Drops = () => {
  const { time } = useClock();
  const [nile, amazon, all, four] = [useCue("nile"), useCue("amazon"), useCue("all of them"), useCue("four")];
  const lands = [0, 1, 2, 3].map((i) => four + 0.35 + i * 0.42);
  const back = (lands[3] ?? 0) + 1.1;
  const there = back + 2;
  return (
    <>
      <Camera shots={[{ at: 0, x: SPOT.x, y: SPOT.y - 5, zoom: CLOSE }, { at: back, x: SPOT.x, y: SPOT.y - 5, zoom: CLOSE }, { at: there, x: 540, y: 960, zoom: 1, ease: "move" }]}>
        <Stage>
          <rect x={-600} y={1300} width={2280} height={900} fill={FLOOR} />
          <g transform="translate(540 1330)"><Bathtub id="last-tub" level={1} /></g>
          {lands.map((at, i) => {
            const x = SPOT.x + (i - 1.5) * 5.2;
            const fall = motionAt(time, { from: -34, to: 0, at: at - 0.3, duration: 0.3, ease: "fall" });
            if (time < at - 0.3) return null;
            const hit = time < at ? -0.001 : Math.exp(-(time - at) * 7) * Math.cos((time - at) * 26) * 0.45;
            const { scaleX, scaleY } = squashStretch(time < at ? 0.16 : -hit - 0.12);
            const r = DROP / 2;
            return (
              <g key={at} transform={`translate(${x} ${SPOT.y + fall}) scale(${scaleX} ${scaleY})`}>
                <path d={time < at ? `M 0 ${-r * 3} C ${r * 0.6} ${-r * 2} ${r} ${-r * 1.6} ${r} ${-r} A ${r} ${r} 0 0 1 ${-r} ${-r} C ${-r} ${-r * 1.6} ${-r * 0.6} ${-r * 2} 0 ${-r * 3} Z` : `M ${-r * 1.1} 0 C ${-r * 1.3} ${-r * 2.3} ${r * 1.3} ${-r * 2.3} ${r * 1.1} 0 Z`} fill={FRESH} stroke={INK} strokeWidth={0.16} />
                <ellipse cx={-r * 0.4} cy={-r * 1.1} rx={r * 0.18} ry={r * 0.26} fill="#FFFFFF" />
              </g>
            );
          })}
        </Stage>
      </Camera>
      <Text y={470} size={130} by="all" at={0.2} out={all + 0.9}>{"Every river\nin the world"}</Text>
      <Text y={760} size={92} color="#1F6FB5" by="all" at={nile} out={all + 0.9}>The Nile</Text>
      <Text y={890} size={92} color="#1F6FB5" by="all" at={amazon} out={all + 0.9}>The Amazon</Text>
      <Text y={1020} size={92} color="#1F6FB5" by="all" at={all} out={all + 0.9}>All of them</Text>
      <Text y={520} size={170} at={four - 0.05} out={back} by="all" emphasis={["Four"]}>Four drops.</Text>
      <Stage background="transparent">
        {time > there - 0.2 ? (
          <g opacity={motionAt(time, { from: 0, to: 1, at: there - 0.2, duration: 0.3 })}>
            <ellipse cx={540} cy={1416} rx={34} ry={20} fill="none" stroke="#B0123F" strokeWidth={7} />
          </g>
        ) : null}
      </Stage>
      <Source />
      <Text y={620} size={112} at={there - 0.4} by="all">{"All the water\non Earth"}</Text>
      <Text y={1506} size={72} color="#B0123F" at={there} by="all">All the rivers</Text>
      {lands.map((at, i) => <Sound key={at} src={asset("drop.wav")} at={at} volume={0.7} rate={[1, 1.12, 0.94, 1.2][i]} />)}
    </>
  );
};
