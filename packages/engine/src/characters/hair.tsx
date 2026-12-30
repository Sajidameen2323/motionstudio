import type { HairDrawing, HairName, HairPaint } from "./design";

const lines = (ink: string, line: number) => ({ stroke: ink, strokeWidth: line, strokeLinejoin: "round", strokeLinecap: "round" }) as const;

type Puff = readonly [x: number, y: number, r: number];
const puffs = (items: readonly Puff[], hair: string, ink: string, line: number) => (
  <>
    {items.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={hair} {...lines(ink, line * 2)} />)}
    {items.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={hair} />)}
  </>
);
const CURLS: readonly Puff[] = [[-146, -30, 48], [-142, -104, 56], [-82, -162, 60], [0, -184, 64], [82, -162, 60], [142, -104, 56], [146, -30, 48]];
const FRINGE: readonly Puff[] = [[-100, -116, 32], [-50, -136, 34], [6, -142, 34], [60, -136, 33], [106, -114, 31]];

/** Each lock falls from the parting, outlined so it stays apart from the next. */
const LOCS_BACK = [-150, -104, -58, 58, 104, 150].map((x, i) => `M ${x * 0.6} -110 C ${x * 1.15} -60 ${x * 1.2} 60 ${x * 1.08} ${[176, 206, 190, 194, 210, 172][i]}`);
/** Drawn over the side of a turned head, with the ear at 0 and the back of the head at -1. */
export const sideLocks = (count: number, width: number, way: number, paint: HairPaint) =>
  locks(Array.from({ length: count }, (_, i) => {
    const x = -way * (width * (0.06 + (0.8 * (count - 1 - i)) / Math.max(1, count - 1)));
    return `M ${x * 0.35} -150 C ${x * 0.9 - way * 8} -110 ${x - way * 12} 0 ${x} ${150 + (i % 2) * 22}`;
  }), paint);

const LOCS_FRONT = [
  "M 30 -172 C -70 -196 -164 -130 -164 -20 C -164 40 -176 84 -166 142",
  "M 30 -172 C -50 -184 -140 -130 -142 -40 C -142 0 -146 30 -140 74",
  "M 30 -170 C -20 -172 -84 -144 -116 -84",
  "M 36 -172 C 100 -190 166 -130 164 -20 C 164 50 176 90 164 150",
  "M 36 -172 C 90 -176 138 -120 142 -40 C 142 4 148 40 140 82",
];
const locks = (paths: readonly string[], { hair, light, ink, line }: HairPaint) =>
  paths.map((d) => (
    <g key={d} fill="none" strokeLinecap="round">
      <path d={d} stroke={ink} strokeWidth={34 + line * 1.6} />
      <path d={d} stroke={hair} strokeWidth={34} />
      <path d={d} stroke={light} strokeWidth={20} strokeDasharray="5 27" strokeDashoffset={-18} strokeLinecap="butt" opacity={0.75} />
    </g>
  ));

/** Built-in hair, drawn for Juno's head. The rig fits it to other heads. */
export const hairStyles: Record<HairName, HairDrawing> = {
  none: () => ({}),
  // Drawn for the natural build only, so the classic one wears the nearest it has.
  braid: (paint) => hairStyles.bun(paint),
  topknot: () => ({}),
  long: (paint) => hairStyles.locs(paint),
  quiff: ({ hair, light, ink, line }) => ({
    side: { top: 196, back: 168, nape: 70 },
    back: <path d="M -150 60 C -205 -30 -180 -160 -60 -190 C 60 -215 180 -150 172 -20 C 170 30 160 55 146 68 Z" fill={hair} {...lines(ink, line)} />,
    front: (
      <>
        <path
          d="M -151 12 C -190 -86 -150 -190 -52 -198 C 0 -262 132 -276 188 -206 C 226 -156 196 -96 146 -104 C 164 -76 160 -30 148 8 C 142 -50 124 -92 74 -112 C 12 -94 -62 -98 -104 -108 C -132 -78 -146 -30 -151 12 Z"
          fill={hair} {...lines(ink, line)}
        />
        <path d="M -118 -126 C -96 -160 -64 -170 -30 -168 C 20 -214 100 -230 150 -192" fill="none" stroke={light} strokeWidth={15} strokeLinecap="round" />
        <path d="M 146 -104 C 124 -108 112 -124 118 -142" fill="none" {...lines(ink, line)} />
        <path d="M -56 -104 C -38 -130 -8 -144 26 -142" fill="none" {...lines(ink, line * 0.8)} />
      </>
    ),
  }),
  short: ({ hair, light, ink, line }) => ({
    side: { top: 180, back: 156, nape: 66 },
    front: (
      <>
        <path
          d="M -149 6 C -176 -96 -116 -180 0 -180 C 116 -180 176 -96 149 6 C 140 -24 134 -58 122 -86 C 84 -80 52 -94 30 -112 C -10 -86 -66 -80 -116 -92 C -132 -60 -140 -24 -149 6 Z"
          fill={hair} {...lines(ink, line)}
        />
        <path d="M -92 -130 C -56 -158 10 -160 52 -146" fill="none" stroke={light} strokeWidth={13} strokeLinecap="round" />
      </>
    ),
  }),
  bob: ({ hair, light, ink, line }) => ({
    side: { top: 186, back: 180, nape: 138, coversEar: true },
    back: <path d="M 0 -184 C 150 -184 190 -70 184 40 C 182 100 178 128 160 138 C 100 152 -100 152 -160 138 C -178 128 -182 100 -184 40 C -190 -70 -150 -184 0 -184 Z" fill={hair} {...lines(ink, line)} />,
    front: (
      <>
        <path
          d="M -150 70 C -184 -80 -130 -186 0 -186 C 130 -186 184 -80 150 70 C 136 40 130 -30 122 -82 C 70 -82 -70 -82 -122 -90 C -130 -30 -136 40 -150 70 Z"
          fill={hair} {...lines(ink, line)}
        />
        <path d="M -106 -122 C -66 -154 16 -160 64 -146" fill="none" stroke={light} strokeWidth={14} strokeLinecap="round" />
      </>
    ),
  }),
  curls: ({ hair, light, ink, line }) => ({
    side: { top: 206, back: 184, nape: 40 },
    back: puffs(CURLS, hair, ink, line),
    front: (
      <>
        {puffs(FRINGE, hair, ink, line)}
        <path d="M -104 -158 C -94 -178 -80 -186 -62 -186 M -26 -216 C -8 -226 12 -226 28 -216" fill="none" stroke={light} strokeWidth={13} strokeLinecap="round" />
      </>
    ),
  }),
  bun: ({ hair, light, ink, line }) => ({
    side: { top: 180, back: 160, nape: 58 },
    back: (
      <>
        <circle cx={8} cy={-214} r={64} fill={hair} {...lines(ink, line)} />
        <path d="M -26 -232 C -20 -256 8 -264 30 -254" fill="none" stroke={light} strokeWidth={13} strokeLinecap="round" />
        <path d="M -156 50 C -196 -80 -130 -184 0 -184 C 130 -184 196 -80 156 50 Z" fill={hair} {...lines(ink, line)} />
      </>
    ),
    front: (
      <>
        <path
          d="M -148 18 C -180 -92 -118 -176 0 -176 C 118 -176 180 -92 148 18 C 146 -38 124 -100 44 -128 C 4 -104 -74 -98 -116 -100 C -136 -62 -146 -14 -148 18 Z"
          fill={hair} {...lines(ink, line)}
        />
        <path d="M -98 -118 C -66 -144 -20 -152 14 -150" fill="none" stroke={light} strokeWidth={13} strokeLinecap="round" />
      </>
    ),
  }),
  waves: ({ hair, light, ink, line }) => ({
    side: { top: 188, back: 186, nape: 148, coversEar: true },
    back: <path d="M 0 -186 C 136 -188 190 -96 180 -20 C 206 20 176 62 198 108 C 196 168 138 176 104 152 L -104 152 C -138 176 -196 168 -198 108 C -176 62 -206 20 -180 -20 C -190 -96 -136 -188 0 -186 Z" fill={hair} {...lines(ink, line)} />,
    front: (
      <>
        <path
          d="M -150 62 C -190 -70 -134 -188 0 -188 C 134 -188 190 -70 150 62 C 146 0 124 -70 34 -138 C -2 -92 -116 -70 -150 62 Z"
          fill={hair} {...lines(ink, line)}
        />
        <path d="M -112 -96 C -84 -138 -40 -156 2 -158 M 84 -134 C 106 -116 122 -90 130 -62" fill="none" stroke={light} strokeWidth={13} strokeLinecap="round" />
      </>
    ),
  }),
  parted: ({ hair, light, ink, line }) => ({
    side: { top: 184, back: 156, nape: 70 },
    front: (
      <>
        <path
          d="M -149 6 C -178 -96 -134 -184 -70 -182 C -20 -222 120 -214 150 -130 C 166 -86 160 -34 149 6 C 142 -30 136 -58 126 -84 C 62 -70 -28 -92 -66 -134 C -78 -106 -100 -90 -122 -82 C -136 -56 -142 -30 -149 6 Z"
          fill={hair} {...lines(ink, line)}
        />
        <path d="M -66 -134 C -70 -150 -72 -166 -70 -182" fill="none" {...lines(ink, line * 0.7)} />
        <path d="M -34 -152 C 10 -188 84 -184 118 -140" fill="none" stroke={light} strokeWidth={13} strokeLinecap="round" />
      </>
    ),
  }),
  fade: ({ hair, light, ink, line }) => ({
    side: { top: 174, back: 150, nape: 44 },
    front: (
      <>
        <path
          d="M -143 -8 C -158 -110 -112 -172 0 -174 C 112 -172 158 -110 143 -8 L 130 -14 L 116 -88 Q 0 -106 -116 -88 L -130 -14 Z"
          fill={hair} {...lines(ink, line)}
        />
        {[[-74, -124], [-36, -142], [4, -128], [42, -144], [80, -124]].map(([x = 0, y = 0]) => (
          <path key={x} d={`M ${x - 9} ${y + 4} Q ${x} ${y - 10} ${x + 9} ${y + 4}`} fill="none" stroke={light} strokeWidth={7} strokeLinecap="round" />
        ))}
      </>
    ),
  }),
  puff: ({ hair, light, ink, line }) => ({
    side: { top: 176, back: 152, nape: 52 },
    back: (
      <>
        {puffs([[-84, -214, 54], [-54, -268, 56], [3, -290, 60], [60, -268, 56], [86, -214, 54], [1, -220, 84]], hair, ink, line)}
        <path d="M -40 -290 C -24 -312 -4 -318 18 -316 M -86 -236 C -84 -250 -78 -258 -70 -264" fill="none" stroke={light} strokeWidth={12} strokeLinecap="round" />
      </>
    ),
    front: (
      <>
        <path
          d="M -145 2 C -166 -100 -108 -176 0 -176 C 108 -176 166 -100 145 2 C 134 -56 104 -108 0 -112 C -104 -108 -134 -56 -145 2 Z"
          fill={hair} {...lines(ink, line)}
        />
        <path d="M -84 -126 Q -54 -152 -28 -160 M 84 -126 Q 54 -152 28 -160 M 0 -128 L 0 -158" fill="none" stroke={light} strokeWidth={6} strokeLinecap="round" />
      </>
    ),
  }),
  locs: (paint) => ({
    side: { top: 186, back: 166, nape: 120, coversEar: true, locks: 4 },
    back: (
      <>
        <path d="M -150 20 C -176 -110 -100 -186 0 -188 C 100 -186 176 -110 150 20 Z" fill={paint.hair} {...lines(paint.ink, paint.line)} />
        {locks(LOCS_BACK, paint)}
      </>
    ),
    front: (
      <>
        <path d="M -146 -20 C -160 -120 -100 -184 0 -186 C 100 -184 160 -120 146 -20 C 130 -70 96 -106 34 -128 C -40 -110 -120 -80 -146 -20 Z" fill={paint.hair} />
        {locks(LOCS_FRONT, paint)}
      </>
    ),
  }),
  tufts: ({ hair, ink, line }) => ({
    side: { top: 58, back: 172, nape: 62 },
    back: (
      <path
        d="M -128 -62 C -168 -78 -200 -48 -186 -20 C -212 -4 -204 34 -178 40 C -176 66 -146 74 -128 60 L 128 60 C 146 74 176 66 178 40 C 204 34 212 -4 186 -20 C 200 -48 168 -78 128 -62 Z"
        fill={hair} {...lines(ink, line)}
      />
    ),
    front: <path d="M -10 -134 C -22 -164 -4 -186 16 -180 M 8 -135 C 8 -156 24 -170 42 -164" fill="none" {...lines(ink, line * 0.8)} />,
  }),
};
