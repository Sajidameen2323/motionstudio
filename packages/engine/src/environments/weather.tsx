import type { ReactNode } from "react";
import { createRandom } from "../core/random";
import type { WeatherName } from "./light";

interface WeatherPaint {
  clock: number;
  width: number;
  height: number;
  ground: number;
  unit: number;
  night: boolean;
}

/** Falls without end: each drop returns to the top, at a moment hidden above the frame. */
const falling = (start: number, speed: number, clock: number, length: number, margin: number) =>
  (((start + clock * speed) % (length + margin * 2)) + length + margin * 2) % (length + margin * 2) - margin;

const rain = ({ clock, width, height, ground, unit, night }: WeatherPaint, near: boolean) => {
  const random = createRandom(near ? "rain-near" : "rain-far");
  const [count, speed, long] = near ? [60, 2300, 88] : [130, 1700, 52];
  const drops = Array.from({ length: count }, (_, i) => {
    const y = falling(random.range(`y${i}`, 0, height * 1.2), speed * unit, clock, height, 100);
    const x = random.range(`x${i}`, -100, width + 260) - (y / height) * 150 * unit;
    return `M ${x.toFixed(1)} ${y.toFixed(1)} l ${-long * 0.13 * unit} ${long * unit}`;
  });
  return (
    <>
      <path d={drops.join(" ")} stroke={night ? "#A9BCF0" : "#E6F2FA"} strokeWidth={(near ? 4.5 : 2.6) * unit} strokeLinecap="round" opacity={near ? 0.5 : 0.45} />
      {near ? null : Array.from({ length: 34 }, (_, i) => {
        const period = random.range(`p${i}`, 0.35, 0.6);
        const turn = clock / period + random.range(`f${i}`, 0, 1);
        const [step, age] = [Math.floor(turn), turn % 1];
        return (
          <ellipse
            key={i} cx={random.range(`sx${i}-${step}`, 0, width)} cy={random.range(`sy${i}-${step}`, ground + 10, Math.max(ground + 20, height))}
            rx={26 * unit * age} ry={7 * unit * age} fill="none" stroke={night ? "#A9BCF0" : "#FFFFFF"} strokeWidth={3 * unit} opacity={0.65 * (1 - age)}
          />
        );
      })}
    </>
  );
};

const snow = ({ clock, width, height, unit }: WeatherPaint, near: boolean) => {
  const random = createRandom(near ? "snow-near" : "snow-far");
  return Array.from({ length: near ? 34 : 95 }, (_, i) => {
    const y = falling(random.range(`y${i}`, 0, height * 1.2), random.range(`v${i}`, 80, 150) * unit * (near ? 1.7 : 1), clock, height, 40);
    return (
      <circle
        key={i} cx={random.range(`x${i}`, -60, width + 60) + Math.sin(clock * random.range(`s${i}`, 0.6, 1.5) + i) * 34 * unit} cy={y}
        r={random.range(`r${i}`, 3, 7) * unit * (near ? 1.9 : 1)} fill="#FFFFFF" opacity={near ? 0.75 : 0.9}
      />
    );
  });
};

const leaves = ({ clock, width, height, unit, night }: WeatherPaint, near: boolean) => {
  const random = createRandom(near ? "leaves-near" : "leaves-far");
  return Array.from({ length: near ? 9 : 22 }, (_, i) => {
    const y = falling(random.range(`y${i}`, 0, height * 1.2), random.range(`v${i}`, 90, 170) * unit, clock, height, 60);
    const x = falling(random.range(`x${i}`, 0, width), 70 * unit, clock, width, 80) + Math.sin(clock * 1.6 + i) * 60 * unit;
    return (
      <g key={i} transform={`translate(${x} ${y}) rotate(${Math.sin(clock * 2 + i) * 70 + i * 40}) scale(${unit * (near ? 1.7 : 1)} ${unit * (near ? 1.7 : 1) * (0.35 + 0.65 * Math.abs(Math.cos(clock * 1.7 + i)))})`}>
        <path d="M -20 0 Q -4 -15 20 0 Q -4 15 -20 0 Z" fill={random.pick(`c${i}`, night ? ["#7A4A52", "#80603F"] : ["#E2703A", "#F0A83C", "#C8473C"])} />
      </g>
    );
  });
};

const fog = ({ clock, width, height, ground, unit, night }: WeatherPaint, near: boolean) => {
  const color = night ? "#46507E" : "#E8EEF2";
  return Array.from({ length: near ? 2 : 4 }, (_, i) => {
    const loop = width * 2;
    const x = ((i * loop) / (near ? 2 : 4) + clock * (18 + i * 7 + (near ? 22 : 0))) % loop - width * 0.5;
    return (
      <ellipse
        key={i} cx={x} cy={near ? Math.min(height, ground + 90 * unit) : ground - (30 + i * 60) * unit} rx={width * 0.55} ry={(near ? 74 : 100) * unit}
        fill={color} opacity={near ? 0.5 : 0.42} style={{ filter: `blur(${38 * unit}px)` }}
      />
    );
  });
};

/** Each is drawn twice: far behind the characters, and near in front of them. */
export const weathers: Record<WeatherName, ((paint: WeatherPaint, near: boolean) => ReactNode) | null> = {
  clear: null, rain, snow, leaves, fog,
};
