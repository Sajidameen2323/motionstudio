import { createRandom, Piece, Stage, Text, useFormat, Vignette } from "@motionstudio/engine";
import { cream, House, roofs, walls, Ysolde } from "../parts";

const rng = createRandom("hallowmere");
// Forty lit houses, from the top of the hill to the front.
const rows = [
  { count: 10, y: 690, w: 82 },
  { count: 9, y: 815, w: 96 },
  { count: 8, y: 955, w: 112 },
  { count: 7, y: 1110, w: 132 },
  { count: 6, y: 1290, w: 158 },
] as const;

export const OneDoor = () => {
  const { width, height } = useFormat();
  return (
    <>
      <Stage background="#101B2B">
        <rect width={width} height={height} fill="#14253A" />
        <Piece><circle cx={905} cy={560} r={92} fill="#D9D3B4" /></Piece>
        <Piece><path d={`M -40 640 Q 240 470 540 520 T 1120 560 V ${height} H -40 Z`} fill="#1B3247" /></Piece>
        {rows.map((row, r) => (
          <Piece key={row.y}>
            <path d={`M -40 ${row.y - 12} Q 540 ${row.y - 40} 1120 ${row.y - 12} V ${height} H -40 Z`} fill={["#1A2F42", "#192C3E", "#172839", "#152434", "#13202F"][r]} />
            {Array.from({ length: row.count }, (_, i) => (
              <House
                key={i} x={(width / row.count) * (i + 0.5)} y={row.y + rng.range(`${r}-${i}y`, -8, 8)} w={row.w * 0.86}
                h={row.w * rng.range(`${r}-${i}h`, 0.7, 0.95)} wall={rng.pick(`${r}-${i}w`, walls)} roof={rng.pick(`${r}-${i}r`, roofs)} lit
              />
            ))}
          </Piece>
        ))}
        <Piece><path d={`M -40 1600 Q 540 1540 1120 1600 V ${height + 40} H -40 Z`} fill="#0D1622" /></Piece>
        <Piece><House x={690} y={1610} w={430} h={380} wall="#1B2838" roof="#0B121C" lit={false} /></Piece>
        <Piece><g transform="translate(270 1680) scale(0.92)"><Ysolde /></g></Piece>
      </Stage>
      <Vignette strength={0.4} />
      <Text x={540} y={365} size={138} color={cream} at={-1} emphasis={["one"]}>{"Why skip\none door?"}</Text>
    </>
  );
};
