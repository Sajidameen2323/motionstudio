import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/** Degrees the body turns at `facing` 1, and the head on top of that at `turn` 1. */
export const BODY_TURN = 90;
export const HEAD_TURN = 31;

export const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** A turn in degrees as it is seen: `away` from behind, and then `yaw` is the turn of the same outline from the front, in radians. */
export const seenFrom = (degrees: number): { yaw: number; away: boolean } => {
  const turn = ((((degrees + 180) % 360) + 360) % 360) - 180;
  const away = Math.abs(turn) > 90;
  return { away, yaw: radians(away ? (turn < 0 ? -1 : 1) * (180 - Math.abs(turn)) : turn) };
};

const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Where a point on the front of a round shape goes when the shape turns, and how narrow it becomes.
 * `squeeze` is 1 seen straight on and 0 at the edge. Below 0 it is on the far side.
 */
export const around = (x: number, radius: number, yaw: number): { x: number; squeeze: number } => {
  const angle = Math.asin(within(x / radius, -1, 1));
  return { x: radius * Math.sin(within(angle + yaw, -Math.PI / 2, Math.PI / 2)), squeeze: Math.cos(angle + yaw) / Math.max(0.25, Math.cos(angle)) };
};

/** Gives the new x, or x and y together. */
type Move = (x: number, y: number) => number | readonly [number, number];
const placed = (move: Move, x: number, y: number) => {
  const to = move(x, y);
  return typeof to === "number" ? [to, y] as const : to;
};

/** Moves every point of a path sideways. Only for absolute M, L, Q and C commands. */
export const bend = (d: string, move: Move): string =>
  d.replace(/(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)[\s,]+(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)/g, (_, x: string, y: string) =>
    placed(move, Number(x), Number(y)).map((value) => Math.round(value * 10) / 10).join(" "));

/** The same for a whole drawing made of paths and circles. */
export const bendAll = (node: ReactNode, move: Move): ReactNode => {
  if (Array.isArray(node)) return node.map((child: ReactNode) => bendAll(child, move));
  if (!isValidElement(node)) return node;
  const { props } = node as ReactElement<{ d?: string; cx?: number; cy?: number; children?: ReactNode }>;
  const changes: Record<string, unknown> = {};
  if (typeof props.d === "string") changes.d = bend(props.d, move);
  if (typeof props.cx === "number") [changes.cx, changes.cy] = placed(move, props.cx, props.cy ?? 0);
  return props.children === undefined
    ? cloneElement(node, changes)
    : cloneElement(node, changes, bendAll(props.children, move));
};

/**
 * Hair on the front half of the head. Near the crown it hardly moves, at eye level it moves most. What
 * went round the far corner of the face is tucked up at the temple, unless it `hangs` free.
 */
export const hairMove = (yaw: number, hangs = false): Move => (x, y) => {
  const radius = 160 * Math.sqrt(Math.max(0.04, 1 - (Math.min(0, y) / 235) ** 2));
  const over = Math.max(0, Math.abs(x) - radius) * Math.sign(x);
  // What sticks out at the back disappears behind the side of the head.
  const to = around(x, radius, yaw);
  const gone = Math.min(1, Math.max(0, (0.1 - to.squeeze) / 0.25));
  return [
    to.x + (over * yaw < 0 ? over * Math.cos(yaw) : over * (1 - gone * (y > -90 ? 0.8 : 0))) - Math.sign(yaw) * (hangs || y < -90 ? 0 : 14 * gone),
    hangs || y < -72 ? y : y + (-72 + (y + 72) * 0.1 - y) * gone,
  ];
};

/** Hair behind the head: less of it shows past the face, more behind it. */
export const backMove = (yaw: number): Move => {
  const turned = Math.abs(Math.sin(yaw));
  const way = Math.sign(yaw);
  return (x, y) => (x * way > 0 ? x * (1 - 0.42 * turned * (y > -150 ? 1 : 0.3)) : x * (1 + 0.04 * turned)) - way * 12 * turned;
};
