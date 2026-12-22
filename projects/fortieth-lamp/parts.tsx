import { extendStyle, Glow } from "@motionstudio/engine";

/** Titles. The style's ink is dark, because paper shadows take their colour from it. */
export const cream = "#F6E7C8";

export const hallowmere = extendStyle("paper-cutout", {
  id: "hallowmere",
  palette: { background: "#101B2B", surface: "#1C2E42", ink: "#02050A", muted: "#7F93A3", accent: "#FFB347" },
});

export const walls = ["#35506A", "#2D455F", "#3C4F6E", "#2A4C5E"] as const;
export const roofs = ["#18283B", "#1D2A44", "#152F3B"] as const;

/** A gabled house. x is its middle, y its foot. */
export const House = ({ x, y, w, h, wall, roof, lit }: { x: number; y: number; w: number; h: number; wall: string; roof: string; lit: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={w * 0.2} y={-h - w * 0.62} width={w * 0.13} height={w * 0.4} fill={roof} />
    <path d={`M ${-w / 2} 60 V ${-h} L 0 ${-h - w * 0.62} L ${w / 2} ${-h} V 60 Z`} fill={wall} />
    <path d={`M ${-w * 0.6} ${-h + w * 0.08} L 0 ${-h - w * 0.72} L ${w * 0.6} ${-h + w * 0.08} L ${w * 0.5} ${-h + w * 0.14} L 0 ${-h - w * 0.5} L ${-w * 0.5} ${-h + w * 0.14} Z`} fill={roof} />
    <rect x={-w * 0.32} y={-h + w * 0.02} width={w * 0.2} height={w * 0.24} fill={lit ? "#E99A3C" : "#0C1420"} />
    <path d={`M ${-w * 0.12} 0 V ${-h * 0.42} Q 0 ${-h * 0.62} ${w * 0.12} ${-h * 0.42} V 0 Z`} fill={lit ? "#1A2433" : "#070C14"} />
    <Lamp x={w * 0.29} y={-h * 0.56} size={w * 0.16} lit={lit} />
  </g>
);

export const Lamp = ({ x, y, size, lit }: { x: number; y: number; size: number; lit: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M ${-size * 0.6} ${-size * 0.6} L 0 ${-size * 1.15} L ${size * 0.6} ${-size * 0.6} Z`} fill="#0A111B" />
    {lit
      ? <Glow color="#FF9D2E" radius={size * 1.1} strength={1.2}><rect x={-size * 0.42} y={-size * 0.6} width={size * 0.84} height={size * 1.15} fill="#FFD27A" /></Glow>
      : <rect x={-size * 0.42} y={-size * 0.6} width={size * 0.84} height={size * 1.15} fill="#22303F" />}
    <rect x={-size * 0.55} y={size * 0.5} width={size * 1.1} height={size * 0.18} fill="#0A111B" />
  </g>
);

/** Ysolde from behind, feet at 0,0, about 560 tall. */
export const Ysolde = () => (
  <g>
    <path d="M 128 20 L 176 -760" stroke="#8A6238" strokeWidth={13} strokeLinecap="round" />
    <Glow color="#FF9D2E" radius={46} strength={1.6}><path d="M 177 -850 Q 212 -795 178 -766 Q 142 -792 177 -850 Z" fill="#FFE09A" /></Glow>
    <path d="M -62 -60 h 48 V 4 h -58 Z M 14 -60 h 48 L 72 4 H 14 Z" fill="#231A1B" />
    <path d="M -72 -390 Q 0 -432 72 -390 L 122 -46 Q 0 -8 -122 -46 Z" fill="#D49A2A" />
    <path d="M 0 -300 V -30" stroke="#A87317" strokeWidth={7} />
    <path d="M -86 -238 Q 0 -212 86 -238 L 90 -212 Q 0 -184 -90 -212 Z" fill="#7B4A20" />
    <path d="M -72 -384 Q -128 -300 -118 -190 L -78 -186 Q -80 -280 -42 -350 Z" fill="#BF8620" />
    <path d="M 66 -386 Q 142 -350 166 -316 L 146 -280 Q 90 -300 46 -338 Z" fill="#BF8620" />
    <circle cx={153} cy={-300} r={24} fill="#6E2C25" />
    <circle cx={-98} cy={-178} r={24} fill="#6E2C25" />
    <path d="M -64 -470 Q -70 -396 -30 -384 H 30 Q 70 -396 64 -470 Z" fill="#8E3F1E" />
    <path d="M -34 -392 Q 0 -362 34 -392 L 22 -330 Q 34 -296 14 -270 L 0 -236 L -14 -270 Q -34 -296 -22 -330 Z" fill="#B5592B" />
    <path d="M -23 -334 Q 0 -318 23 -334 M -24 -296 Q 0 -280 24 -296 M -14 -266 H 14" stroke="#6E2C15" strokeWidth={6} fill="none" />
    <path d="M -40 -452 Q -34 -410 -14 -392 M 0 -452 V -390 M 40 -452 Q 34 -410 14 -392" stroke="#6E2C15" strokeWidth={5} fill="none" />
    <path d="M -72 -462 Q -70 -556 0 -556 Q 70 -556 72 -462 Q 0 -484 -72 -462 Z" fill="#A9322B" />
    <path d="M -76 -470 Q 0 -494 76 -470 L 74 -444 Q 0 -466 -74 -444 Z" fill="#C8463A" />
    <circle cx={0} cy={-564} r={20} fill="#C8463A" />
  </g>
);
