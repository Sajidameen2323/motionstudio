import type { Segment } from "./plan.ts";

export interface Finding {
  level: "error" | "warning";
  /** Frame in the analysed file, when the finding has a position. */
  frame?: number;
  message: string;
}

/** Brightness spread, on a 0-255 scale, at or below which a frame counts as empty. */
const BLANK_SPREAD = 6;
/** Largest single-pixel change that is still only compression noise. */
const STILL_CHANGE = 3;
const FROZEN_SECONDS = 1;
/** A picture is faint if nearly all of it has almost the same brightness, and nothing in it has edges. Dark shots with detail are fine. */
const FAINT_SPREAD = 45;
const FAINT_DETAIL = 1.1;
/** Shorter than this it is a transition. */
const FAINT_SECONDS = 0.4;
/** Average change that counts as a jump, for detecting one-frame flashes. */
const JUMP = 10;

const compare = (a: Uint8Array, b: Uint8Array) => {
  let sum = 0;
  let max = 0;
  for (let i = 0; i < a.length; i++) {
    const change = Math.abs((a[i] as number) - (b[i] as number));
    sum += change;
    if (change > max) max = change;
  }
  return { mean: sum / a.length, max };
};

const spread = (frame: Uint8Array) => {
  let low = 255;
  let high = 0;
  for (const value of frame) {
    if (value < low) low = value;
    if (value > high) high = value;
  }
  return high - low;
};

const isFaint = (frame: Uint8Array, width: number) => {
  const counts = new Uint32Array(256);
  let edges = 0;
  frame.forEach((value, i) => {
    counts[value] = (counts[value] ?? 0) + 1;
    if (i % width > 0) edges += Math.abs(value - (frame[i - 1] ?? 0));
    if (i >= width) edges += Math.abs(value - (frame[i - width] ?? 0));
  });
  if (edges / frame.length > FAINT_DETAIL) return false;
  const level = (share: number) => {
    let sum = 0;
    return counts.findIndex((count) => (sum += count) >= share * frame.length);
  };
  return level(0.95) - level(0.05) < FAINT_SPREAD;
};

/**
 * Looks for faults a viewer would notice: empty frames, stretches where nothing moves,
 * stretches with almost nothing to see, and single frames that do not belong. Takes small grayscale frames in playback order.
 */
export const analyseFrames = async (
  frames: AsyncIterable<Uint8Array> | Iterable<Uint8Array>,
  fps: number,
  segments: readonly Segment[],
  /** Width of the small frames. Without it nobody looks for faint pictures. */
  width?: number,
): Promise<{ count: number; findings: Finding[] }> => {
  const findings: Finding[] = [];
  const blank = new Set<number>();
  const at = (frame: number) => {
    const scene = segments.findLast(({ from, to }) => frame >= from && frame < to)?.id;
    return `${(frame / fps).toFixed(2)}s${scene ? ` (${scene})` : ""}`;
  };

  let count = 0;
  let previous: Uint8Array | undefined;
  let beforePrevious: Uint8Array | undefined;
  let previousJump = 0;
  let stillSince = 0;
  let faintSince: number | null = null;
  const endFaint = (end: number) => {
    // Not called at the very end: a film may fade out.
    if (faintSince !== null && end - faintSince >= FAINT_SECONDS * fps) {
      findings.push({ level: "warning", frame: faintSince, message: `Almost nothing can be seen for ${((end - faintSince) / fps).toFixed(1)}s from ${at(faintSince)}. Fill it, or cut earlier.` });
    }
    faintSince = null;
  };
  const endStill = (end: number) => {
    if (end - stillSince >= FROZEN_SECONDS * fps) {
      findings.push({
        level: "warning",
        frame: stillSince,
        message: `Nothing moves for ${((end - stillSince) / fps).toFixed(1)}s from ${at(stillSince)}.`,
      });
    }
  };

  for await (const frame of frames) {
    if (spread(frame) <= BLANK_SPREAD) blank.add(count);
    if (width !== undefined) {
      if (!isFaint(frame, width)) endFaint(count);
      else faintSince ??= count;
    }
    if (previous) {
      const change = compare(previous, frame);
      if (change.max > STILL_CHANGE) {
        endStill(count);
        stillSince = count;
      }
      if (
        beforePrevious &&
        previousJump > JUMP &&
        change.mean > JUMP &&
        compare(beforePrevious, frame).mean < Math.min(previousJump, change.mean) / 4
      ) {
        findings.push({
          level: "warning",
          frame: count - 1,
          message: `One-frame flash at ${at(count - 1)}.`,
        });
      }
      previousJump = change.mean;
    }
    beforePrevious = previous;
    previous = frame;
    count++;
  }
  if (count > 0) endStill(count);

  for (const { id, from, to } of segments) {
    let empty = 0;
    for (let frame = from; frame < to; frame++) if (blank.has(frame)) empty++;
    if (empty === 0) continue;
    const all = empty === to - from;
    findings.push({
      level: all ? "error" : "warning",
      frame: from,
      message: all
        ? `Scene "${id}" is completely empty.`
        : `Scene "${id}" has ${empty} empty frame${empty === 1 ? "" : "s"}.`,
    });
  }
  return { count, findings };
};
