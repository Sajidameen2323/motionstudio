import { Piece, Stage, useFormat, Vignette } from "@motionstudio/engine";
import { Lamp } from "../parts";

/** Her hand flat on the unlit door. Beside it, a child's height marks. */
export const Bargain = () => {
  const { width, height } = useFormat();
  return (
    <>
      <Stage background="#0C1420">
        <rect width={width} height={height} fill="#223448" />
        {Array.from({ length: 13 }, (_, r) => Array.from({ length: 5 }, (_, c) => (
          <rect key={`${r}-${c}`} x={c * 260 - (r % 2) * 130} y={r * 152} width={248} height={140} rx={8} fill={(r * 3 + c) % 4 === 0 ? "#2B4058" : "#26394E"} />
        )))}
        <Piece><path d={`M 250 ${height + 40} V 520 Q 620 170 990 520 V ${height + 40} Z`} fill="#4A3426" /></Piece>
        <Piece>
          <path d={`M 335 ${height + 40} V 560 Q 620 280 905 560 V ${height + 40} Z`} fill="#142638" />
          {[450, 565, 680, 795].map((x) => <path key={x} d={`M ${x} 470 V ${height}`} stroke="#0C1826" strokeWidth={8} />)}
          <rect x={335} y={690} width={400} height={42} rx={18} fill="#0A111A" />
          <rect x={335} y={1480} width={400} height={42} rx={18} fill="#0A111A" />
          <circle cx={835} cy={1120} r={34} fill="#8A6238" />
        </Piece>
        {[1540, 1440, 1352, 1290].map((y, i) => (
          <g key={y} stroke="#F1E3C2" strokeWidth={8} strokeLinecap="round">
            <path d={`M 922 ${y} h 52`} />
            {Array.from({ length: i + 1 }, (_, n) => <path key={n} d={`M ${926 + n * 14} ${y - 36} v 22`} strokeWidth={5} />)}
          </g>
        ))}
        <Piece><Lamp x={125} y={620} size={150} lit={false} /></Piece>
        <Piece>
          <path d="M -60 1560 L 330 1190 L 450 1310 L 120 1760 L -60 1900 Z" fill="#D49A2A" />
          <path d="M 296 1200 L 338 1160 L 480 1296 L 440 1346 Z" fill="#A87317" />
        </Piece>
        <Piece>
          <path
            d="M 366 1192 C 372 1130 400 1090 436 1060 L 520 900 C 536 872 572 886 564 918 L 526 1040 L 612 876 C 630 850 664 868 652 900 L 588 1054 L 686 922 C 706 900 736 922 720 950 L 636 1088
               L 722 1010 C 744 994 768 1020 750 1042 L 640 1170 C 600 1236 540 1290 470 1290 Z M 380 1180 C 350 1120 350 1060 372 1010 C 386 984 420 996 416 1026 L 420 1090 Z"
            fill="#C98B63"
          />
        </Piece>
      </Stage>
      <Vignette strength={0.5} />
    </>
  );
};
