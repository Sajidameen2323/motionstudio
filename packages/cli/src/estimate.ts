import os from "node:os";
import type { Range } from "./plan.ts";

/** How fast one stretch of the video was, with the frames and moments at which it was measured. */
export interface Pace { startup: number; perFrame: number }

/** `progress` holds how many frames were ready after how many seconds. The first ones include opening the tabs. */
export const paceOf = (progress: readonly { frames: number; seconds: number }[], tabs: number): Pace => {
  const last = progress.at(-1);
  if (!last || last.frames === 0) return { startup: 0, perFrame: 0 };
  const first = progress.find(({ frames }) => frames >= tabs) ?? last;
  const perFrame = last.frames > first.frames ? (last.seconds - first.seconds) / (last.frames - first.frames) : last.seconds / last.frames;
  return { startup: Math.max(0, first.seconds - first.frames * perFrame), perFrame };
};

/** Short stretches spread over a range, because scenes differ a lot in cost. */
export const samplesOf = ({ from, to }: Range, count: number, length: number): Range[] => {
  const total = to - from;
  if (total <= count * length) return [{ from, to }];
  return Array.from({ length: count }, (_, i) => {
    const start = from + Math.round((total * (i + 0.5)) / count - length / 2);
    return { from: start, to: start + length };
  });
};

/** Numbers of browser tabs worth trying: the usual one, twice as many, and nearly all threads, as far as memory allows. */
export const tabsToTry = (usual: number, gbPerTab: number, freeGb = os.freemem() / 1024 ** 3, threads = os.cpus().length): number[] => {
  const most = Math.max(usual, Math.min(threads - 1, Math.floor(freeGb / gbPerTab)));
  return [...new Set([usual, Math.min(usual * 2, most), most])];
};

/** A range, because a sample is never the whole film. */
export const spokenTime = (seconds: number): string => {
  const [low, high] = [seconds * 0.8, seconds * 1.3];
  if (high < 90) return `about ${Math.max(5, Math.round(low / 5) * 5)} to ${Math.max(10, Math.ceil(high / 5) * 5)} seconds`;
  if (high < 5400) {
    const [a, b] = [Math.max(1, Math.floor(low / 60)), Math.ceil(high / 60)];
    return `about ${a} to ${b} minutes`;
  }
  return `about ${(low / 3600).toFixed(1)} to ${(high / 3600).toFixed(1)} hours`;
};

/** What the user was told about the time of a render, kept next to the video. */
export interface ToldTimes {
  /** When it was measured, in milliseconds. */
  at: number;
  from: number;
  to: number;
  ways: { scale: number; concurrency: number; seconds: number }[];
}

/** Below this nobody needs to be asked: the question would take as long as the render. */
export const ASK_ABOVE = 60;
/** A computer that is busy, or cooler, is another computer tomorrow. */
const FRESH = 24 * 3600 * 1000;

/** The seconds that were promised for this render, or null if the user has not been told a time for it yet. */
export const toldSeconds = (told: ToldTimes | null, { range, scale, concurrency }: { range: Range; scale: number; concurrency: number | undefined }, now = Date.now()): number | null => {
  if (!told || now - told.at > FRESH || told.from !== range.from || told.to !== range.to) return null;
  const same = told.ways.filter((way) => way.scale === scale);
  return ((concurrency === undefined ? undefined : same.find((way) => way.concurrency === concurrency)) ?? same[0])?.seconds ?? null;
};

/** How long the rest takes if it goes on as it did. */
export const timeLeft = (done: number, seconds: number): string =>
  done <= 0 || done >= 1 ? "" : `, ${spokenTime((seconds / done) * (1 - done))} left`;
