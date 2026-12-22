import { getPointAtLength, getLength } from "@remotion/paths";
import type { ReactNode } from "react";
import { brightness } from "../core/color";
import { finite, MotionStudioError } from "../core/errors";
import { useClock, useStagger } from "../core/hooks";
import { motionAt } from "../core/motion";
import type { Gap } from "../core/tokens";
import { useStyle } from "../styles/context";
import { Piece } from "../styles/material";

interface FrameProps {
  /** Left edge, in pixels of the stage. */
  x: number;
  /** Top edge, in pixels of the stage. */
  y: number;
  /** Width, including labels. */
  width: number;
  /** Height, including labels. */
  height: number;
  /** Seconds into the scene at which it starts to build. Default 0. */
  at?: number;
}

interface NumberProps {
  /** Text before every number, for example "$". */
  prefix?: string;
  /** Text after every number, for example "%". */
  suffix?: string;
  /** Digits after the decimal point. Default 0. */
  decimals?: number;
}

const writer = ({ prefix = "", suffix = "", decimals = 0 }: NumberProps) => {
  const format = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (value: number) => `${prefix}${format.format(value)}${suffix}`;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const onColor = (color: string) => (brightness(color) > 140 ? "#16131C" : "#FFFFFF");

const needs = <T,>(items: readonly T[], least: number, most: number, what: string) => {
  if (items.length >= least && items.length <= most) return;
  throw new MotionStudioError(`${what} from ${least} to ${most}, got ${items.length}.`);
};

const known = (labels: readonly string[], highlight: string | undefined, what: string) => {
  if (highlight === undefined || labels.includes(highlight)) return;
  throw new MotionStudioError(`${what} has nothing called "${highlight}" to highlight. Available: ${labels.join(", ")}.`);
};

/** Break a label into at most two lines of about `room` pixels. */
const wrap = (label: string, room: number, size: number): string[] => {
  const limit = Math.max(4, room / (size * 0.54));
  const words = label.split(/\s+/);
  if (label.length <= limit || words.length < 2) return [label];
  let first = words[0] ?? "";
  let next = 1;
  while (next < words.length - 1 && `${first} ${words[next] ?? ""}`.length <= limit) first += ` ${words[next++] ?? ""}`;
  return [first, words.slice(next).join(" ")];
};

export interface ChartItem {
  label: string;
  value: number;
}

export interface BarChartProps extends FrameProps, NumberProps {
  /** One to twelve bars, in the order they appear. Sort them by value unless they have an order of their own. */
  items: readonly ChartItem[];
  /** "rows" lie down and suit long names, "columns" stand up and suit time. Default "rows". */
  direction?: "rows" | "columns";
  /** Label of the one bar the scene is about. The others step back. Default: all are equal. */
  highlight?: string;
  /** Delay between bars. Default "loose". */
  gap?: Gap;
  /** Value at the full length of the scale. Default: the largest value. */
  max?: number;
}

/**
 * Bars that grow from a shared zero line while their numbers count up. Every bar is named and
 * numbered, so it needs no axis and no legend. Use inside a `Stage`.
 * @capability charts
 * @preview charts
 * @example <BarChart x={200} y={300} width={1500} height={560} items={[{ label: "Cheetah", value: 104 }, { label: "Horse", value: 70 }]} highlight="Cheetah" suffix=" km/h" />
 */
export const BarChart = ({ items, direction = "rows", highlight, gap = "loose", max, x, y, width, height, at = 0, ...numbers }: BarChartProps) => {
  const { palette, shape, type, motion } = useStyle();
  const { time } = useClock();
  const startOf = useStagger({ at, gap });
  needs(items, 1, 12, "BarChart shows");
  known(items.map(({ label }) => label), highlight, "BarChart");
  if (items.some(({ value }) => finite(value, "BarChart value") < 0)) {
    throw new MotionStudioError("BarChart cannot show values below 0. Use LineChart for those.");
  }
  const top = finite(max ?? Math.max(...items.map(({ value }) => value)), "BarChart max");
  if (top <= 0) throw new MotionStudioError("BarChart needs at least one value above 0.");
  const write = writer(numbers);
  const rows = direction === "rows";
  const band = (rows ? height : width) / items.length;
  const size = rows ? Math.min(46, band * 0.4) : Math.min(42, band * 0.21);
  const numberRoom = rows ? Math.max(...items.map(({ value }) => write(value).length)) * size * 0.68 + size : size * 1.7;
  const nameRoom = rows ? Math.min(width * 0.34, Math.max(...items.map(({ label }) => label.length)) * size * 0.58 + size) : size * 2.9;
  const reach = (rows ? width : height) - nameRoom - numberRoom;
  if (reach < 40) throw new MotionStudioError("BarChart has no room for its bars. Make it larger or the labels shorter.");
  const thick = Math.min(band * 0.62, rows ? 92 : 170);
  const round = Math.min(shape.radius, thick * 0.3);
  return (
    <g fontSize={size} fill={palette.ink}>
      {items.map(({ label, value }, i) => {
        const grown = motionAt(time, { from: 0, to: 1, at: startOf(i), duration: "slow" }, motion);
        const shown = clamp(motionAt(time, { from: 0, to: 1, at: startOf(i), duration: "fast", ease: "linear" }, motion));
        const chosen = highlight === undefined || highlight === label;
        const long = Math.max(0, (value / top) * reach * grown);
        const middle = (i + 0.5) * band;
        const color = chosen ? palette.accent : palette.muted;
        const r = Math.min(round, long / 2);
        const number = write(value * clamp(grown));
        const [bx, by] = rows ? [x + nameRoom, y + middle - thick / 2] : [x + middle - thick / 2, y + height - nameRoom - long];
        // Round only where the value ends: the other end stands on the zero line.
        const d = rows
          ? `M ${bx} ${by} h ${long - r} q ${r} 0 ${r} ${r} v ${thick - 2 * r} q 0 ${r} ${-r} ${r} h ${r - long} Z`
          : `M ${bx} ${by + long} v ${r - long} q 0 ${-r} ${r} ${-r} h ${thick - 2 * r} q ${r} 0 ${r} ${r} v ${long - r} Z`;
        return (
          <g key={label} opacity={chosen ? 1 : 0.9}>
            {long > 0.5 ? (
              <Piece><path d={d} fill={color} stroke={shape.outline > 0 ? palette.ink : "none"} strokeWidth={shape.outline} strokeLinejoin="round" /></Piece>
            ) : null}
            <g opacity={shown} fontWeight={chosen && highlight !== undefined ? 800 : type.bodyWeight}>
              {wrap(label, rows ? nameRoom : band * 0.94, size).map((line, n, all) =>
                rows ? (
                  <text key={n} x={x + nameRoom - size * 0.6} y={y + middle + size * (0.35 + (n - (all.length - 1) / 2) * 1.1)} textAnchor="end">{line}</text>
                ) : (
                  <text key={n} x={x + middle} y={y + height - nameRoom + size * (1.5 + n * 1.15)} textAnchor="middle">{line}</text>
                ),
              )}
              <text
                x={rows ? bx + long + size * 0.55 : x + middle} y={rows ? y + middle + size * 0.36 : by - size * 0.6}
                textAnchor={rows ? "start" : "middle"} fontWeight={800} style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {number}
              </text>
            </g>
          </g>
        );
      })}
      <path
        d={rows ? `M ${x + nameRoom} ${y} v ${height}` : `M ${x} ${y + height - nameRoom} h ${width}`}
        stroke={palette.ink} strokeWidth={3} opacity={clamp((time - at) * 3)}
      />
    </g>
  );
};

/** Clean steps for an axis: 1, 2 or 5 times a power of ten. */
export const ticksOf = (low: number, high: number, about = 4): number[] => {
  const rough = (high - low || 1) / about;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((n) => n * power >= rough) ?? 10) * power;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.ceil(high / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
};

export interface ChartLine {
  label: string;
  /** One value per step, all lines equally long. */
  values: readonly number[];
}

export interface LineChartProps extends FrameProps, NumberProps {
  /** One to four lines. */
  lines: readonly ChartLine[];
  /** Names along the bottom, evenly spread, for example the first and last year. */
  steps: readonly string[];
  /** Label of the one line the scene is about. The others turn grey. Default: all are equal. */
  highlight?: string;
  /** Lowest value of the scale. Default 0, or lower if the values are. */
  from?: number;
  /** Seconds the lines take to draw. Default 1.8. */
  seconds?: number;
}

/**
 * Change over time. The lines draw themselves from left to right, then their name and last value
 * appear at the end, where the viewer is looking. Use inside a `Stage`.
 * @capability charts
 * @preview charts
 * @example <LineChart x={200} y={300} width={1500} height={560} steps={["2000", "2010", "2020"]} lines={[{ label: "Solar", values: [1, 12, 80] }]} />
 */
export const LineChart = ({ lines, steps, highlight, from, seconds = 1.8, x, y, width, height, at = 0, ...numbers }: LineChartProps) => {
  const { palette, shape, motion } = useStyle();
  const { time } = useClock();
  needs(lines, 1, 4, "LineChart shows");
  needs(steps, 2, 12, "LineChart needs `steps`");
  known(lines.map(({ label }) => label), highlight, "LineChart");
  const count = lines[0]?.values.length ?? 0;
  if (count < 2 || lines.some(({ values }) => values.length !== count)) {
    throw new MotionStudioError("LineChart lines need at least two values each, and the same number of them.");
  }
  if (!(finite(seconds, "LineChart seconds") > 0)) throw new MotionStudioError("LineChart `seconds` must be above 0.");
  const all = lines.flatMap(({ values }) => values.map((value) => finite(value, "LineChart value")));
  const ticks = ticksOf(Math.min(from ?? 0, ...all), Math.max(...all));
  const [low, high] = [ticks[0] ?? 0, ticks.at(-1) ?? 1];
  const write = writer(numbers);
  const size = Math.max(22, Math.min(40, height * 0.065));
  const left = Math.max(...ticks.map((tick) => write(tick).length)) * size * 0.62 + size * 0.5;
  const right = Math.max(...lines.map(({ label, values }) => Math.max(label.length, write(values.at(-1) ?? 0).length * 1.3))) * size * 0.64 + size;
  const [w, h] = [width - left - right, height - size * 2.4];
  if (w < 80 || h < 80) throw new MotionStudioError("LineChart is too small for its labels. Make it larger.");
  const px = (i: number) => x + left + (i / (count - 1)) * w;
  const py = (value: number) => y + size * 0.5 + h * (1 - (value - low) / (high - low));
  const drawn = motionAt(time, { from: 0, to: 1, at: at + 0.3, duration: seconds, ease: "move" }, motion);
  const shown = clamp((time - at) * 3);
  // Names at the line ends are pushed apart until none overlap.
  const ends = lines
    .map(({ values }, i) => ({ i, y: py(values.at(-1) ?? 0) }))
    .sort((a, b) => a.y - b.y);
  ends.forEach((end, i) => {
    const before = ends[i - 1];
    if (before) end.y = Math.max(end.y, before.y + size * 2.5);
  });
  const over = (ends.at(-1)?.y ?? 0) - (y + h);
  if (over > 0) ends.forEach((end) => (end.y -= over));
  return (
    <g fontSize={size} fill={palette.ink}>
      <g opacity={shown}>
        {ticks.map((tick) => (
          <g key={tick}>
            <path d={`M ${x + left} ${py(tick)} h ${w}`} stroke={palette.muted} strokeWidth={tick === 0 ? 3 : 1.5} opacity={tick === 0 ? 0.9 : 0.35} />
            <text x={x + left - size * 0.5} y={py(tick) + size * 0.35} textAnchor="end" opacity={0.75} fontSize={size * 0.85}>{write(tick)}</text>
          </g>
        ))}
        {steps.map((step, i) => (
          <text key={i} x={x + left + (i / (steps.length - 1)) * w} y={y + height - size * 0.3} textAnchor="middle" opacity={0.75} fontSize={size * 0.85}>{step}</text>
        ))}
      </g>
      {lines.map(({ label, values }, i) => {
        const chosen = highlight === undefined || highlight === label;
        const color = !chosen ? palette.muted : highlight !== undefined || i === 0 ? palette.accent : (palette.series[i - 1] ?? palette.ink);
        const d = values.map((value, n) => `${n === 0 ? "M" : "L"} ${px(n)} ${py(value)}`).join(" ");
        const length = getLength(d);
        const tip = getPointAtLength(d, length * clamp(drawn)) ?? { x: px(0), y: py(values[0] ?? 0) };
        const thick = Math.max(7, shape.outline) * (chosen ? 1.25 : 0.8);
        const name = clamp((drawn - 0.94) * 18);
        const nameY = ends.find((end) => end.i === i)?.y ?? tip.y;
        return drawn <= 0 ? null : (
          <g key={label}>
            <Piece>
              <path d={d} fill="none" stroke={color} strokeWidth={thick} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${length * clamp(drawn)} ${length * 2}`} />
              <circle cx={tip.x} cy={tip.y} r={thick * 1.5} fill={color} stroke={palette.background} strokeWidth={4} />
            </Piece>
            <g opacity={name}>
              {Math.abs(nameY - tip.y) > size * 0.6 ? <path d={`M ${px(count - 1) + thick * 2} ${tip.y} L ${px(count - 1) + size * 0.85} ${nameY}`} stroke={palette.muted} strokeWidth={2} /> : null}
              <text x={px(count - 1) + size} y={nameY - size * 0.1} fontWeight={800} fontSize={size * 1.15}>{write(values.at(-1) ?? 0)}</text>
              <text x={px(count - 1) + size} y={nameY + size * 0.95} opacity={0.85}>{label}</text>
            </g>
          </g>
        );
      })}
    </g>
  );
};

export interface ShareBarProps extends FrameProps {
  /** Two to five parts of one whole. Their shares are worked out from the values. */
  parts: readonly ChartItem[];
  /** Label of the one part the scene is about. The others turn grey. Default: each has its own colour. */
  highlight?: string;
}

/**
 * One whole, split into parts: a bar that fills from left to right. Share and name stand at each
 * part, so it reads without a legend. Easier to judge than a pie. Use inside a `Stage`.
 * @capability charts
 * @preview charts
 * @example <ShareBar x={200} y={420} width={1500} height={260} parts={[{ label: "Salt water", value: 97.5 }, { label: "Fresh water", value: 2.5 }]} highlight="Fresh water" />
 */
export const ShareBar = ({ parts, highlight, x, y, width, height, at = 0 }: ShareBarProps) => {
  const { palette, shape, motion } = useStyle();
  const { time } = useClock();
  needs(parts, 2, 5, "ShareBar shows");
  known(parts.map(({ label }) => label), highlight, "ShareBar");
  const total = parts.reduce((sum, { value }) => sum + finite(value, "ShareBar value"), 0);
  if (total <= 0 || parts.some(({ value }) => value < 0)) throw new MotionStudioError("ShareBar values must be 0 or more, with at least one above 0.");
  // All shares are written alike, so that they add up.
  const digits = parts.some(({ value }) => value / total < 0.1) ? 1 : 0;
  const size = Math.max(22, Math.min(44, height * 0.16));
  const bar = height - size * 3.4;
  const gap = 6;
  const filled = motionAt(time, { from: 0, to: 1, at, duration: "grand", ease: "move" }, motion) * width;
  const placed = parts.reduce<{ from: number; full: number; fits: boolean; percent: string; text: string; textX: number; room: number }[]>((all, { label, value }) => {
    const last = all.at(-1);
    const share = value / total;
    const full = share * width;
    const from = (last?.from ?? 0) + (last?.full ?? 0);
    const percent = `${new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(share * 100)}%`;
    const fits = full > (percent.length * 1.1 + 1.3) * size;
    const text = fits ? label : `${percent} ${label}`;
    const room = text.length * size * 0.57;
    // A name starts at its part, and moves over when it would meet its neighbour.
    const textX = Math.max(x + from, last ? last.textX + last.room + size : x);
    return [...all, { from, full, fits, percent, text, textX, room }];
  }, []);
  // Names that run past the edge push the ones before them back.
  let limit = x + width;
  for (const part of placed.toReversed()) {
    part.textX = Math.min(part.textX, limit - part.room);
    limit = part.textX - size;
  }
  if (limit < x - size * 2) throw new MotionStudioError("ShareBar has no room for its labels. Make it wider or the labels shorter.");
  return (
    <g fontSize={size} fill={palette.ink}>
      {placed.map(({ from, full, fits, percent, text, textX, room }, i) => {
        const label = parts[i]?.label ?? "";
        const long = Math.max(0, Math.min(full, filled - from) - gap);
        const chosen = highlight === undefined || highlight === label;
        const color = !chosen ? palette.muted : highlight !== undefined || i === 0 ? palette.accent : (palette.series[i - 1] ?? palette.ink);
        const foot = x + from + Math.min((full - gap) / 2, size * 0.5);
        const shown = clamp((filled - from - full * 0.8) / Math.max(1, full * 0.2));
        return (
          <g key={label}>
            {long > 1 ? (
              <Piece>
                <rect x={x + from} y={y} width={long} height={bar} rx={Math.min(shape.radius, bar / 4, long / 2)} fill={color} stroke={shape.outline > 0 ? palette.ink : "none"} strokeWidth={shape.outline} />
              </Piece>
            ) : null}
            <g opacity={shown}>
              {fits ? <text x={x + from + size * 0.6} y={y + bar / 2 + size * 0.62} fontSize={size * 1.7} fontWeight={800} fill={onColor(color)}>{percent}</text> : null}
              <path d={`M ${foot} ${y + bar + 10} L ${Math.min(Math.max(foot, textX + size * 0.3), textX + room - size * 0.3)} ${y + bar + size * 1.05}`} stroke={palette.ink} strokeWidth={3} opacity={0.6} />
              <text x={textX} y={y + bar + size * 2} fontWeight={chosen ? 800 : 500}>{text}</text>
            </g>
          </g>
        );
      })}
    </g>
  );
};

const person = <path d="M 0 -50 a 17 17 0 1 0 0.01 0 Z M -24 -8 q 0 -6 8 -6 h 32 q 8 0 8 6 v 26 q 0 6 -6 6 h -3 l -3 24 q -0.5 5 -5 5 h -14 q -4.500 0 -5 -5 l -3 -24 h -3 q -6 0 -6 -6 Z" />;

export interface PictogramProps extends FrameProps {
  /** How many there are. 2 to 100. */
  total: number;
  /** How many stand out. */
  count: number;
  /** Icons per row. Default: 10, or all of them when there are fewer. */
  perRow?: number;
  /** Your own icon, drawn without a fill, within 50 pixels around 0. Default: a person. */
  icon?: ReactNode;
}

/**
 * "Three in ten people": a row of figures in which some light up, one after another. Use inside a `Stage`.
 * @capability charts
 * @preview charts
 * @example <Pictogram x={200} y={400} width={1500} height={300} total={10} count={3} />
 */
export const Pictogram = ({ total, count, perRow, icon = person, x, y, width, height, at = 0 }: PictogramProps) => {
  const { palette, motion } = useStyle();
  const { time } = useClock();
  const arrive = useStagger({ at, gap: Math.min(0.06, 1 / total) });
  const light = useStagger({ at: at + 1.1, gap: Math.min(0.15, 1.5 / Math.max(1, count)) });
  if (!Number.isInteger(total) || total < 2 || total > 100) throw new MotionStudioError(`Pictogram \`total\` must be a whole number from 2 to 100, got ${total}.`);
  if (!Number.isInteger(count) || count < 0 || count > total) throw new MotionStudioError(`Pictogram \`count\` must be a whole number from 0 to ${total}, got ${count}.`);
  const columns = perRow ?? Math.min(10, total);
  const rows = Math.ceil(total / columns);
  const [cw, ch] = [width / columns, height / rows];
  const scale = Math.min(cw / 74, ch / 122);
  return (
    <g>
      {Array.from({ length: total }, (_, i) => {
        const grown = motionAt(time, { from: 0, to: 1, at: arrive(i), duration: "fast" }, motion);
        const lit = i < count ? motionAt(time, { from: 0, to: 1, at: light(i), duration: "fast", ease: "linear" }, motion) : 0;
        const bump = 1 + 0.22 * Math.sin(Math.PI * clamp(lit));
        return grown <= 0 ? null : (
          <g key={i} transform={`translate(${x + (i % columns + 0.5) * cw} ${y + (Math.floor(i / columns) + 0.5) * ch}) scale(${scale * grown * bump})`}>
            <Piece>
              <g fill={lit > 0.4 ? palette.accent : palette.muted} opacity={lit > 0.4 ? 1 : 0.55}>{icon}</g>
            </Piece>
          </g>
        );
      })}
    </g>
  );
};
