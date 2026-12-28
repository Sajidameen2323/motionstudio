/** Red, green, blue and opacity of each pixel, one after another, 0 to 255. */
export interface Pixels { data: Uint8Array; width: number; height: number }

type Lab = [number, number, number];

/** Numbers whose distance is about what an eye sees (Oklab). */
const labOf = (red: number, green: number, blue: number): Lab => {
  const [r, g, b] = [red, green, blue].map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)) as Lab;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const far = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/**
 * Which pixels belong to the background: the transparent ones and, if the whole border has one colour, everything of that colour that
 * touches the border. White inside the picture stays.
 */
export const backgroundOf = ({ data, width, height }: Pixels): Uint8Array => {
  const total = width * height;
  const outside = new Uint8Array(total);
  let clear = 0;
  for (let i = 0; i < total; i++) if ((data[i * 4 + 3] ?? 0) < 128) clear += outside[i] = 1;
  if (clear > total * 0.005) return outside;

  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) border.push(y * width, y * width + width - 1);
  const channel = (offset: number) => border.map((i) => data[i * 4 + offset] ?? 0).sort((a, b) => a - b)[Math.floor(border.length / 2)] ?? 0;
  const colour = [channel(0), channel(1), channel(2)];
  const like = (i: number) => colour.every((value, offset) => Math.abs((data[i * 4 + offset] ?? 0) - value) <= 24);
  if (border.filter(like).length < border.length * 0.97) return outside;
  const queue = border.filter((i) => like(i) && !outside[i] && (outside[i] = 1));
  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const x = i % width;
    for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (n < 0 || n >= total || outside[n] || !like(n)) continue;
      outside[n] = 1;
      queue.push(n);
    }
  }
  return outside;
};

/** Whether a pixel that is not on the border has the colour of its neighbours. */
const isFlat = ({ data, width }: Pixels, i: number): boolean => {
  for (const n of [i - 1, i + 1, i - width, i + width]) for (let k = 0; k < 3; k++) if (Math.abs((data[i * 4 + k] ?? 0) - (data[n * 4 + k] ?? 0)) > 10) return false;
  return true;
};

/**
 * The few colours that show a picture best. Starts from the colours that differ most, so a small red shoe in a green room keeps its red,
 * and leaves out the mixed pixels along edges, which are no colours of the picture.
 */
export const paletteOf = (pixels: Pixels, outside: Uint8Array, count: number): [number, number, number][] => {
  const { data, width, height } = pixels;
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  let used = 0;
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const i = y * width + x;
    if (outside[i] || !isFlat(pixels, i)) continue;
    const [r, g, b] = [data[i * 4] ?? 0, data[i * 4 + 1] ?? 0, data[i * 4 + 2] ?? 0];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bins.set(key, { n: bin.n + 1, r: bin.r + r, g: bin.g + g, b: bin.b + b });
    used++;
  }
  const colours = [...bins.values()].filter(({ n }) => n >= Math.max(4, used * 0.0002)).map(({ n, r, g, b }) => ({ n, rgb: [r / n, g / n, b / n] as [number, number, number], lab: labOf(r / n, g / n, b / n) }));
  const first = colours.toSorted((a, b) => b.n - a.n)[0];
  if (!first) return [];
  const centres = [first.lab];
  while (centres.length < count) {
    // Far from all chosen ones counts most, how often it occurs a little.
    const next = colours.map((one) => ({ one, gap: Math.min(...centres.map((centre) => far(centre, one.lab))) })).filter(({ gap }) => gap > 0.0004)
      .toSorted((a, b) => b.gap * b.one.n ** 0.35 - a.gap * a.one.n ** 0.35)[0];
    if (!next) break;
    centres.push(next.one.lab);
  }
  let groups: (typeof colours)[] = [];
  for (let round = 0; round < 8; round++) {
    groups = centres.map(() => []);
    for (const one of colours) groups[nearest(centres, one.lab)]?.push(one);
    groups.forEach((group, i) => {
      const n = group.reduce((sum, one) => sum + one.n, 0);
      if (n > 0) centres[i] = [0, 1, 2].map((k) => group.reduce((sum, one) => sum + (one.lab[k] ?? 0) * one.n, 0) / n) as Lab;
    });
  }
  return groups.filter((group) => group.length > 0).map((group) => {
    const n = group.reduce((sum, one) => sum + one.n, 0);
    return [0, 1, 2].map((k) => Math.round(group.reduce((sum, one) => sum + (one.rgb[k] ?? 0) * one.n, 0) / n)) as [number, number, number];
  });
};
const nearest = (centres: readonly Lab[], lab: Lab): number => {
  let best = 0;
  for (let i = 1; i < centres.length; i++) if (far(centres[i] ?? lab, lab) < far(centres[best] ?? lab, lab)) best = i;
  return best;
};

/**
 * The number of the palette colour of each pixel, 255 outside. A mixed pixel along an edge may only take a colour that is near it, or it
 * would become a hair-thin line of a third one. `edge` is how far from an even area a mixed pixel can lie.
 */
export const assign = (pixels: Pixels, outside: Uint8Array, palette: readonly [number, number, number][], edge = 3): Uint8Array => {
  const { data, width, height } = pixels;
  const labs = palette.map((rgb) => labOf(...rgb));
  const known = new Map<number, { lab: Lab; index: number; exact: boolean }>();
  const colourOf = (i: number) => {
    const key = ((data[i * 4] ?? 0) << 16) | ((data[i * 4 + 1] ?? 0) << 8) | (data[i * 4 + 2] ?? 0);
    let own = known.get(key);
    if (!own) {
      const lab = labOf(key >> 16, (key >> 8) & 255, key & 255);
      const index = nearest(labs, lab);
      known.set(key, (own = { lab, index, exact: far(labs[index] ?? lab, lab) < 0.0004 }));
    }
    return own;
  };
  const numbers = new Uint8Array(outside.length);
  const mixed: number[] = [];
  const settled = new Uint8Array(outside.length).fill(1);
  for (let i = 0; i < numbers.length; i++) {
    if (outside[i]) {
      numbers[i] = 255;
      continue;
    }
    const own = colourOf(i);
    numbers[i] = own.index;
    const [x, y] = [i % width, Math.floor(i / width)];
    if (own.exact || x === 0 || y === 0 || x === width - 1 || y === height - 1 || isFlat(pixels, i)) continue;
    mixed.push(i);
    settled[i] = 0;
  }
  for (const i of mixed) {
    const { lab } = colourOf(i);
    const [x, y] = [i % width, Math.floor(i / width)];
    const seen = new Set<number>();
    let best = Infinity;
    for (let row = Math.max(0, y - edge); row <= Math.min(height - 1, y + edge); row++) for (let column = Math.max(0, x - edge); column <= Math.min(width - 1, x + edge); column++) {
      const n = row * width + column;
      const number = numbers[n] ?? 0;
      // What is transparent has no colour that could be mixed in.
      if (!settled[n] || seen.has(number) || (number === 255 && (data[n * 4 + 3] ?? 0) < 128)) continue;
      seen.add(number);
      const gap = far(number === 255 ? colourOf(n).lab : labs[number] ?? lab, lab);
      if (gap >= best) continue;
      best = gap;
      numbers[i] = number;
    }
  }
  return numbers;
};
