import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { UserError } from "./paths.ts";

/** Half-open frame range: `to` is not included. */
export interface Range {
  from: number;
  to: number;
}

export interface RangeRequest {
  scene?: string | undefined;
  /** Seconds from the start of the video. */
  from?: number | undefined;
  to?: number | undefined;
}

export const resolveRange = (plan: VideoPlan, request: RangeRequest): Range => {
  if (request.scene !== undefined) {
    if (request.from !== undefined || request.to !== undefined) {
      throw new UserError("Use either --scene or --from/--to, not both.");
    }
    const scene = plan.scenes.find(({ id }) => id === request.scene);
    if (!scene) {
      throw new UserError(
        `No scene "${request.scene}". Available: ${plan.scenes.map(({ id }) => id).join(", ")}.`,
      );
    }
    return { from: scene.from, to: scene.from + scene.durationInFrames };
  }
  const from = Math.round((request.from ?? 0) * plan.fps);
  const to =
    request.to === undefined ? plan.durationInFrames : Math.round(request.to * plan.fps);
  if (!(from >= 0 && to > from && to <= plan.durationInFrames)) {
    throw new UserError(
      `Range must lie inside 0 to ${(plan.durationInFrames / plan.fps).toFixed(2)} seconds.`,
    );
  }
  return { from, to };
};

/** Cuts a range into equal pieces of about `size` frames, so that no piece is tiny. */
export const splitRange = ({ from, to }: Range, size: number): Range[] => {
  const count = Math.max(1, Math.round((to - from) / Math.max(1, size)));
  const cut = (i: number) => from + Math.round(((to - from) * i) / count);
  return Array.from({ length: count }, (_, i) => ({ from: cut(i), to: cut(i + 1) }));
};

export interface Segment extends Range {
  id: string;
}

/** Scenes as they appear in a rendered slice, with frames counted from the start of the slice. */
export const segmentsIn = (plan: VideoPlan, range: Range): Segment[] =>
  plan.scenes
    .map(({ id, from, durationInFrames }) => ({
      id,
      from: Math.max(from, range.from) - range.from,
      to: Math.min(from + durationInFrames, range.to) - range.from,
    }))
    .filter(({ from, to }) => to > from);
