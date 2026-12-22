import { Camera, createRandom, oscillate, Stage, Text, useClock, useCue } from "@motionstudio/engine";
import { Bottle, FRESH, Source } from "../parts";

const SURFACE = 900;
const DEEP = 3050;
const LAYERS = [["#7A5238", 0], ["#8F6344", 330], ["#A5764F", 820], ["#8A6A58", 1350], ["#6E5A5E", 1880], ["#57484F", 2560]] as const;
const rng = createRandom("stones");
const STONES = Array.from({ length: 70 }, (_, i) => ({ x: rng.range(`x${i}`, -40, 1120), y: rng.range(`y${i}`, 80, 2900), r: rng.range(`r${i}`, 10, 42), dark: i % 2 === 0 }));

export const Ground = () => {
  const { time } = useClock();
  const deep = useCue("deep");
  const arrive = deep + 0.9;
  return (
    <>
      <Camera shots={[{ at: 0, y: 960 }, { at: deep - 0.5, y: 960 }, { at: arrive, y: DEEP - 25 }, { at: 4.9, y: DEEP - 25 }, { at: 6.3, y: 960 }]}>
        <Stage background="#CDE9F5">
          <circle cx={860} cy={420} r={70} fill="#F5C04A" />
          <path d={`M -40 ${SURFACE} Q 260 ${SURFACE - 150} 560 ${SURFACE - 10} T 1120 ${SURFACE - 60} V ${SURFACE + 60} H -40 Z`} fill="#8CC9A0" />
          {[130, 250, 800, 930].map((x, i) => (
            <g key={x} transform={`translate(${x} ${SURFACE + 4}) rotate(${oscillate(time, { period: 4, amplitude: 1.5, phase: i / 4 })})`}>
              <rect x={-9} y={-90} width={18} height={96} fill="#7A5238" /><circle cy={-130} r={62} fill={i % 2 ? "#0F9178" : "#2BA58A"} />
            </g>
          ))}
          {LAYERS.map(([color, from], i) => <path key={color} d={`M -60 ${SURFACE + from} Q 270 ${SURFACE + from + (i ? 60 : 0)} 560 ${SURFACE + from} T 1140 ${SURFACE + from} V 5200 H -60 Z`} fill={color} />)}
          {STONES.map((stone, i) => <ellipse key={i} cx={stone.x} cy={SURFACE + stone.y} rx={stone.r * 1.4} ry={stone.r} fill={stone.dark ? "#00000022" : "#FFFFFF22"} />)}
          <rect x={-60} y={SURFACE - 8} width={1200} height={26} fill="#0F9178" />
          {/* What little fresh water lies on top: a lake. */}
          <path d={`M 420 ${SURFACE - 8} H 690 Q 640 ${SURFACE + 44} 555 ${SURFACE + 44} Q 470 ${SURFACE + 44} 420 ${SURFACE - 8} Z`} fill={FRESH} />
          <g transform={`translate(540 ${DEEP + 330}) scale(2.55)`}><ellipse cy={-118} rx={120} ry={190} fill="#00000030" /><Bottle id="buried" level={0.96} /></g>
        </Stage>
      </Camera>
      <Text y={390} size={120} color="#FFFFFF" at={arrive - 0.1} out={4.9} by="all" emphasis={[]}>{"96% of it is\ngroundwater"}</Text>
      {time > deep && time < 5.6 ? null : <Source tub={false} />}
    </>
  );
};
