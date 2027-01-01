import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { UserError } from "./paths.ts";
import type { Segment } from "./plan.ts";

const start = (command: "ffmpeg" | "ffprobe", args: string[]) => {
  const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let stderr = "";
  child.stderr.on("data", (chunk: Buffer) => (stderr = (stderr + chunk.toString()).slice(-4000)));
  const done = new Promise<void>((resolve, reject) => {
    child.on("error", (error: NodeJS.ErrnoException) =>
      reject(
        error.code === "ENOENT"
          ? new UserError(`${command} was not found. Install FFmpeg and add it to PATH.`)
          : error,
      ),
    );
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new UserError(`${command} failed: ${stderr.trim()}`)),
    );
  });
  // Callers read stdout before awaiting `done`; avoid an unhandled rejection in between.
  done.catch(() => undefined);
  return { child, done };
};

const capture = async (command: "ffmpeg" | "ffprobe", args: string[]): Promise<string> => {
  const { child, done } = start(command, args);
  let output = "";
  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
  await done;
  return output;
};

export interface MediaInfo {
  width: number;
  height: number;
  fps: number;
  frames: number;
  codec: string;
  pixelFormat: string;
  hasAudio: boolean;
}

export const probe = async (file: string): Promise<MediaInfo> => {
  const raw = await capture("ffprobe", [
    "-v", "error", "-count_packets", "-show_streams", "-of", "json", file,
  ]);
  const { streams } = JSON.parse(raw) as { streams: Record<string, string | number>[] };
  const video = streams.find((stream) => stream.codec_type === "video");
  if (!video) throw new UserError(`${file} has no video stream.`);
  const [numerator = 0, denominator = 1] = String(video.r_frame_rate).split("/").map(Number);
  return {
    width: Number(video.width),
    height: Number(video.height),
    fps: numerator / denominator,
    frames: Number(video.nb_read_packets),
    codec: String(video.codec_name),
    pixelFormat: String(video.pix_fmt),
    hasAudio: streams.some((stream) => stream.codec_type === "audio"),
  };
};

/** Runs FFmpeg for one output file, which is overwritten. */
export const ffmpeg = async (args: string[]): Promise<void> => { await capture("ffmpeg", ["-v", "error", "-y", ...args]); };

/** Decodes any audio file to mono samples between -1 and 1. */
export const decodeAudio = (file: string, rate: number): Promise<Float32Array> => decode(file, rate, ["-ac", "1"]);

/** The same for both sides, left and right in turn. One channel is given to both sides at its own level. */
export const readStereo = async (file: string, rate: number): Promise<Float32Array> => {
  const channels = Number(await capture("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "csv=p=0", file]));
  if (channels !== 1) return decode(file, rate, ["-ac", "2"]);
  // FFmpeg would make it 3 dB quieter on the way.
  const mono = await decodeAudio(file, rate);
  return new Float32Array(mono.length * 2).map((_, i) => mono[i >> 1] ?? 0);
};

const decode = async (file: string, rate: number, channels: string[]): Promise<Float32Array> => {
  const { child, done } = start("ffmpeg", [
    "-v", "error", "-i", file, "-vn", ...channels, "-ar", String(rate), "-f", "f32le", "-",
  ]);
  const chunks: Buffer[] = [];
  child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
  await done;
  // Copied, because a Float32Array needs memory aligned to four bytes.
  const bytes = Uint8Array.from(Buffer.concat(chunks));
  return new Float32Array(bytes.buffer, 0, Math.floor(bytes.length / 4));
};

/** Runs samples through FFmpeg filters and gives them back. */
export const filterAudio = async ({ data, rate }: { data: Float32Array; rate: number }, filters: string): Promise<{ data: Float32Array; rate: number }> => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "motionstudio-sound-"));
  try {
    const [from, to] = [path.join(folder, "in.f32"), path.join(folder, "out.wav")];
    writeFileSync(from, Buffer.from(data.buffer, data.byteOffset, data.byteLength));
    await capture("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", String(rate), "-ac", "1", "-i", from, "-af", filters, "-ar", String(rate), "-c:a", "pcm_f32le", to]);
    return { data: await decodeAudio(to, rate), rate };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

/** Faster or slower at the same pitch. */
export const changeSpeed = async (samples: { data: Float32Array; rate: number }, speed: number) =>
  speed === 1 ? samples : filterAudio(samples, `atempo=${speed}`);

/**
 * Makes a downloaded sound ready to be placed, and returns its length in seconds. An effect starts at once, so that it lands on the
 * frame it is given, and ends softly. A loop is not cut, or its seam would be heard.
 * Both come very loud or almost silent, and a scene can only turn a sound down, so they are brought to one level. Music keeps its own.
 */
export const finishSound = async (file: string, kind: "effect" | "loop" | "music", output: string): Promise<number> => {
  const trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.01";
  const { integrated, peak } = await measureLoudness(file);
  // A place goes on, so its loudness counts. Of a short effect it is the peak.
  const gain = Math.min(40, -3 - peak, kind === "loop" ? -23 - integrated : Infinity);
  if (kind !== "music" && !Number.isFinite(gain)) throw new UserError(`${path.basename(file)} is silent. Describe the sound differently, or ask for another \`take\`.`);
  const level = `volume=${gain.toFixed(1)}dB`;
  // Levelled first, so that a quiet sound is not taken for silence.
  const filters = { effect: ["-af", `${level},${trim},areverse,${trim},afade=t=in:d=0.08,areverse`], loop: ["-af", level], music: [] }[kind];
  await capture("ffmpeg", ["-v", "error", "-y", "-i", file, "-vn", ...filters, "-ar", "48000", "-c:a", "pcm_s16le", output]);
  return Number(await capture("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", output]));
};

export interface Loudness {
  /** Average loudness of the whole file, in LUFS. */
  integrated: number;
  /** Highest peak between samples, in dBTP. Above -1 may distort once a platform re-encodes it. */
  peak: number;
  /** Stretches with no sound at all, in seconds from the start of the file. */
  gaps?: readonly (readonly [from: number, to: number])[];
}

export const measureLoudness = async (file: string): Promise<Loudness> => {
  const { child, done } = start("ffmpeg", [
    "-hide_banner", "-nostats", "-i", file, "-vn", "-af", "silencedetect=n=-48dB:d=0.7,ebur128=peak=true:framelog=quiet", "-f", "null", "-",
  ]);
  let log = "";
  child.stderr.on("data", (chunk: Buffer) => (log += chunk.toString()));
  await done;
  const gaps = [...log.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)]
    .map(([, end, long]): [number, number] => [Number(end) - Number(long), Number(end)]);
  const read = (pattern: RegExp) => {
    const value = pattern.exec(log)?.[1];
    return value === undefined || value === "-inf" ? -Infinity : Number(value);
  };
  return { integrated: read(/I:\s+(-?[\d.]+|-inf) LUFS/), peak: read(/Peak:\s+(-?[\d.]+|-inf) dBFS/), gaps };
};

/** Joins pieces of one video without encoding the picture again, and adds its sound. */
export const joinPieces = async (files: readonly string[], sound: string, output: string, comment: string): Promise<void> => {
  const list = path.join(path.dirname(sound), "list.txt");
  writeFileSync(list, files.map((file) => `file '${path.basename(file)}'\n`).join(""));
  const silent = (await measureLoudness(sound)).integrated < -60;
  await capture("ffmpeg", [
    "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, ...(silent ? [] : ["-i", sound]),
    "-map", "0:v", ...(silent ? [] : ["-map", "1:a", "-c:a", "aac", "-b:a", "256k"]),
    "-c:v", "copy", "-metadata", `comment=${comment}`, "-movflags", "+faststart", output,
  ]);
};

/** Cuts a silent video before each of these frames, without encoding it again. Every one of them has to be a key frame. Returns the parts in order. */
export const cutVideo = async (file: string, frames: readonly number[], folder: string): Promise<string[]> => {
  if (frames.length === 0) return [file];
  await capture("ffmpeg", ["-v", "error", "-y", "-i", file, "-map", "0:v", "-c", "copy", "-f", "segment", "-segment_frames", frames.join(","), "-reset_timestamps", "1", path.join(folder, "part-%04d.mp4")]);
  const parts = Array.from({ length: frames.length + 1 }, (_, i) => path.join(folder, `part-${String(i).padStart(4, "0")}.mp4`));
  const ends = [...frames, (await probe(file)).frames];
  for (const [i, part] of parts.entries()) {
    const wanted = (ends[i] ?? 0) - (i === 0 ? 0 : ends[i - 1] ?? 0);
    const { frames: found } = await probe(part);
    if (found !== wanted) throw new Error(`Part ${i + 1} of ${file} has ${found} frames instead of ${wanted}.`);
  }
  return parts;
};

const SOUND_RATE = 48_000;
/** Bytes of sound, in two channels of 16 bits, up to a frame. */
const soundAt = (frame: number, fps: number) => Math.round((frame / fps) * SOUND_RATE) * 4;
/** The sound of each part of a film, by frames. Null if it has none. */
export const cutSound = async (file: string, parts: readonly { from: number; to: number }[], fps: number): Promise<Buffer[] | null> => {
  if (!(await probe(file)).hasAudio) return null;
  const { child, done } = start("ffmpeg", ["-v", "error", "-i", file, "-vn", "-f", "s16le", "-ar", String(SOUND_RATE), "-ac", "2", "-"]);
  const chunks: Buffer[] = [];
  child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
  await done;
  const all = Buffer.concat(chunks);
  return parts.map(({ from, to }) => {
    const part = Buffer.alloc(soundAt(to, fps) - soundAt(from, fps));
    all.copy(part, 0, soundAt(from, fps), soundAt(to, fps));
    return part;
  });
};
/** Joins silent films with the sound that belongs to each, and levels the result. */
export const joinClips = async (clips: readonly { file: string; frames: number; sound: string | null }[], fps: number, output: string, comment: string): Promise<void> => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "motionstudio-join-"));
  try {
    const sounds: Buffer[] = [];
    let frame = 0;
    for (const { frames, sound } of clips) {
      const long = soundAt(frame + frames, fps) - soundAt(frame, fps);
      const part = Buffer.alloc(long);
      if (sound) readFileSync(sound).copy(part, 0, 0, long);
      sounds.push(part);
      frame += frames;
    }
    const [raw, wav, list] = ["sound.pcm", "sound.wav", "list.txt"].map((name) => path.join(folder, name)) as [string, string, string];
    writeFileSync(raw, Buffer.concat(sounds));
    await ffmpeg(["-f", "s16le", "-ar", String(SOUND_RATE), "-ac", "2", "-i", raw, wav]);
    const silent = clips.every(({ sound }) => sound === null);
    writeFileSync(list, clips.map(({ file }) => `file '${file.replaceAll("\\", "/").replaceAll("'", "'\\''")}'\n`).join(""));
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", list, ...(silent ? [] : ["-i", wav]), "-map", "0:v", ...(silent ? [] : ["-map", "1:a", "-c:a", "aac", "-b:a", "256k"]),
      "-c:v", "copy", "-metadata", `comment=${comment}`, "-movflags", "+faststart", output]);
    if (!silent) await levelSound(output);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

const TARGET_LOUDNESS = -16;
const HIGHEST_PEAK = -1;

/**
 * Brings a finished video to a normal listening level and holds its peaks below distortion.
 * The picture is copied untouched. Does nothing for files without sound.
 * Returns by how many dB the loudest moment had to be held down, together with everything that sounds at that moment.
 */
export const levelSound = async (file: string): Promise<number> => {
  const { integrated, peak: before } = await measureLoudness(file);
  if (integrated < -60) return 0;
  // Limited, so a video with only a few quiet effects is not blown up to full volume.
  const gain = Math.min(12, TARGET_LOUDNESS - integrated);
  const output = `${file}.levelled.mp4`;
  try {
    // Compressing the sound raises its peaks again, by an amount only the result shows.
    let limit = -2;
    for (let attempt = 0; attempt < 4; attempt++) {
      await capture("ffmpeg", [
        "-v", "error", "-y", "-i", file, "-map", "0", "-map_metadata", "0", "-c:v", "copy",
        "-af", `volume=${gain.toFixed(2)}dB,alimiter=limit=${(10 ** (limit / 20)).toFixed(4)}:attack=3:release=80:level=false:latency=true`,
        "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-movflags", "+faststart", output,
      ]);
      const { peak } = await measureLoudness(output);
      if (peak <= HIGHEST_PEAK) break;
      limit -= peak - HIGHEST_PEAK + 0.3;
    }
    renameSync(output, file);
    return Math.max(0, before + gain - HIGHEST_PEAK);
  } finally {
    rmSync(output, { force: true });
  }
};

/** Decodes every frame as a small grayscale image. Fails if any part of the file is damaged. */
export async function* grayFrames(file: string, info: MediaInfo): AsyncGenerator<Uint8Array> {
  const width = info.width >= info.height ? 192 : 108;
  const height = Math.max(2, Math.round((width * info.height) / info.width));
  const size = width * height;
  const { child, done } = start("ffmpeg", [
    "-v", "error", "-xerror", "-i", file, "-an",
    "-vf", `scale=${width}:${height}:flags=area,format=gray`,
    "-fps_mode", "passthrough", "-f", "rawvideo", "-",
  ]);
  try {
    let pending: Buffer = Buffer.alloc(0);
    for await (const chunk of child.stdout as AsyncIterable<Buffer>) {
      pending = pending.length > 0 ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length >= size) {
        yield Uint8Array.from(pending.subarray(0, size));
        pending = pending.subarray(size);
      }
    }
    await done;
  } finally {
    child.kill();
  }
}

// By file on Windows: FFmpeg builds there often have no Fontconfig setup, so finding a font by name fails.
const LABEL_FONT = process.platform === "win32"
  ? `fontfile='${path.join(process.env.SystemRoot ?? "C:\\Windows", "Fonts", "arial.ttf").replaceAll("\\", "/").replaceAll(":", "\\:")}'`
  : "font=Arial";

const COLUMNS = 5;
const ROWS_PER_PAGE = 6;

/** Several stills side by side, each with its time. */
export const stillSheet = async (stills: readonly { file: string; at: number }[], tall: boolean, output: string): Promise<string> => {
  const columns = Math.min(stills.length, tall ? 6 : 3);
  const each = stills.map(({ at }, i) =>
    `[${i}:v]scale=${tall ? 320 : 640}:-2,setsar=1,drawtext=${LABEL_FONT}:text='${at.toFixed(2)}s':x=8:y=8:fontsize=22:` +
    `fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=5[s${i}]`);
  const joined = `${stills.map((_, i) => `[s${i}]`).join("")}concat=n=${stills.length}:v=1,tile=${columns}x${Math.ceil(stills.length / columns)}:padding=6:color=0x222222[sheet]`;
  await capture("ffmpeg", [
    "-v", "error", "-y", ...stills.flatMap(({ file }) => ["-i", file]), "-filter_complex", [...each, joined].join(";"),
    "-map", "[sheet]", "-frames:v", "1", "-update", "1", output,
  ]);
  return output;
};

/** Numbered PNG frames as a film the browser can play exactly, with their transparency. */
export const encodeFootage = async (frames: string, fps: number, transparent: boolean, output: string): Promise<void> => {
  const partial = output.replace(/\.webm$/, ".part.webm");
  await capture("ffmpeg", [
    "-v", "error", "-y", "-framerate", String(fps), "-start_number", "0", "-i", frames,
    "-vf", `scale=out_color_matrix=bt709:out_range=tv,format=${transparent ? "yuva420p" : "yuv420p"}`,
    "-c:v", "libvpx-vp9", "-crf", "14", "-b:v", "0", "-g", "15", "-row-mt", "1", "-cpu-used", "2", "-auto-alt-ref", "0",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", partial,
  ]);
  renameSync(partial, output);
};

/** One row of timestamped frames per scene, from its first moments to its last. */
export const contactSheets = async (
  file: string,
  info: MediaInfo,
  segments: readonly Segment[],
  directory: string,
  startSeconds: number,
): Promise<string[]> => {
  mkdirSync(directory, { recursive: true });
  const tile = info.width >= info.height ? 384 : 240;
  const pages: string[] = [];
  for (let page = 0; page * ROWS_PER_PAGE < segments.length; page++) {
    const rows = segments.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE);
    const output = path.join(directory, `sheet-${page + 1}.png`);
    // Each row selects its own frames, because scenes overlap during transitions.
    const split = `[0:v]split=${rows.length}${rows.map((_, i) => `[in${i}]`).join("")}`;
    const branches = rows.map(({ from, to }, i) => {
      const picks = Array.from({ length: COLUMNS }, (_, column) =>
        Math.round(from + (to - 1 - from) * (0.04 + (0.92 * column) / (COLUMNS - 1))),
      );
      const select = [...new Set(picks)].map((frame) => `eq(n\\,${frame})`).join("+");
      return (
        `[in${i}]select='${select}',scale=${tile}:-2,` +
        `drawtext=${LABEL_FONT}:text='%{pts\\:flt\\:${startSeconds}}':x=8:y=8:fontsize=20:` +
        `fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=5,` +
        `tile=${COLUMNS}x1:padding=6:color=0x222222[row${i}]`
      );
    });
    const stack =
      rows.length === 1
        ? "[row0]null[sheet]"
        : `${rows.map((_, i) => `[row${i}]`).join("")}vstack=inputs=${rows.length}[sheet]`;
    await capture("ffmpeg", [
      "-v", "error", "-y", "-i", file, "-filter_complex", [split, ...branches, stack].join(";"),
      "-map", "[sheet]", "-frames:v", "1", "-update", "1", output,
    ]);
    pages.push(output);
  }
  return pages;
};

/** Six large frames on a page, or four wide ones: big enough to see a hand. */
export const poseSheets = async (file: string, info: MediaInfo, frames: readonly number[], directory: string, startSeconds: number, name: "poses" | "moves" = "poses"): Promise<string[]> => {
  for (const old of readdirSync(directory)) if (new RegExp(`^${name}-\\d+\\.png$`).test(old)) rmSync(path.join(directory, old));
  if (frames.length === 0) return [];
  const wide = info.width >= info.height;
  const [columns, rows, width] = wide ? [2, 2, 960] : [3, 2, 600];
  await capture("ffmpeg", [
    "-v", "error", "-y", "-i", file, "-vf",
    `select='${frames.map((frame) => `eq(n\\,${frame})`).join("+")}',scale=${width}:-2,` +
    `drawtext=${LABEL_FONT}:text='%{pts\\:flt\\:${startSeconds}}':x=8:y=8:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=5,` +
    `tile=${columns}x${rows}:padding=6:color=0x222222`,
    "-fps_mode", "passthrough", path.join(directory, `${name}-%d.png`),
  ]);
  return Array.from({ length: Math.ceil(frames.length / (columns * rows)) }, (_, i) => path.join(directory, `${name}-${i + 1}.png`));
};

/** How opaque each pixel of a picture is, 0 to 255. */
export const readAlpha = async (file: string): Promise<{ alpha: Uint8Array; width: number }> => {
  const { child, done } = start("ffmpeg", ["-v", "error", "-i", file, "-frames:v", "1", "-vf", "format=rgba,alphaextract,format=gray", "-f", "rawvideo", "-"]);
  const chunks: Buffer[] = [];
  child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
  await done;
  return { alpha: Buffer.concat(chunks), width: (await pictureSize(file)).width };
};

export const pictureSize = async (file: string): Promise<{ width: number; height: number }> => {
  const [width = 0, height = 0] = (await capture("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file])).trim().split(",").map(Number);
  return { width, height };
};

/** Gives a picture another transparency and cuts it down to one part, in place. */
export const trimPicture = async (file: string, alpha: Uint8Array, { x, y, width, height }: { x: number; y: number; width: number; height: number }): Promise<void> => {
  const [mask, trimmed] = [`${file}.mask`, `${file}.trim.png`];
  const size = await pictureSize(file);
  try {
    writeFileSync(mask, alpha);
    await ffmpeg([
      "-i", file, "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${size.width}x${size.height}`, "-i", mask, "-frames:v", "1",
      "-filter_complex", `[0]format=rgba[p];[p][1]alphamerge,crop=${width}:${height}:${x}:${y}`, trimmed,
    ]);
    renameSync(trimmed, file);
  } finally {
    for (const left of [mask, trimmed]) rmSync(left, { force: true });
  }
};

/** The pixels of a picture, with its longer side at `side`. */
export const readPixels = async (file: string, side: number): Promise<{ data: Uint8Array; width: number; height: number }> => {
  const size = await pictureSize(file);
  const scale = side / Math.max(size.width, size.height);
  const [width, height] = [Math.max(1, Math.round(size.width * scale)), Math.max(1, Math.round(size.height * scale))];
  const { child, done } = start("ffmpeg", ["-v", "error", "-i", file, "-frames:v", "1", "-vf", `format=rgba,scale=${width}:${height}:flags=bicubic`, "-f", "rawvideo", "-pix_fmt", "rgba", "-"]);
  const chunks: Buffer[] = [];
  child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
  await done;
  return { data: Buffer.concat(chunks), width, height };
};

/** Writes red, green and blue values as a PNG that says how large it is: without that, Inkscape takes a pixel for an inch. */
export const writePicture = async (rgb: Uint8Array, width: number, height: number, output: string): Promise<void> => {
  const raw = `${output}.raw`;
  try {
    writeFileSync(raw, rgb);
    await ffmpeg(["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${width}x${height}`, "-i", raw, "-frames:v", "1", "-dpi", "96", output]);
  } finally {
    rmSync(raw, { force: true });
  }
};
