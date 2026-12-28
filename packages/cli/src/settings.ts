import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import type { Finding } from "./analyse.ts";
import { UserError } from "./paths.ts";

/** Where a video will be watched. This decides its shape. */
export const DESTINATIONS = {
  youtube: { format: "landscape", label: "YouTube" },
  "youtube-shorts": { format: "reel", label: "YouTube Shorts" },
  "instagram-reels": { format: "reel", label: "Instagram Reels" },
  tiktok: { format: "reel", label: "TikTok" },
  "feed-post": { format: "square", label: "Post in a feed: Instagram, Facebook, LinkedIn" },
  presentation: { format: "landscape", label: "Presentation or website" },
} as const;
export type Destination = keyof typeof DESTINATIONS;

/** `scale` multiplies the size of the format, which is 1080 pixels on its short side. */
export const QUALITIES = {
  "720p": { scale: 2 / 3, crf: 20, label: "smaller and quicker, for a first version or a chat" },
  "1080p": { scale: 1, crf: 17, label: "full quality, right for phones and most uploads" },
  "4k": { scale: 2, crf: 18, label: "for large screens. Slowest, largest file" },
} as const;
export type Quality = keyof typeof QUALITIES;
export const DEFAULT_QUALITY: Quality = "1080p";

const SIZES = { landscape: [1920, 1080], reel: [1080, 1920], square: [1080, 1080] } as const;

const choose = <T extends string>(options: Record<T, unknown>, name: string, what: string): T => {
  if (Object.hasOwn(options, name)) return name as T;
  throw new UserError(`Unknown ${what} "${name}". Available: ${Object.keys(options).join(", ")}.`);
};
export const destinationOf = (name: string): Destination => choose(DESTINATIONS, name, "destination");
export const qualityOf = (name: string): Quality => choose(QUALITIES, name, "quality");

/** What `ms options` prints: everything the user can choose before a video is made. */
export const describeOptions = (): string => [
  "Where it will be watched (--for)",
  ...Object.entries(DESTINATIONS).map(([name, { format, label }]) => `  ${name.padEnd(16)} ${label}: ${format}, ${SIZES[format].join("x")} at 1080p`),
  "Quality (--quality)",
  ...Object.entries(QUALITIES).map(([name, { label }]) => `  ${name.padEnd(16)} ${label}${name === DEFAULT_QUALITY ? " (default)" : ""}`),
].join("\n");

/** Programs outside the engine, with the command that records a yes. */
export const TOOLS = {
  blender: { label: "Blender", command: "blender <project> --allow" },
  comfyui: { label: "ComfyUI", command: "art <project> --allow comfyui" },
  rembg: { label: "rembg", command: "art <project> --allow rembg" },
  inkscape: { label: "Inkscape", command: "art <project> --allow inkscape" },
} as const;
export type Tool = keyof typeof TOOLS;

/** What the user chose for one video, in its `project.json`. */
export interface Settings {
  destination?: Destination;
  quality?: Quality;
  /** The user's answer about programs outside the engine. Missing: not asked yet. */
  tools?: Partial<Record<Tool, boolean>>;
}

const fileOf = (directory: string) => path.join(directory, "project.json");
const readRecord = (directory: string): Record<string, unknown> =>
  existsSync(fileOf(directory)) ? JSON.parse(readFileSync(fileOf(directory), "utf8")) as Record<string, unknown> : {};

export const readSettings = (directory: string): Settings => {
  const { destination, quality, tools } = readRecord(directory) as { destination?: string; quality?: string; tools?: Settings["tools"] };
  return {
    ...(destination === undefined ? {} : { destination: destinationOf(destination) }),
    ...(quality === undefined ? {} : { quality: qualityOf(quality) }),
    ...(tools === undefined ? {} : { tools }),
  };
};

export const allowTool = (directory: string, tool: Tool, allowed: boolean): void => {
  const record = readRecord(directory);
  writeFileSync(fileOf(directory), `${JSON.stringify({ ...record, tools: { ...(record.tools as Settings["tools"]), [tool]: allowed } }, null, 2)}\n`);
};

/** Stops unless the user agreed to this program for this video. One that already has files from Blender was agreed on before this was asked. */
export const requireTool = (directory: string, tool: Tool): void => {
  const { label, command } = TOOLS[tool];
  const answer = readSettings(directory).tools?.[tool] ?? (tool === "blender" && existsSync(path.join(directory, "blender/made.json")) ? true : undefined);
  if (answer === true) return;
  const allow = command.replace("<project>", path.basename(directory));
  throw new UserError(answer === false
    ? `The user does not want ${label} for this video. Use the engine's own parts. If they change their mind: ${allow}`
    : `${label} needs the user's permission for this video. Ask them first. Then run: ${allow}, or --deny.`);
};

/** The destination was chosen for a shape. `format` in video.ts can still be changed by hand. */
export const deliveryFindings = (plan: Pick<VideoPlan, "width" | "height">, { destination }: Settings): Finding[] => {
  if (destination === undefined) return [];
  const { format, label } = DESTINATIONS[destination];
  const [width, height] = SIZES[format];
  return plan.width * height === plan.height * width ? [] : [{
    level: "warning",
    message: `The video is ${plan.width}x${plan.height}, but it was meant for ${label}. Set \`format: "${format}"\` in video.ts, or change \`destination\` in project.json.`,
  }];
};
