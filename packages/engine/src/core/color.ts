const read = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** 0 for black to 255 for white. */
export const brightness = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = read(hex);
  return r * 0.3 + g * 0.59 + b * 0.11;
};

/** Mix two "#rrggbb" colours. */
export const tint = (from: string, to: string, amount: number): string => {
  const [a, b] = [read(from), read(to)];
  return `#${a.map((value, i) => Math.round(value + ((b[i] ?? value) - value) * amount).toString(16).padStart(2, "0")).join("")}`;
};
