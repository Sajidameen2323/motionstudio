import { mix, within, type P } from "./ink";

/** Drawings of the same thing from the front, from 40 degrees and from the side, blended for any turn between them. */
export const viewOf = (yaw: number) => {
  const degrees = Math.abs(yaw) * (180 / Math.PI);
  const [u, v] = [within(degrees / 40), within((degrees - 40) / 45)];
  const number = (front: number, turned: number, side: number) => (degrees < 40 ? mix(front, turned, u) : mix(turned, side, v));
  const points = (front: readonly P[], turned: readonly P[], side: readonly P[]): P[] =>
    front.map((p, i) => [number(p[0], (turned[i] ?? p)[0], (side[i] ?? p)[0]), number(p[1], (turned[i] ?? p)[1], (side[i] ?? p)[1])]);
  return { number, points, turned: u, aside: v };
};
export type View = ReturnType<typeof viewOf>;

/** Middle of the mouth, in the units of the head, turned to the right. */
export const mouthOf = (view: View): P => [view.number(0, 33, 78), 74];
