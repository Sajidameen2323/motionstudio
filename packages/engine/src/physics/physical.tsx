import type { ReactNode } from "react";
import { useClock } from "../core/hooks";
import type { Bake } from "./bake";

export interface PhysicalProps {
  /** Result of `bakePhysics`. */
  bake: Bake;
  /** Name of the body it follows. */
  id: string;
  /** Seconds into the scene at which the simulation starts. Default 0. */
  at?: number;
  /** Drawn with the body's centre at 0, 0. */
  children?: ReactNode;
}

/**
 * Moves a drawing with a simulated body. Use inside a `Stage`.
 * @capability physics
 * @preview physics
 * @example <Physical bake={fall} id="ball"><circle r={60} fill={palette.accent} /></Physical>
 */
export const Physical = ({ bake, id, at = 0, children }: PhysicalProps) => {
  const { x, y, angle } = bake.stateAt(id, useClock().time - at);
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>{children}</g>;
};
