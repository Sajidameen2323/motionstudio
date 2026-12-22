import type { ReactNode } from "react";
import { oscillate, Text, useClock } from "@motionstudio/engine";

export const SALT = "#1F6FB5";
export const FRESH = "#3DB4E0";
export const FLOOR = "#F0D3BF";
export const INK = "#1E1A2B";

/** In the frame from the first word to the last, small, with every number. */
export const Source = ({ tub = true }: { tub?: boolean }) => (
  <Text role="body" y={238} size={30} width={860} color="#80717A" by="all" at={-1}>{tub ? "Source: USGS. Bathtub of 150 litres." : "Source: USGS"}</Text>
);

/** Top of some water, `width` wide and centred on 0, with a small swell. Closed `depth` below. */
export const waterPath = (time: number, width: number, depth: number, swell = 6): string => {
  const h = width / 2;
  const w = (phase: number) => oscillate(time, { period: 2.4, amplitude: swell, phase });
  return `M ${-h} ${w(0)} C ${-h / 2} ${w(0.25) - swell} ${-h / 3} ${w(0.5) + swell} 0 ${w(0.4)} S ${h / 2} ${w(0.8)} ${h} ${w(0.6)} V ${depth} H ${-h} Z`;
};

const TUB = "M -420 -300 H 420 C 420 -120 360 -40 250 -40 H -250 C -360 -40 -420 -120 -420 -300 Z";
/** A tub of 150 cm, 860 wide, standing on 0,0, cut open at the front. `level` from 0 to 1. */
export const Bathtub = ({ level, id, color = SALT }: { level: number; id: string; color?: string }) => {
  const { time } = useClock();
  return (
    <g>
      <path d="M -270 -50 L -300 0 H -240 L -220 -50 Z M 270 -50 L 300 0 H 240 L 220 -50 Z" fill="#CF8A12" />
      <path d={TUB} fill="#FFFFFF" />
      <clipPath id={id}><path d={TUB} /></clipPath>
      <g clipPath={`url(#${id})`}>
        {level > 0 ? <path transform={`translate(0 ${-40 - level * 232})`} d={waterPath(time, 900, 420)} fill={color} /> : null}
      </g>
      <path d={TUB} fill="none" stroke={INK} strokeWidth={9} strokeLinejoin="round" />
      <path d="M -446 -304 H 446" stroke={INK} strokeWidth={26} strokeLinecap="round" /><path d="M -444 -306 H 444" stroke="#FFFFFF" strokeWidth={12} strokeLinecap="round" />
    </g>
  );
};

const BUCKET = "M -80 -180 H 80 L 62 0 H -62 Z";
/** A bucket of 18 cm, standing on 0,0. Contents are drawn inside its outline. `handle` from 1, up, to -1, folded down. */
export const Bucket = ({ level = 0, handle = 1, id, children }: { level?: number; handle?: number; id: string; children?: ReactNode }) => {
  const { time } = useClock();
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path transform={`translate(0 -176) scale(1 ${handle})`} d="M -80 0 C -70 -114 70 -114 80 0" fill="none" stroke={INK} strokeWidth={5} />
      <path d={BUCKET} fill="#FFFFFF" />
      <clipPath id={id}><path d={BUCKET} /></clipPath>
      <g clipPath={`url(#${id})`}>
        {level > 0 ? <path transform={`translate(0 ${-level * 164})`} d={waterPath(time, 170, 190, 2)} fill={FRESH} /> : null}
        {children}
      </g>
      <path d={BUCKET} fill="none" stroke={INK} strokeWidth={5} />
      <path d="M -84 -180 H 84" stroke={INK} strokeWidth={9} />
    </g>
  );
};

const BOTTLE = "M -16 -270 H 16 V -232 C 18 -206 43 -202 43 -168 V -10 Q 43 0 33 0 H -33 Q -43 0 -43 -10 V -168 C -43 -202 -18 -206 -16 -232 Z";
/** A bottle of 27 cm, standing on 0,0. */
export const Bottle = ({ level, id, cap = 1 }: { level: number; id: string; cap?: number }) => {
  const { time } = useClock();
  return (
    <g strokeLinejoin="round">
      <path d={BOTTLE} fill="#FFFFFF" />
      <clipPath id={id}><path d={BOTTLE} /></clipPath>
      <g clipPath={`url(#${id})`}>{level > 0 ? <path transform={`translate(0 ${-level * 206})`} d={waterPath(time, 100, 230, 1.6)} fill={FRESH} /> : null}</g>
      <path d={BOTTLE} fill="none" stroke={INK} strokeWidth={5} />
      {cap > 0 ? <g transform={`translate(0 ${-275 - (1 - cap) * 30}) scale(${cap})`}><rect x={-20} y={-11} width={40} height={22} rx={4} fill="#B0123F" stroke={INK} strokeWidth={4} /></g> : null}
      <path d="M -28 -150 V -50" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.7} />
    </g>
  );
};
