import { createRandom, Glow, Piece, Stage, Text, useFormat, Vignette } from "@motionstudio/engine";
import { cream, roofs, walls } from "../parts";

const rng = createRandom("roofs");
const columns = 5;

/** Roofs from straight above, each with its lamp, along one wide road. A hand picks one. */
export const Menu = () => {
  const { width, height } = useFormat();
  const cell = { w: width / columns, h: 228 };
  return (
    <>
      <Stage background="#0C1623">
        <rect width={width} height={height} fill="#17293B" />
        {Array.from({ length: 40 }, (_, i) => {
          const x = cell.w * ((i % columns) + 0.5) + rng.range(`x${i}`, -10, 10);
          const row = Math.floor(i / columns);
          const y = 130 + cell.h * row;
          if (row === 5) return null; // the road, where the title stands
          const chosen = i === 22;
          return (
            <Piece key={i}>
              <g transform={`translate(${x} ${y}) rotate(${rng.range(`a${i}`, -7, 7)}) scale(${chosen ? 1.12 : 1})`}>
                <rect x={-84} y={-70} width={168} height={70} fill={rng.pick(`r${i}`, roofs)} />
                <rect x={-84} y={0} width={168} height={62} fill={rng.pick(`w${i}`, walls)} />
                {[-46, -23, 21, 42].map((line) => <path key={line} d={`M -84 ${line} H 84`} stroke="#0A111B" strokeOpacity={0.35} strokeWidth={4} />)}
                <rect x={-90} y={-6} width={180} height={12} fill="#0A111B" />
                <rect x={32} y={-50} width={30} height={34} fill="#5A3A34" />
                <rect x={39} y={-43} width={16} height={20} fill="#0A111B" />
                <Glow color="#FF9D2E" radius={chosen ? 60 : 26} strength={chosen ? 1.8 : 1}><circle cx={0} cy={80} r={chosen ? 20 : 13} fill="#FFD98C" /></Glow>
              </g>
            </Piece>
          );
        })}
        <Piece>
          <path
            transform="translate(-12 196)"
            d="M 560 -300 C 600 160 560 300 500 420 C 400 470 330 560 322 690 C 318 760 350 850 436 868 C 452 850 440 830 424 812 C 396 770 400 700 440 640
               C 420 760 430 880 498 964 C 520 968 526 944 516 922 C 492 850 500 760 530 672 C 548 780 590 880 650 940 C 674 934 670 912 656 892 C 618 810 612 730 622 650
               C 660 730 716 800 786 828 C 806 814 794 796 776 780 C 720 720 700 640 700 560 C 760 600 830 610 890 590 C 896 566 872 562 850 558 C 780 540 750 470 740 400 C 740 240 820 80 900 -300 Z"
            fill="#05080D"
          />
        </Piece>
      </Stage>
      <Vignette strength={0.45} />
      <Text x={540} y={1290} size={210} color={cream} at={-1} emphasis={["menu"]}>A menu.</Text>
    </>
  );
};
