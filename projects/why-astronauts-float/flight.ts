/** Newton's cannon with real gravity: no air, and the strength falls with the square of the distance. */
export const EARTH = 2.2;
/** Distance of the muzzle from the Earth's centre. The mountain is far too tall, as in Newton's drawing. */
export const MUZZLE = EARTH * 1.34;
type Point = readonly [x: number, y: number];

/** Places of the ball at equal times, from the muzzle to where it lands, or once round. `speed` 1 is a circular orbit. */
const fly = (speed: number): Point[] => {
  const pull = 1, step = 0.004;
  let [x, y, u, v] = [0, MUZZLE, speed * Math.sqrt(pull / MUZZLE), 0];
  const path: Point[] = [[x, y]];
  const round = (2 * Math.PI * MUZZLE) / Math.sqrt(pull / MUZZLE);
  for (let t = 0; t < round && Math.hypot(x, y) >= EARTH; t += step) {
    const g = -pull / Math.hypot(x, y) ** 3;
    u += g * x * step; v += g * y * step; x += u * step; y += v * step;
    path.push([x, y]);
  }
  return path;
};

export const SHOTS = [0.42, 0.74, 1].map(fly);

/** Seconds that one round takes, for the ball and for the station. */
export const ROUND = 7;

/** Where the ball of a shot is after a share of its flight, 0 to 1. */
export const ballAt = (shot: number, share: number): Point => {
  const path = SHOTS[shot] ?? [];
  return path[Math.round(Math.min(1, Math.max(0, share)) * (path.length - 1))] ?? [0, MUZZLE];
};
