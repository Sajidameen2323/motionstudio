import { oscillate, Piece, useClock } from "@motionstudio/engine";

const INK = "#17384F";

/** What the sentence asked for, centred on 0,0. Everything that matters is within 300 of the middle, so it works in every format. */
export const Bakery = () => {
  const { time } = useClock();
  const knead = oscillate(time, { period: 1, amplitude: 1 });
  const blink = time % 2.2 > 2.05 ? 0.1 : 1;
  const loaf = (x: number, y: number, size: number) => (
    <g key={`${x} ${y}`} transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M -70 0 Q -84 -62 0 -66 Q 84 -62 70 0 Z" fill="#E39A4B" /><path d="M -34 -52 l 14 26 M -2 -56 l 14 28 M 30 -50 l 12 22" stroke="#FFDDA8" strokeWidth={9} strokeLinecap="round" />
    </g>
  );
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x={-1600} y={-1400} width={3200} height={2800} fill="#FFD9C7" />
      {Array.from({ length: 21 }, (_, i) => <rect key={i} x={-1600 + i * 160} y={-1400} width={80} height={2800} fill="#FFCDB8" />)}
      {[-250, -420, -590].map((y, row) => (
        <g key={y}>
          <Piece><rect x={-1500} y={y} width={3000} height={26} rx={10} fill="#A5633C" /></Piece>
          {Array.from({ length: 15 }, (_, i) => (row === 0 && Math.abs(i - 7) < 1.5 ? null : loaf(-1190 + i * 170 + row * 40, y, 0.8 + ((i + row) % 3) * 0.1)))}
        </g>
      ))}
      <path d={`M 120 190 Q 300 ${150 + knead * 16} 250 ${10 + knead * 14} Q 236 -50 280 -60`} fill="none" stroke="#F59A3C" strokeWidth={44} />
      <Piece><path d="M -140 260 Q -160 40 0 30 Q 160 40 140 260 Z" fill="#F59A3C" /></Piece>
      <path d="M -84 96 Q 0 70 84 96 L 100 270 H -100 Z" fill="#FFFFFF" />
      <g transform={`translate(0 ${-70 + knead * 6}) rotate(${knead * 2.5})`}>
        <Piece>
          <path d="M -138 -60 L -128 -164 L -52 -116 Z M 138 -60 L 128 -164 L 52 -116 Z" fill="#F59A3C" />
          <ellipse rx={158} ry={124} fill="#F59A3C" />
        </Piece>
        <path d="M -116 -104 L -112 -136 L -82 -116 Z M 116 -104 L 112 -136 L 82 -116 Z" fill="#FFC5A1" />
        <ellipse cy={44} rx={80} ry={54} fill="#FFF1DC" />
        <g transform={`translate(0 -6) scale(1 ${blink})`} fill={INK}><circle cx={-62} r={19} /><circle cx={62} r={19} /><circle cx={-56} cy={-6} r={6} fill="#fff" /><circle cx={68} cy={-6} r={6} fill="#fff" /></g>
        <path d="M -13 20 H 13 L 0 34 Z" fill="#E45C6B" /><path d="M 0 34 Q -4 60 -30 54 M 0 34 Q 4 60 30 54" fill="none" stroke={INK} strokeWidth={7} />
        <path d="M -96 30 L -150 20 M -96 48 L -150 54 M 96 30 L 150 20 M 96 48 L 150 54" stroke={INK} strokeWidth={5} />
        <Piece><path d="M -70 -104 V -150 Q -120 -160 -100 -206 Q -80 -240 -40 -222 Q 0 -262 40 -222 Q 80 -240 100 -206 Q 120 -160 70 -150 V -104 Q 0 -126 -70 -104 Z" fill="#FFFFFF" /></Piece>
      </g>
      <Piece><rect x={-1600} y={236} width={3200} height={700} rx={20} fill="#1E9FB8" /></Piece>
      <rect x={-1600} y={226} width={3200} height={38} rx={12} fill="#E9F8FD" />
      <Piece><path transform={`translate(0 234) scale(${1 + knead * 0.07} ${1 - knead * 0.1})`} d="M -110 0 Q -124 -74 0 -78 Q 124 -74 110 0 Z" fill="#FFF1D6" /></Piece>
      <g stroke="#F59A3C" strokeWidth={46}><path d={`M -118 110 Q -170 150 -62 ${166 + knead * 14}`} fill="none" /><path d={`M 118 110 Q 170 150 62 ${166 - knead * 14}`} fill="none" /></g>
      <circle cx={-60} cy={168 + knead * 14} r={29} fill="#FFF1DC" /><circle cx={60} cy={168 - knead * 14} r={29} fill="#FFF1DC" />
    </g>
  );
};
