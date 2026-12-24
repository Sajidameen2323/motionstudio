import { useId } from "react";
import { Layer, useHasCamera } from "../camera/camera";
import { tint } from "../core/color";
import { finite } from "../core/errors";
import { useClock } from "../core/hooks";
import { createRandom } from "../core/random";
import { useFormat } from "../timeline/context";

export interface AnimeSkyProps {
  /** Colour at the top of the sky. Default "#141A33". */
  top?: string;
  /** Colour at the horizon, usually the lightest or warmest one. Default "#C4574A". */
  bottom?: string;
  /** A large moon or sun behind the subject, as shares of the frame, with `r` as a share of the short side. */
  orb?: { x: number; y: number; r: number; color?: string };
  /** Clouds with a hard lit edge. 0 to 1 is how much of the sky they fill. Default 0.5. */
  clouds?: number;
  /** Rows of mountains that fade into the mist. Default 3, at most 6. */
  ridges?: number;
  /** Colour of the nearest mountains. The others fade towards `bottom`. Default "#1B1830". */
  ridgeColor?: string;
  /** Brush marks and stains of ink wash over the sky, 0 to 1. Default 0.35. */
  wash?: number;
  /** Height of the horizon, as a share of the frame. Default 0.72. */
  horizon?: number;
  /** Change it to get other mountains and clouds. Default "a". */
  seed?: string;
}

/**
 * A painted anime background: sky, moon or sun, clouds, mountains in mist, and ink wash. Take its colours from pictures
 * of the game. Use inside a `Stage`, below everything else. Inside a `Camera` its parts move at different speeds.
 * @capability anime
 * @preview anime
 * @example <AnimeSky top="#1A2238" bottom="#D9793F" orb={{ x: 0.5, y: 0.4, r: 0.3 }} />
 */
export const AnimeSky = ({
  top = "#141A33", bottom = "#C4574A", orb, clouds = 0.5, ridges = 3, ridgeColor = "#1B1830", wash = 0.35, horizon = 0.72, seed = "a",
}: AnimeSkyProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { width, height } = useFormat();
  const { time } = useClock();
  const hasCamera = useHasCamera();
  const random = createRandom(`anime-sky-${seed}`);
  const short = Math.min(width, height);
  const line = height * finite(horizon, "AnimeSky `horizon`");
  const rows = Math.min(6, Math.max(0, Math.round(ridges)));
  const at = (depth: number, key: string, art: React.ReactNode) => (hasCamera ? <Layer key={key} depth={depth}>{art}</Layer> : <g key={key}>{art}</g>);
  const all = { x: -width * 0.5, y: -height * 0.5, width: width * 2, height: height * 2 };

  const ridge = (row: number) => {
    const near = (row + 1) / rows;
    const steps = 90;
    // Large steps first, then smaller ones between them: jagged, but with peaks.
    const heightAt = (share: number, i: number) =>
      Math.abs(Math.sin(share * (5 + row * 2.3) + random.range(`p${row}`, 0, 6))) * 0.62 + Math.abs(Math.sin(share * (13 + row * 3) + row)) * 0.26 + Math.abs(Math.sin(share * 31 + row * 2)) * 0.08 + random.range(`j${row}-${i}`, 0, 0.045);
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const share = i / steps;
      return `${(-0.5 + share * 2) * width} ${line + near * height * 0.1 - heightAt(share * 2, i) * short * (0.34 - near * 0.12)}`;
    });
    return (
      <g>
        <path d={`M ${points.join(" L ")} V ${height * 1.6} H ${-width * 0.5} Z`} fill={tint(bottom, ridgeColor, 0.2 + 0.8 * near ** 1.3)} />
        <rect {...all} y={line - short * 0.12} height={short * 0.4} fill={`url(#${id}-mist)`} opacity={0.75 - near * 0.45} />
      </g>
    );
  };

  const bank = (i: number) => {
    const drift = time * random.range(`d${i}`, 4, 12) * (short / 1080);
    const [cx, cy] = [random.range(`x${i}`, -0.1, 1.1) * width + drift, line * random.range(`y${i}`, 0.12, 0.8)];
    const wide = short * random.range(`w${i}`, 0.35, 0.75);
    const puffs = Array.from({ length: 9 }, (_, k) => {
      const share = k / 8;
      return { x: cx + (share - 0.5) * wide, r: wide * (0.045 + 0.1 * Math.sin(Math.PI * share)) * random.range(`r${i}-${k}`, 0.7, 1.25) };
    });
    const crown = puffs.map(({ x, r }) => `M ${x - r} ${cy} A ${r} ${r * 0.8} 0 0 1 ${x + r} ${cy} Z`).join(" ");
    const tone = tint(top, bottom, Math.min(1, (cy / line) * 0.9 + 0.12));
    return (
      <g key={i} opacity={0.85}>
        <path d={crown} fill={tint(tone, "#FFFFFF", 0.42)} transform={`translate(${-wide * 0.012} ${-wide * 0.016})`} />
        <path d={crown} fill={tint(tone, "#FFFFFF", 0.12)} />
        <path d={`M ${cx - wide * 0.62} ${cy} Q ${cx} ${cy + wide * 0.07} ${cx + wide * 0.62} ${cy} Q ${cx} ${cy - wide * 0.06} ${cx - wide * 0.62} ${cy} Z`} fill={tint(tone, "#FFFFFF", 0.12)} />
      </g>
    );
  };

  const light = orb?.color ?? "#FFF1D6";
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={line}>
          <stop offset="0" stopColor={top} /><stop offset="0.6" stopColor={tint(top, bottom, 0.5)} /><stop offset="1" stopColor={bottom} />
        </linearGradient>
        <linearGradient id={`${id}-mist`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bottom} stopOpacity="0" /><stop offset="0.6" stopColor={tint(bottom, "#FFFFFF", 0.15)} stopOpacity="0.9" /><stop offset="1" stopColor={bottom} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}><stop offset="0.3" stopColor={light} stopOpacity="0.55" /><stop offset="1" stopColor={light} stopOpacity="0" /></radialGradient>
        <filter id={`${id}-wash`} filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency={`${1.6 / width} ${5 / height}`} numOctaves="5" seed={random.int("wash", 1, 90)} />
          <feColorMatrix values="0 0 0 0 0.05  0 0 0 0 0.04  0 0 0 0 0.09  2.8 0 0 0 -1.15" />
        </filter>
      </defs>
      {at(0, "sky", <rect {...all} fill={`url(#${id}-sky)`} />)}
      {wash > 0 ? at(0, "wash", <rect width={width} height={height} filter={`url(#${id}-wash)`} opacity={wash} />) : null}
      {orb ? at(0.08, "orb", (
        <g transform={`translate(${orb.x * width} ${orb.y * height})`}>
          <circle r={orb.r * short * 2.1} fill={`url(#${id}-glow)`} />
          <circle r={orb.r * short} fill={light} />
        </g>
      )) : null}
      {clouds > 0 ? at(0.15, "clouds", Array.from({ length: Math.round(clouds * 12) }, (_, i) => bank(i))) : null}
      {Array.from({ length: rows }, (_, row) => at(0.2 + 0.4 * ((row + 1) / rows), `ridge-${row}`, ridge(row)))}
    </>
  );
};
