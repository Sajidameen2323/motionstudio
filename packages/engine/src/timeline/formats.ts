import { MotionStudioError, pick } from "../core/errors";

export interface Format {
  width: number;
  height: number;
  /** Margin to keep clear of text and key action, in pixels. */
  safe: { top: number; right: number; bottom: number; left: number };
}

/**
 * Frame sizes by destination. The reel margins keep content clear of the app's own buttons
 * and caption area.
 * @capability timeline
 * @example defineVideo({ format: "reel", ... })
 */
export const formats = {
  /** 1920x1080. YouTube, presentations. */
  landscape: { width: 1920, height: 1080, safe: { top: 80, right: 120, bottom: 80, left: 120 } },
  /** 1080x1920. Reels, Shorts, TikTok. */
  reel: { width: 1080, height: 1920, safe: { top: 220, right: 120, bottom: 400, left: 80 } },
  /** 1080x1080. Feed posts. */
  square: { width: 1080, height: 1080, safe: { top: 80, right: 80, bottom: 80, left: 80 } },
} satisfies Record<string, Format>;

export type FormatName = keyof typeof formats;

export const resolveFormat = (format: FormatName | Format): Format => {
  if (typeof format === "string") return pick<Format>(formats, format, "format");
  const { width, height } = format;
  const valid = (n: number) => Number.isInteger(n) && n > 0 && n % 2 === 0;
  if (valid(width) && valid(height)) return format;
  throw new MotionStudioError(`Width and height must be even whole numbers, got ${width}x${height}.`);
};
