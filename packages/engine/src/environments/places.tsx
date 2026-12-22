import type { ReactNode } from "react";
import { tint } from "../core/color";
import { createRandom } from "../core/random";
import type { Tones } from "./light";

export interface PlaceSetting extends Tones {
  /** Seconds. Everything that moves derives from it. */
  clock: number;
  width: number;
  height: number;
  /** Vertical position of the ground line, where feet stand. */
  ground: number;
  /** Multiply sizes by this, so that things suit the format. */
  unit: number;
  /** Prefix for ids of gradients and clips. */
  id: string;
}

export interface PlaceLayer {
  /** How far away: 0 is fixed to the screen, 1 stands with the characters, above 1 is in front of them. */
  depth: number;
  art: ReactNode;
}

/** Draws a place from back to front. Layers with a depth above 1 appear in front of the characters. */
export type PlaceDrawing = (setting: PlaceSetting) => readonly PlaceLayer[];

const list = (count: number, draw: (index: number) => ReactNode) => Array.from({ length: count }, (_, i) => draw(i));
const wave = (clock: number, period: number, phase = 0) => Math.sin((clock / period + phase) * 2 * Math.PI);

/** Left and right ends: the drawing reaches past the frame, so a camera can move. */
const ends = (width: number) => ({ left: -width * 0.5, right: width * 1.5, span: width * 2 });

const skyLayer = ({ width, height, ground, unit, clock, sky, cloud, time, clear, id }: PlaceSetting, sun: readonly [number, number] = [0.78, 0.24]): PlaceLayer[] => {
  const random = createRandom("sky");
  const [sx, sy] = [width * sun[0], ground * sun[1]];
  return [
    {
      depth: 0,
      art: (
        <>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={sky[0]} /><stop offset="0.55" stopColor={sky[1]} /><stop offset="1" stopColor={sky[2]} />
          </linearGradient>
          <rect width={width} height={height} fill={sky[2]} />
          <rect width={width} height={ground} fill={`url(#${id}-sky)`} />
          {time === "night" && clear
            ? list(90, (i) => (
                <circle
                  key={i} cx={random.range(`x${i}`, 0, width)} cy={random.range(`y${i}`, 0, ground * 0.75)} r={random.range(`r${i}`, 1.2, 3.4) * unit}
                  fill="#FFFFFF" opacity={0.55 + 0.4 * wave(clock, random.range(`p${i}`, 2, 5), random.range(`f${i}`, 0, 1))}
                />
              ))
            : null}
        </>
      ),
    },
    {
      depth: 0.04,
      art: clear ? (
        time === "night" ? (
          <g transform={`translate(${sx} ${sy})`}>
            <circle r={110 * unit} fill="#FFF6D6" opacity={0.1} />
            <circle r={62 * unit} fill="#FFF6D6" />
            <g fill="#E8DDB5"><circle cx={-20 * unit} cy={-14 * unit} r={13 * unit} /><circle cx={18 * unit} cy={20 * unit} r={17 * unit} /><circle cx={24 * unit} cy={-24 * unit} r={7 * unit} /></g>
          </g>
        ) : (
          <g transform={`translate(${sx} ${time === "sunset" ? ground * 0.72 : sy})`} fill={time === "sunset" ? "#FFE3A0" : "#FFF1B0"}>
            <circle r={170 * unit} opacity={0.18} /><circle r={118 * unit} opacity={0.3} /><circle r={72 * unit} />
          </g>
        )
      ) : null,
    },
    {
      depth: 0.1,
      art: list(5, (i) => {
        const loop = width * 1.8;
        const x = ((random.range(`cx${i}`, 0, loop) + clock * random.range(`v${i}`, 5, 12)) % loop) - width * 0.4;
        return (
          <g key={i} transform={`translate(${x} ${ground * random.range(`cy${i}`, 0.1, 0.46)}) scale(${unit * random.range(`cs${i}`, 0.7, 1.35)})`} fill={cloud} opacity={time === "night" ? 0.55 : 0.92}>
            <path d="M -130 30 A 38 38 0 0 1 -108 -38 A 62 62 0 0 1 8 -66 A 54 54 0 0 1 98 -32 A 34 34 0 0 1 118 30 Z" />
          </g>
        );
      }),
    },
  ];
};

/** A rolling horizon as a closed path. */
const hills = (seed: string, { width, height }: PlaceSetting, base: number, rise: number, count: number) => {
  const { left, span } = ends(width);
  const random = createRandom(`hills-${seed}`);
  const step = span / count;
  const y = (i: number) => base - rise * random.range(i, 0.25, 1);
  let d = `M ${left - step} ${height * 1.6} L ${left - step} ${y(-1)}`;
  for (let i = -1; i <= count; i++) {
    const [x0, x1] = [left + i * step, left + (i + 1) * step];
    d += ` C ${x0 + step / 2} ${y(i)} ${x1 - step / 2} ${y(i + 1)} ${x1} ${y(i + 1)}`;
  }
  return `${d} L ${left + (count + 1) * step} ${height * 1.6} Z`;
};

const earth = ({ width, height, ground }: PlaceSetting, color: string, top = ground) => {
  const { left, span } = ends(width);
  return <rect x={left} y={top} width={span} height={height * 1.6 - top} fill={color} />;
};

const roundTree = (x: number, y: number, size: number, leaf: string, light: string, trunk: string, lean: number) => (
  <g key={`${x}`} transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M -13 4 C -9 -60 -10 -90 -12 -130 L 12 -130 C 10 -90 9 -60 15 4 Z" fill={trunk} />
    <g transform={`rotate(${lean} 0 -120)`}>
      <path d="M -92 -150 A 58 58 0 0 1 -70 -240 A 76 76 0 0 1 62 -252 A 60 60 0 0 1 92 -152 A 50 50 0 0 1 20 -112 A 56 56 0 0 1 -92 -150 Z" fill={leaf} />
      <path d="M -58 -206 A 62 62 0 0 1 24 -252" fill="none" stroke={light} strokeWidth={15} strokeLinecap="round" />
    </g>
  </g>
);

const pine = (key: string, x: number, y: number, size: number, leaf: string, light: string, trunk: string, snow?: string) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${size})`}>
    <rect x={-11} y={-50} width={22} height={56} fill={trunk} />
    {[0, 1, 2].map((i) => {
      const [half, low, high] = [84 - i * 20, -40 - i * 68, -158 - i * 64];
      return (
        <g key={i}>
          <path d={`M 0 ${high} Q ${half * 0.4} ${(low + high) / 2} ${half} ${low} Q 0 ${low + 16} ${-half} ${low} Q ${-half * 0.4} ${(low + high) / 2} 0 ${high} Z`} fill={leaf} />
          <path d={`M 0 ${high} Q ${-half * 0.4} ${(low + high) / 2} ${-half} ${low} Q ${-half * 0.5} ${low + 10} ${-half * 0.3} ${low + 11} Q ${-half * 0.1} ${(low + high) / 2} 0 ${high} Z`} fill={snow ?? light} opacity={snow ? 0.95 : 0.55} />
        </g>
      );
    })}
  </g>
);

const grass = (key: string, x: number, y: number, size: number, color: string, clock: number) => {
  const bend = wave(clock, 2.6, x * 0.0013) * 7;
  return (
    <path
      key={key} transform={`translate(${x} ${y}) scale(${size})`} fill={color}
      d={`M -30 6 Q -26 -20 ${-40 + bend} -46 Q -14 -26 -12 2 Q -8 -34 ${bend} -70 Q 8 -32 10 2 Q 16 -24 ${36 + bend} -50 Q 26 -18 28 6 Z`}
    />
  );
};

const city: PlaceDrawing = (s) => {
  const { width, height, ground, unit, tone, time, clock } = s;
  const { left, span } = ends(width);
  const lit = time !== "day";
  const row = (seed: string, count: number, rise: readonly [number, number], far: number, colors: readonly string[], windows: boolean) => {
    const random = createRandom(`city-${seed}`);
    const step = span / count;
    return list(count, (i) => {
      const wide = step * random.range(`w${i}`, 0.94, 1.12);
      const tall = random.range(`h${i}`, ...rise) * unit;
      const [x, top] = [left + i * step, ground - tall];
      const color = tone(random.pick(`c${i}`, colors), far);
      const columns = Math.max(2, Math.floor(wide / (58 * unit)));
      const rows = Math.floor((tall - 60 * unit) / (70 * unit));
      const cell = wide / (columns + 0.5);
      const on: string[] = [];
      const off: string[] = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
        const bright = lit && random.range(`l${i}-${r}-${c}`, 0, 1) < (time === "night" ? 0.42 : 0.2);
        (bright ? on : off).push(`M ${x + cell * (c + 0.5)} ${top + (36 + r * 70) * unit} h ${cell * 0.52} v ${38 * unit} h ${-cell * 0.52} Z`);
      }
      return (
        <g key={i}>
          <rect x={x} y={top} width={wide} height={tall + height} fill={color} />
          <rect x={x + wide * 0.82} y={top} width={wide * 0.18} height={tall + height} fill={tone("#2E3B52", 0.2)} opacity={0.16} />
          {random.range(`roof${i}`, 0, 1) < 0.4 ? <rect x={x + wide * 0.3} y={top - 34 * unit} width={wide * 0.3} height={36 * unit} fill={color} /> : null}
          {windows ? <><path d={off.join(" ")} fill={tone("#BFD9E6", far)} opacity={lit ? 0.22 : 0.7} /><path d={on.join(" ")} fill="#FFD978" opacity={1 - far * 0.5} /></> : null}
        </g>
      );
    });
  };
  const lamps = createRandom("lamps");
  const glow = lit ? 1 : 0;
  return [
    ...skyLayer(s),
    { depth: 0.2, art: row("far", 22, [330, 640], 0.66, ["#7E97B5", "#8AA3BF"], false) },
    { depth: 0.42, art: row("mid", 13, [270, 520], 0.34, ["#6F8FB3", "#8E86B5", "#5F9AA8"], true) },
    { depth: 0.68, art: row("near", 9, [170, 330], 0.06, ["#E08E6D", "#D9B36C", "#6FA8A0", "#B5738C"], true) },
    {
      depth: 1,
      art: (
        <>
          <rect x={left} y={ground - 34 * unit} width={span} height={60 * unit} fill={tone("#C9CCD1")} />
          <rect x={left} y={ground + 24 * unit} width={span} height={12 * unit} fill={tone("#A9ADB5")} />
          <rect x={left} y={ground + 36 * unit} width={span} height={height} fill={tone("#5A6072")} />
          {list(16, (i) => <rect key={i} x={left + (i * span) / 16} y={ground + 130 * unit} width={110 * unit} height={12 * unit} rx={4} fill={tone("#E9E4D2")} />)}
          {list(6, (i) => {
            const x = left + ((i + 0.5) * span) / 6;
            const flicker = lamps.range(i, 0, 1) < 0.2 && wave(clock, 0.31) > 0.93 ? 0.5 : 1;
            return (
              <g key={i} transform={`translate(${x} ${ground - 20 * unit}) scale(${unit})`}>
                {glow ? <path d="M 66 -398 L -54 34 L 206 34 Z" fill="#FFE39A" opacity={0.13 * flicker} /> : null}
                <path d="M 0 0 L 0 -380 Q 0 -416 40 -416 L 62 -416" fill="none" stroke={tone("#39435A")} strokeWidth={13} strokeLinecap="round" />
                <rect x={-15} y={-34} width={30} height={40} rx={6} fill={tone("#39435A")} />
                <path d="M 34 -404 L 98 -404 L 86 -424 L 46 -424 Z" fill={tone("#39435A")} />
                {glow ? <><circle cx={66} cy={-398} r={62} fill="#FFE39A" opacity={0.22 * flicker} /><ellipse cx={66} cy={-400} rx={25} ry={10} fill="#FFF3C9" opacity={flicker} /></> : null}
              </g>
            );
          })}
        </>
      ),
    },
  ];
};

const countryside: PlaceDrawing = (s) => {
  const { width, height, ground, unit, tone, clock, time } = s;
  const { left, span } = ends(width);
  const random = createRandom("country");
  const mill = { x: width * 0.2, y: ground - 250 * unit };
  return [
    ...skyLayer(s),
    { depth: 0.15, art: <path d={hills("far", s, ground - 120 * unit, 230 * unit, 6)} fill={tone("#7FB3A0", 0.55)} /> },
    {
      depth: 0.35,
      art: (
        <>
          <path d={hills("mid", s, ground - 50 * unit, 210 * unit, 5)} fill={tone("#7CBF6B", 0.24)} />
          <g transform={`translate(${mill.x} ${mill.y}) scale(${unit * 0.9})`}>
            <path d="M -44 190 L -28 -30 Q 0 -66 28 -30 L 44 190 Z" fill={tone("#F3EBDD", 0.1)} />
            <path d="M -34 -22 Q 0 -84 34 -22 Z" fill={tone("#B5523F", 0.1)} />
            <rect x={-13} y={56} width={26} height={34} rx={13} fill={time === "day" ? tone("#5C4A42") : "#FFD978"} />
            <g transform={`rotate(${clock * 22})`} fill={tone("#FFFDF6", 0.05)} stroke={tone("#6B5348")} strokeWidth={5}>
              {[0, 90, 180, 270].map((angle) => <g key={angle} transform={`rotate(${angle})`}><path d="M 0 0 L 0 -142" /><rect x={3} y={-142} width={30} height={108} rx={3} /></g>)}
            </g>
            <circle r={9} fill={tone("#6B5348")} />
          </g>
        </>
      ),
    },
    {
      depth: 0.62,
      art: (
        <>
          <path d={hills("near", s, ground + 10 * unit, 90 * unit, 6)} fill={tone("#62AD55", 0.1)} />
          {list(11, (i) => {
            const x = left + ((i + random.range(`x${i}`, 0.1, 0.9)) * span) / 11;
            return roundTree(x, ground + 6 * unit, unit * random.range(`s${i}`, 0.62, 0.95), tone(random.pick(`c${i}`, ["#4C9A55", "#5BAA4E", "#3F8F62"]), 0.06), tone("#8FCB6B", 0.06), tone("#7A5440"), wave(clock, 4.2, i * 0.17) * 1.2);
          })}
        </>
      ),
    },
    {
      depth: 1,
      art: (
        <>
          {earth(s, tone("#79BF58"), ground - 40 * unit)}
          <path d={`M ${left} ${ground + 44 * unit} Q ${width * 0.5} ${ground + 4 * unit} ${left + span} ${ground + 50 * unit} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill={tone("#69B04C")} />
          {list(26, (i) => grass(`g${i}`, left + random.range(`gx${i}`, 0, span), ground + random.range(`gy${i}`, 60, 220) * unit, unit * random.range(`gs${i}`, 0.45, 0.8), tone(i % 2 ? "#4F9640" : "#8FD066"), clock))}
          {list(20, (i) => <g key={i} transform={`translate(${left + random.range(`fx${i}`, 0, span)} ${ground + random.range(`fy${i}`, 40, 210) * unit}) scale(${unit})`}><circle r={9} fill={tone(random.pick(`fc${i}`, ["#FFFFFF", "#FFD84D", "#FF8FA3"]))} /><circle r={3.6} fill={tone("#E8A93B")} /></g>)}
        </>
      ),
    },
    { depth: 1.35, art: list(9, (i) => grass(`f${i}`, left + random.range(`hx${i}`, 0, span), height * 1.02, unit * random.range(`hs${i}`, 1.5, 2.4), tone("#3F8438"), clock)) },
  ];
};

const forest: PlaceDrawing = (s) => {
  const { width, height, ground, unit, tone, clock, time } = s;
  const { left, span } = ends(width);
  const random = createRandom("forest");
  const trunks = (seed: string, count: number, wide: number, color: string) => list(count, (i) => {
    const x = left + ((i + random.range(`${seed}x${i}`, 0.15, 0.85)) * span) / count;
    const w = wide * unit * random.range(`${seed}w${i}`, 0.7, 1.2);
    return <path key={i} d={`M ${x - w} ${ground + 20 * unit} C ${x - w * 0.45} ${ground - 120 * unit} ${x - w * 0.5} ${ground * 0.3} ${x - w * 0.42} ${-height * 0.5} L ${x + w * 0.42} ${-height * 0.5} C ${x + w * 0.5} ${ground * 0.3} ${x + w * 0.45} ${ground - 120 * unit} ${x + w} ${ground + 20 * unit} Z`} fill={color} />;
  });
  const canopy = (seed: string, count: number, size: number, y: number, color: string) => (
    <g fill={color}>
      <rect x={left} y={-height} width={span} height={height + y - size * 0.4} />
      {list(count, (i) => <circle key={i} cx={left + ((i + 0.5) * span) / count + wave(clock, 5, i * 0.13) * 5 * unit} cy={y + random.range(`${seed}${i}`, -0.35, 0.25) * size} r={size * random.range(`${seed}r${i}`, 0.7, 1.05)} />)}
    </g>
  );
  return [
    ...skyLayer({ ...s, clear: false }),
    { depth: 0.15, art: <><rect x={left} y={0} width={span} height={height} fill={tone("#A9D8B0", 0.35)} />{trunks("a", 20, 20, tone("#6FA58A", 0.35))}</> },
    { depth: 0.35, art: <>{trunks("b", 14, 34, tone("#5A8068", 0.16))}{canopy("ca", 26, 150 * unit, ground * 0.2, tone("#5FA973", 0.25))}</> },
    {
      depth: 0.6,
      art: (
        <>
          {time === "night" ? null : list(5, (i) => <path key={i} d={`M ${left + span * (0.22 + i * 0.13)} ${-60} l ${110 * unit} 0 l ${-260 * unit} ${ground + 60} l ${-210 * unit} 0 Z`} fill={time === "day" ? "#FFFBD0" : "#FFC98A"} opacity={0.14 + 0.06 * wave(clock, 5 + i, i * 0.3)} />)}
          {trunks("c", 8, 56, tone("#5B4A3F", 0.04))}
          {canopy("cb", 18, 170 * unit, ground * 0.07, tone("#3F8A5B", 0.06))}
          {list(16, (i) => grass(`b${i}`, left + ((i + random.range(`bx${i}`, 0, 1)) * span) / 16, ground + 14 * unit, unit * random.range(`bs${i}`, 1, 1.7), tone("#3E8A55", 0.06), clock))}
        </>
      ),
    },
    {
      depth: 1,
      art: (
        <>
          {earth(s, tone("#6C9E58"), ground - 24 * unit)}
          <path d={`M ${left} ${ground + 70 * unit} Q ${width / 2} ${ground + 20 * unit} ${left + span} ${ground + 80 * unit} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill={tone("#5B8B4C")} />
          {list(9, (i) => {
            const x = left + random.range(`mx${i}`, 0, span);
            return (
              <g key={i} transform={`translate(${x} ${ground + random.range(`my${i}`, 60, 190) * unit}) scale(${unit * random.range(`ms${i}`, 0.5, 0.95)})`}>
                <path d="M -9 0 Q -6 -22 -9 -36 L 9 -36 Q 6 -22 11 0 Z" fill={tone("#F3E6D0")} /><path d="M -36 -32 Q -32 -74 0 -74 Q 32 -74 36 -32 Q 0 -22 -36 -32 Z" fill={tone("#D9534A")} />
                <g fill={tone("#FFF3E2")}><circle cx={-14} cy={-50} r={6} /><circle cx={9} cy={-58} r={7} /><circle cx={20} cy={-42} r={5} /></g>
              </g>
            );
          })}
          {time === "night" ? list(26, (i) => {
            const on = Math.max(0, wave(clock, random.range(`lp${i}`, 2, 4), random.range(`lf${i}`, 0, 1)));
            const [x, y] = [random.range(`lx${i}`, 0, width) + wave(clock, 7, i * 0.2) * 40, ground - random.range(`ly${i}`, -60, 420) * unit + wave(clock, 4.4, i * 0.37) * 22];
            return <g key={i} transform={`translate(${x} ${y})`} fill="#E6FF8A" opacity={on}><circle r={15 * unit} opacity={0.25} /><circle r={4.5 * unit} /></g>;
          }) : null}
        </>
      ),
    },
    { depth: 1.4, art: list(8, (i) => grass(`f${i}`, left + ((i + random.range(`hx${i}`, 0, 1)) * span) / 8, height * 1.03, unit * random.range(`hs${i}`, 2, 3), tone("#28603F"), clock)) },
  ];
};

const beach: PlaceDrawing = (s) => {
  const { width, height, ground, unit, tone, clock, sky, time } = s;
  const { left, span } = ends(width);
  const random = createRandom("beach");
  const sea = ground - 230 * unit;
  const shore = ground - 50 * unit;
  const surf = (y: number, shift: number) => {
    const step = span / 10;
    return `M ${left} ${y} ${list(10, (i) => `Q ${left + (i + 0.5) * step} ${y + (i % 2 ? -1 : 1) * 16 * unit + shift} ${left + (i + 1) * step} ${y}`).join(" ")}`;
  };
  const tide = wave(clock, 5) * 13 * unit;
  return [
    ...skyLayer(s, [0.66, 0.24]),
    {
      depth: 0.2,
      art: (
        <>
          <rect x={left} y={sea} width={span} height={height} fill={tone("#2E9CC4", 0.12)} />
          <rect x={left} y={sea} width={span} height={50 * unit} fill={tone("#57B7D6", 0.3)} />
          {list(34, (i) => {
            const y = sea + random.range(`y${i}`, 8, 150) * unit;
            const long = random.range(`w${i}`, 40, 130) * unit * (0.5 + (y - sea) / (180 * unit));
            return <rect key={i} x={random.range(`x${i}`, 0, width) - long / 2 + wave(clock, 4, i * 0.21) * 10} y={y} width={long} height={5 * unit} rx={3} fill={time === "day" ? "#FFFFFF" : sky[2]} opacity={0.3 + 0.3 * wave(clock, 2.4, i * 0.31)} />;
          })}
          <g transform={`translate(${width * 0.27 + clock * 7} ${sea + 26 * unit}) rotate(${wave(clock, 3.4) * 2.4}) scale(${unit * 0.75})`}>
            <path d="M 4 -8 L 4 -168 Q 78 -90 84 -16 Z" fill={tone("#FFFFFF")} /><path d="M -6 -12 L -6 -138 Q -46 -70 -52 -14 Z" fill={tone("#F26D5B")} /><path d="M -74 0 L 88 0 Q 74 38 44 38 L -38 38 Q -66 30 -74 0 Z" fill={tone("#8A4B3A")} />
          </g>
        </>
      ),
    },
    {
      depth: 1,
      art: (
        <>
          <path d={`${surf(shore + tide, 4)} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill={tone("#FFFFFF")} />
          <path d={`${surf(shore + 16 * unit + tide * 0.8, 0)} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill={tone("#D8B77E")} />
          <path d={`${surf(shore + 46 * unit, 0)} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill={tone("#F3D9A2")} />
          {list(30, (i) => <ellipse key={i} cx={left + random.range(`dx${i}`, 0, span)} cy={ground + random.range(`dy${i}`, 40, 220) * unit} rx={random.range(`dr${i}`, 5, 15) * unit} ry={3.4 * unit} fill={tone("#DDBB7C")} />)}
          <g transform={`translate(${width * 0.9} ${ground + 30 * unit}) scale(${unit})`}>
            <path d="M -26 8 C -18 -150 -40 -290 -96 -420 L -66 -428 C -8 -300 14 -150 30 8 Z" fill={tone("#A9744F")} />
            {list(6, (i) => <path key={i} d={`M ${-22 + i * 0.4} ${-40 - i * 62} q 22 10 ${44 - i * 2} 2`} transform={`translate(${-i * i * 2.2} 0)`} stroke={tone("#8A5A3C")} strokeWidth={6} fill="none" />)}
            <g transform="translate(-82 -424)">
              {[-168, -128, -78, -28, 12, 48].map((angle, i) => (
                <g key={angle} transform={`rotate(${angle + wave(clock, 3.6, i * 0.12) * 3})`}><path d="M 0 0 Q 110 -66 236 18 Q 170 -8 128 22 Q 108 -4 78 20 Q 56 -2 0 12 Z" fill={tone(i % 2 ? "#3E9A5E" : "#55B36A")} /></g>
              ))}
              <g fill={tone("#7A4B34")}><circle cx={-10} cy={18} r={17} /><circle cx={18} cy={22} r={16} /></g>
            </g>
          </g>
        </>
      ),
    },
  ];
};

const mountains: PlaceDrawing = (s) => {
  const { width, height, ground, unit, tone, clock } = s;
  const { left, span } = ends(width);
  const random = createRandom("mountains");
  const peaks = (seed: string, count: number, rise: readonly [number, number], far: number, color: string) => list(count, (i) => {
    const x = left + ((i + random.range(`${seed}x${i}`, 0.2, 0.8)) * span) / count;
    const tall = random.range(`${seed}h${i}`, ...rise) * unit;
    const half = tall * random.range(`${seed}w${i}`, 0.8, 1.1);
    const at = (share: number, side: number) => `${x + half * share * side} ${ground - tall * (1 - share)}`;
    return (
      <g key={i}>
        <path d={`M ${x} ${ground - tall} L ${at(1.5, 1)} L ${at(1.5, -1)} Z`} fill={tone(color, far)} />
        <path d={`M ${x} ${ground - tall} L ${at(1.5, 1)} L ${x + half * 0.2} ${ground + tall * 0.5} L ${x - half * 0.08} ${ground - tall * 0.5} L ${x + half * 0.1} ${ground - tall * 0.74} Z`} fill={tone("#2B3A5C", far)} opacity={0.28} />
        <path d={`M ${x} ${ground - tall} L ${at(0.36, 1)} L ${x + half * 0.2} ${ground - tall * 0.71} L ${x + half * 0.09} ${ground - tall * 0.58} L ${x - half * 0.05} ${ground - tall * 0.71} L ${x - half * 0.18} ${ground - tall * 0.6} L ${at(0.33, -1)} Z`} fill={tone("#FFFFFF", far * 0.4)} />
      </g>
    );
  });
  return [
    ...skyLayer(s),
    { depth: 0.12, art: peaks("a", 8, [420, 620], 0.6, "#7C94BF") },
    { depth: 0.28, art: peaks("b", 6, [300, 500], 0.28, "#6C82AE") },
    {
      depth: 0.6,
      art: (
        <>
          <path d={hills("pines", s, ground - 10 * unit, 70 * unit, 6)} fill={tone("#DCE9F3", 0.12)} />
          {list(24, (i) => pine(`p${i}`, left + ((i + random.range(`px${i}`, 0, 1)) * span) / 24, ground - random.range(`py${i}`, -8, 28) * unit, unit * random.range(`ps${i}`, 0.6, 1.05), tone("#35655E", 0.1), tone("#4C8072", 0.1), tone("#5B4438"), tone("#FFFFFF")))}
        </>
      ),
    },
    {
      depth: 1,
      art: (
        <>
          {earth(s, tone("#EDF4FA"), ground - 30 * unit)}
          <path d={`M ${left} ${ground + 60 * unit} Q ${width * 0.3} ${ground + 10 * unit} ${width * 0.7} ${ground + 70 * unit} T ${left + span} ${ground + 50 * unit} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill={tone("#D3E2F0")} />
          {list(16, (i) => <path key={i} d={`M ${left + random.range(`sx${i}`, 0, span)} ${ground + random.range(`sy${i}`, 30, 200) * unit} l ${random.range(`sw${i}`, 50, 130) * unit} 0`} stroke={tone("#FFFFFF")} strokeWidth={9 * unit} strokeLinecap="round" opacity={0.9} />)}
          {pine("big", width * 0.07 + wave(clock, 6) * 2, ground + 46 * unit, unit * 1.75, tone("#2E5A54"), tone("#477A6C"), tone("#5B4438"), tone("#FFFFFF"))}
        </>
      ),
    },
  ];
};

const space: PlaceDrawing = ({ width, height, ground, unit, clock, id }) => {
  const { left, span } = ends(width);
  const random = createRandom("space");
  const stars = (seed: string, count: number, size: number) => list(count, (i) => (
    <circle
      key={i} cx={left + random.range(`${seed}x${i}`, 0, span)} cy={random.range(`${seed}y${i}`, -height * 0.3, height)} r={random.range(`${seed}r${i}`, 0.5, 1) * size * unit}
      fill={random.pick(`${seed}c${i}`, ["#FFFFFF", "#FFFFFF", "#BFD4FF", "#FFE0B8"])} opacity={0.6 + 0.4 * wave(clock, random.range(`${seed}p${i}`, 2, 6), random.range(`${seed}f${i}`, 0, 1))}
    />
  ));
  const ring = (front: boolean) => <path d={front ? "M -250 0 A 250 58 0 0 0 250 0" : "M -250 0 A 250 58 0 0 1 250 0"} fill="none" stroke="#F0D2A2" strokeWidth={30} opacity={0.9} />;
  const [bx, by] = [width * 0.17, ground * 0.42];
  return [
    {
      depth: 0,
      art: (
        <>
          <radialGradient id={`${id}-deep`} cx="0.6" cy="0.35" r="0.9"><stop offset="0" stopColor="#2F2A6B" /><stop offset="0.5" stopColor="#17163F" /><stop offset="1" stopColor="#0A0A22" /></radialGradient>
          <radialGradient id={`${id}-cloud`}><stop offset="0" stopColor="#8E5BD0" stopOpacity="0.5" /><stop offset="1" stopColor="#8E5BD0" stopOpacity="0" /></radialGradient>
          <rect width={width} height={height} fill={`url(#${id}-deep)`} />
          <ellipse cx={width * 0.7} cy={height * 0.3} rx={width * 0.36} ry={height * 0.3} fill={`url(#${id}-cloud)`} />
          <ellipse cx={width * 0.2} cy={height * 0.6} rx={width * 0.3} ry={height * 0.26} fill={`url(#${id}-cloud)`} opacity={0.6} />
        </>
      ),
    },
    { depth: 0.05, art: stars("a", 170, 2.6) },
    { depth: 0.12, art: stars("b", 60, 4.6) },
    {
      depth: 0.2,
      art: (
        <>
          <g transform={`translate(${width * 0.76} ${ground * 0.3 + wave(clock, 11) * 6}) rotate(-16) scale(${unit * 0.85})`}>
            {ring(false)}
            <circle r={135} fill="#D98E5F" />
            <clipPath id={`${id}-gas`}><circle r={135} /></clipPath>
            <g clipPath={`url(#${id}-gas)`}><path d="M -140 -70 Q 0 -40 140 -78 L 140 -46 Q 0 -10 -140 -40 Z M -140 24 Q 0 56 140 18 L 140 44 Q 0 84 -140 52 Z" fill="#EBB27E" /><circle cx={62} cy={46} r={150} fill="none" stroke="#5B2F4F" strokeWidth={90} opacity={0.32} /></g>
            {ring(true)}
          </g>
          <g transform={`translate(${bx} ${by}) scale(${unit * 0.8})`}>
            <circle r={70} fill="#5CB8C9" /><clipPath id={`${id}-blue`}><circle r={70} /></clipPath>
            <g clipPath={`url(#${id}-blue)`}><path d="M -70 -20 Q -30 -50 4 -22 Q 34 -4 18 18 Q -24 34 -70 12 Z M 20 30 Q 50 16 74 34 L 60 74 L 20 64 Z" fill="#7FD1A5" /><circle cx={32} cy={-18} r={84} fill="none" stroke="#1B2A5E" strokeWidth={50} opacity={0.34} transform="scale(-1 -1)" /></g>
          </g>
        </>
      ),
    },
    {
      depth: 1,
      art: (
        <>
          <path d={`M ${left} ${ground + 10 * unit} Q ${width * 0.1} ${ground - 36 * unit} ${width * 0.5} ${ground - 18 * unit} T ${left + span} ${ground - 4 * unit} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill="#9A9DB8" />
          <path d={`M ${left} ${ground + 90 * unit} Q ${width * 0.4} ${ground + 40 * unit} ${left + span} ${ground + 100 * unit} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill="#8487A6" />
          {list(15, (i) => {
            const r = random.range(`cr${i}`, 26, 95) * unit;
            return <g key={i} transform={`translate(${left + ((i + random.range(`cx${i}`, 0, 1)) * span) / 15} ${ground + random.range(`cy${i}`, 34, 200) * unit})`}><ellipse rx={r} ry={r * 0.3} fill="#6B6E90" /><ellipse cy={r * 0.07} rx={r * 0.9} ry={r * 0.22} fill="#787B9D" /></g>;
          })}
        </>
      ),
    },
  ];
};

const underwater: PlaceDrawing = ({ width, height, ground, unit, clock, id }) => {
  const { left, span } = ends(width);
  const random = createRandom("sea");
  const weed = (key: string, x: number, y: number, size: number, color: string) => {
    const a = wave(clock, 3.6, x * 0.0011) * 24;
    return <path key={key} transform={`translate(${x} ${y}) scale(${size})`} d={`M -13 4 C -30 -70 ${14 + a * 0.3} -120 ${-8 + a * 0.7} -190 C ${-22 + a} -230 ${4 + a * 1.2} -262 ${a * 1.5} -290 C ${30 + a * 1.2} -250 ${14 + a} -222 ${18 + a * 0.7} -186 C ${40 + a * 0.3} -110 2 -70 15 4 Z`} fill={color} />;
  };
  const fish = (key: string, i: number, y: number, size: number, body: string, stripe: string) => {
    const loop = width * 2.2;
    const side = i % 2 ? -1 : 1;
    const way = (random.range(`fx${key}`, 0, loop) + clock * random.range(`fv${key}`, 50, 120)) % loop;
    const x = side > 0 ? way - width * 0.6 : width * 1.6 - way;
    return (
      <g key={key} transform={`translate(${x} ${y + wave(clock, 3, i * 0.23) * 14}) scale(${side * size} ${size})`}>
        <path d={`M -48 0 L ${-86 + wave(clock, 0.6, i * 0.3) * 8} -30 Q -74 0 ${-86 + wave(clock, 0.6, i * 0.3) * 8} 30 Z`} fill={stripe} />
        <path d="M -56 0 Q -16 -46 34 -24 Q 58 -10 60 0 Q 58 12 34 25 Q -16 46 -56 0 Z" fill={body} />
        <path d="M -10 -33 Q 4 0 -10 33 L 8 31 Q 20 0 8 -32 Z" fill={stripe} />
        <circle cx={36} cy={-7} r={8} fill="#FFFFFF" /><circle cx={38} cy={-7} r={4} fill="#15233F" />
      </g>
    );
  };
  return [
    {
      depth: 0,
      art: (
        <>
          <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4CC5DC" /><stop offset="0.5" stopColor="#1E86B4" /><stop offset="1" stopColor="#12507F" /></linearGradient>
          <rect width={width} height={height} fill={`url(#${id}-sea)`} />
          {list(6, (i) => {
            const x = width * (0.06 + i * 0.17) + wave(clock, 9, i * 0.2) * 46;
            return <path key={i} d={`M ${x} -20 l ${80 * unit} 0 l ${(230 + i * 24) * unit} ${ground} l ${-330 * unit} 0 Z`} fill="#D8FBFF" opacity={0.1 + 0.045 * wave(clock, 4 + i * 0.6, i * 0.31)} />;
          })}
        </>
      ),
    },
    {
      depth: 0.3,
      art: (
        <>
          <path d={`M ${left} ${ground - 40 * unit} Q ${width * 0.05} ${ground - 290 * unit} ${width * 0.3} ${ground - 130 * unit} Q ${width * 0.6} ${ground - 20 * unit} ${width * 0.85} ${ground - 240 * unit} Q ${width * 1.2} ${ground - 330 * unit} ${left + span} ${ground - 90 * unit} L ${left + span} ${height * 1.5} L ${left} ${height * 1.5} Z`} fill="#19689A" />
          {list(6, (i) => fish(`a${i}`, i, ground * (0.2 + i * 0.1), unit * 0.5, "#4FA8CC", "#7CC6DE"))}
        </>
      ),
    },
    { depth: 0.6, art: <>{list(15, (i) => weed(`w${i}`, left + ((i + random.range(`wx${i}`, 0, 1)) * span) / 15, ground + 10 * unit, unit * random.range(`ws${i}`, 0.5, 0.95), i % 2 ? "#1F8F83" : "#2AA58A"))}{list(4, (i) => fish(`b${i}`, i, ground * (0.16 + i * 0.16), unit * 0.95, ["#FF9F4A", "#FFD24D", "#F26D7D", "#FF9F4A"][i] ?? "", "#FFF3DC"))}</> },
    {
      depth: 1,
      art: (
        <>
          <path d={`M ${left} ${ground - 20 * unit} Q ${width * 0.25} ${ground - 50 * unit} ${width * 0.55} ${ground - 16 * unit} T ${left + span} ${ground - 30 * unit} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill="#D9C08B" />
          <path d={`M ${left} ${ground + 80 * unit} Q ${width * 0.5} ${ground + 30 * unit} ${left + span} ${ground + 90 * unit} L ${left + span} ${height * 1.6} L ${left} ${height * 1.6} Z`} fill="#C8AC75" />
          {[[0.06, "#F2708A", 1.2], [0.93, "#F59B5C", 1.05], [1.22, "#B77BD6", 1.2], [-0.2, "#F59B5C", 1]].map(([x, color, size]) => (
            <path key={String(x)} transform={`translate(${width * Number(x)} ${ground + 40 * unit}) scale(${unit * Number(size)})`} d="M 0 0 L 0 -110 M 0 -40 Q -60 -50 -64 -120 M 0 -60 Q 54 -70 58 -150 M -52 -82 Q -92 -90 -94 -132 M 46 -100 Q 84 -104 90 -138 M 0 -100 Q -14 -140 -8 -178" fill="none" stroke={String(color)} strokeWidth={25} strokeLinecap="round" />
          ))}
          {list(28, (i) => {
            const [rise, life] = [random.range(`bv${i}`, 70, 150), ground + 120];
            const y = ground - ((random.range(`by${i}`, 0, life) + clock * rise) % life);
            return <circle key={i} cx={random.range(`bx${i}`, 0, width) + wave(clock, 2.2, i * 0.3) * 12} cy={y} r={random.range(`br${i}`, 4, 13) * unit} fill="#FFFFFF" fillOpacity={0.12} stroke="#E3FBFF" strokeWidth={2.6} opacity={0.75} />;
          })}
        </>
      ),
    },
    { depth: 1.35, art: list(5, (i) => weed(`f${i}`, left + ((i + random.range(`hx${i}`, 0, 1)) * span) / 5, height * 1.08, unit * 1.4, "#0F5F66")) },
  ];
};

const room: PlaceDrawing = (s) => {
  const { width, height, ground, unit, tone, time, clock, sky, cloud, id } = s;
  const { left, span } = ends(width);
  const random = createRandom("room");
  // Lamps keep a room brighter than the street outside.
  const inside = (color: string) => (time === "night" ? tint(color, "#2A2450", 0.3) : color);
  const floor = ground - 70 * unit;
  const window = { x: width * 0.5, y: floor - 470 * unit };
  const books = ["#D9534A", "#F0B43C", "#3E8E9C", "#6A5CA8", "#E9E2D0", "#57A773"];
  return [
    {
      depth: 1,
      art: (
        <>
          <rect x={left} y={-height} width={span} height={height + floor} fill={inside("#8FC1BE")} />
          {list(24, (i) => <rect key={i} x={left + (i * span) / 24} y={-height} width={span / 48} height={height + floor} fill={inside("#9ACBC6")} />)}
          <g transform={`translate(${window.x} ${window.y}) scale(${unit})`}>
            <clipPath id={`${id}-pane`}><rect x={-230} y={-170} width={460} height={340} /></clipPath>
            <g clipPath={`url(#${id}-pane)`}>
              <rect x={-230} y={-170} width={460} height={340} fill={sky[1]} /><rect x={-230} y={40} width={460} height={130} fill={sky[2]} />
              <circle cx={110} cy={-70} r={38} fill={time === "night" ? "#FFF6D6" : "#FFF1B0"} />
              {time === "night" ? list(16, (i) => <circle key={i} cx={random.range(`sx${i}`, -220, 220)} cy={random.range(`sy${i}`, -165, 40)} r={2.4} fill="#FFFFFF" />) : null}
              <path transform={`translate(${((clock * 8 + 120) % 640) - 320} -60) scale(0.7)`} d="M -130 30 A 38 38 0 0 1 -108 -38 A 62 62 0 0 1 8 -66 A 54 54 0 0 1 98 -32 A 34 34 0 0 1 118 30 Z" fill={cloud} opacity={0.9} />
              <path d="M -240 110 Q -110 30 20 104 Q 130 46 250 96 L 250 180 L -240 180 Z" fill={tone("#6FB266", 0.1)} />
            </g>
            <path d="M -230 -170 h 460 v 340 h -460 Z M 0 -170 v 340 M -230 -10 h 460" fill="none" stroke={inside("#FFFDF6")} strokeWidth={20} />
            <rect x={-262} y={172} width={524} height={26} rx={6} fill={inside("#FFFDF6")} />
            {[-1, 1].map((side) => <path key={side} transform={`scale(${side} 1)`} d={`M 196 -214 L 340 -214 Q ${326 + wave(clock, 5) * 4} 20 ${346 + wave(clock, 5, 0.2) * 5} 214 L 252 214 Q 268 0 196 -214 Z`} fill={inside("#E9795D")} />)}
            <rect x={-366} y={-232} width={732} height={20} rx={10} fill={inside("#8A5A44")} />
          </g>
          <g transform={`translate(${width * 0.14} ${floor - 400 * unit}) scale(${unit})`}>
            {[0, 150].map((y, shelf) => (
              <g key={y} transform={`translate(0 ${y})`}>
                {list(9, (i) => {
                  const tall = random.range(`bh${shelf}${i}`, 66, 108);
                  return <rect key={i} x={-150 + i * 27} y={-tall} width={24} height={tall} rx={3} fill={inside(books[(i * 5 + shelf * 2) % books.length] as string)} transform={i === 8 ? "rotate(12 70 0)" : undefined} />;
                })}
                <rect x={-175} y={0} width={350} height={18} rx={5} fill={inside("#8A5A44")} />
              </g>
            ))}
          </g>
          <rect x={left} y={floor - 26 * unit} width={span} height={26 * unit} fill={inside("#FFFDF6")} />
          {earth(s, inside("#C98F62"), floor)}
          {list(5, (i) => <path key={i} d={`M ${left} ${floor + (34 + i * i * 22 + i * 26) * unit} h ${span}`} stroke={inside("#B57B50")} strokeWidth={4 * unit} />)}
          <ellipse cx={width / 2} cy={ground + 60 * unit} rx={620 * unit} ry={92 * unit} fill={inside("#F2E3C6")} /><ellipse cx={width / 2} cy={ground + 60 * unit} rx={540 * unit} ry={74 * unit} fill="none" stroke={inside("#E9795D")} strokeWidth={12 * unit} />
          <g transform={`translate(${width * 0.94} ${floor + 34 * unit}) scale(${unit})`}>
            {[-52, -24, 4, 30, 56].map((angle, i) => <path key={angle} transform={`rotate(${angle + wave(clock, 5, i * 0.2) * 1.2} 0 -90)`} d="M 0 -86 Q -46 -190 0 -300 Q 46 -190 0 -86 Z" fill={inside(i % 2 ? "#3F8F62" : "#57A773")} />)}
            <path d="M -56 -104 L 56 -104 L 42 0 L -42 0 Z" fill={inside("#E9E2D0")} />
          </g>
          <g transform={`translate(${width * 0.8} ${floor + 20 * unit}) scale(${unit})`}>
            <path d="M -50 0 L 50 0 M 0 0 L 0 -420" stroke={inside("#4B4453")} strokeWidth={13} strokeLinecap="round" />
            {time === "day" ? null : <circle cy={-450} r={240} fill="#FFDF95" opacity={0.2} />}
            <path d="M -50 -520 L 50 -520 L 84 -400 L -84 -400 Z" fill={time === "day" ? "#F6E3B4" : "#FFE9AE"} />
          </g>
        </>
      ),
    },
  ];
};

/**
 * Built-in places.
 * - `city`: a street with three rows of buildings and lamps that light up in the evening.
 * - `countryside`: hills, trees, flowers and a turning windmill.
 * - `forest`: tall trees, light shafts and mushrooms. Fireflies at night.
 * - `beach`: surf, a palm and a sailing boat.
 * - `mountains`: snowy peaks and pines.
 * - `space`: planets and stars above a moon surface. Always dark.
 * - `underwater`: light from above, fish, coral and bubbles. Always the same light.
 * - `room`: a living room whose window shows the time of day.
 * @capability environments
 * @preview environments
 * @example <Environment place="forest" time="night">...</Environment>
 */
export const places = { city, countryside, forest, beach, mountains, space, underwater, room } satisfies Record<string, PlaceDrawing>;

export type PlaceName = keyof typeof places;
