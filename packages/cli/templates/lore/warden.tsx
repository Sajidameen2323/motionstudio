import { Cel, useClock, type PortraitDesign } from "@motionstudio/engine";

/** The colours of one character, in one place, so that every shot shows the same person. */
export const colors = { cloak: "#6E2430", cloth: "#2B2740", scarf: "#C9B79A", hair: "#D9D4E2", steel: "#C8D2E0", rim: "#FF9A5C" };

/** Head and shoulders, for close shots. */
export const warden: PortraitDesign = {
  hair: { cut: "long", color: colors.hair, shine: "#FFFFFF" },
  eyes: { color: "#E08A2E", glow: true },
  outfit: { main: colors.cloak, trim: colors.cloth },
  scarf: colors.scarf,
  // A patch over the lost eye. The eye itself is drawn above the marks, so `over` holds it.
  over: (
    <g stroke="#0C0914" strokeWidth={5} strokeLinejoin="round">
      <path d="M -124 -20 L 0 -20 L -8 50 L -44 78 L -92 70 L -118 34 Z" fill="#2B2740" />
      <path d="M -160 -64 L 160 -84 L 160 -66 L -8 -18 L -160 -14 Z" fill="#2B2740" />
    </g>
  ),
};

/** The whole figure from behind, 700 high, feet at 0, 0. A few large shapes, and cloth that is never still. */
export const Warden = ({ wind = 0.6 }: { wind?: number }) => {
  const time = Math.floor(useClock().time * 12 + 1e-6) / 12;
  const wave = (share: number) => wind * share * (90 + 34 * Math.sin(time * 5 - share * 4) + 12 * Math.sin(time * 9 - share * 9));
  const hem = Array.from({ length: 9 }, (_, i) => {
    const across = i / 8;
    const tear = i % 2 === 0 ? 0 : -38;
    return `${-150 + across * 270 + wave(0.7 + across * 0.7)} ${-96 + tear - across * 60 * wind}`;
  });
  const tail = (top: number, long: number, late: number) => {
    const points = Array.from({ length: 8 }, (_, i) => i / 7);
    const at = (share: number, low: number) => `${30 + long * share * (0.5 + wind * 0.6)} ${top + low * (30 + 12 * share) + 30 * share + wind * 26 * share * Math.sin(time * 6 - share * 5 - late)}`;
    return `M ${points.map((share) => at(share, 0)).join(" L ")} L ${points.toReversed().map((share) => at(share, 1)).join(" L ")} Z`;
  };
  return (
    <g>
      <Cel ink={4} shade={10}>
        <path d="M -70 -190 L -96 -10 L -122 0 H -44 L -20 -190 Z M 8 -190 L 34 -10 L 22 0 H 98 L 74 -190 Z" fill={colors.cloth} />
      </Cel>
      <Cel ink={4} shade={6} light={-60} rim={colors.rim} rimWidth={4}>
        <path d="M -196 -196 L 108 -560 L 118 -552 L -184 -186 Z" fill="#1C1828" />
      </Cel>
      <Cel ink={5} shade={34} light={-40} rim={colors.rim} rimWidth={6} rimFrom={-40}>
        <path d={`M -50 -580 C -126 -564 -150 -520 -150 -440 L -150 -96 L ${hem.join(" L ")} C ${130 + wave(0.6)} -330 150 -480 134 -530 C 112 -562 80 -576 50 -580 Z`} fill={colors.cloak} />
      </Cel>
      <path d={`M -60 -520 Q -84 -330 ${-80 + wave(0.3)} -150 M 40 -520 Q 40 -330 ${40 + wave(0.6)} -190`} fill="none" stroke="#0C0914" strokeWidth={4} opacity={0.6} />
      <Cel ink={4} shade={10} light={-40} rim={colors.rim} rimWidth={4} rimFrom={-40}>
        <path d={tail(-586, 250, 1)} fill="#8E8070" />
        <path d={tail(-604, 320, 0)} fill={colors.scarf} />
        <path d="M -66 -600 Q 0 -566 72 -600 Q 84 -560 60 -548 Q 0 -526 -60 -548 Q -84 -562 -66 -600 Z" fill={colors.scarf} />
      </Cel>
      <g transform="translate(0 -96) scale(0.84)">
      <Cel ink={4} shade={14} light={-40} rim="#FFFFFF" rimWidth={4} rimFrom={-40}>
        <path d={`M -58 -648 C -62 -716 62 -720 60 -644 C ${96 + wave(0.2)} -600 ${84 + wave(0.4)} -540 ${100 + wave(0.6)} -500 L ${62 + wave(0.35)} -548 L ${46 + wave(0.4)} -486 L ${16 + wave(0.2)} -546 L ${-14 + wave(0.25)} -492 L -36 -552 L -66 -520 C -72 -570 -60 -600 -58 -648 Z`} fill={colors.hair} />
      </Cel>
      </g>
    </g>
  );
};

/** A plain long sword, 420 long, its point at 0, 0 and its grip upwards. */
export const Sword = () => (
  <Cel ink={4} shade={6} light={-30}>
    <path d="M 0 0 L -13 -34 L -11 -318 H 11 L 13 -34 Z" fill={colors.steel} />
    <path d="M -58 -332 H 58 L 50 -314 H -50 Z" fill="#8C6A3C" />
    <path d="M -8 -334 H 8 V -410 H -8 Z" fill="#3A2330" /><circle cy={-418} r={13} fill="#8C6A3C" />
  </Cel>
);
