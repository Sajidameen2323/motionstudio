/** The trough that the truck follows, from east to west. */
const PATH: readonly (readonly [number, number])[] = [[215, 57], [170, 48], [125, 37], [88, 22], [55, 9], [22, -4], [-12, -6], [-46, -8], [-100, -26]];

export const lengths = PATH.slice(1).map(([x, y], i) => Math.hypot(x - (PATH[i]?.[0] ?? 0), y - (PATH[i]?.[1] ?? 0)));
/** A place on the way of the truck, smoothed so that it steers and does not jump. */
export const onPath = (along: number) => {
  const place = (d: number): [number, number] => {
    let left = d;
    for (const [i, length] of lengths.entries()) {
      const a = PATH[i];
      const b = PATH[i + 1];
      if (a && b && (left <= length || i === lengths.length - 1)) return [a[0] + ((b[0] - a[0]) * left) / length, a[1] + ((b[1] - a[1]) * left) / length];
      left -= length;
    }
    return [0, 0];
  };
  const near = [-24, -18, -12, -6, 0, 6, 12, 18, 24].map((d) => place(along + d));
  return [0, 1].map((k) => near.reduce((sum, p) => sum + (p[k] ?? 0), 0) / near.length) as [number, number];
};

/** The same way as thirty-three points without corners: the ruts in the ground follow the truck. */
export const WAY = Array.from({ length: 33 }, (_, i) => onPath((i / 32) * lengths.reduce((sum, length) => sum + length, 0)));
