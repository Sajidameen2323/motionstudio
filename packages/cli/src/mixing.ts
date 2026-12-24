import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { mixedMusic, mixedVoice, spaces, speechSpans, underSpeechAt, type SpaceName } from "../../engine/src/audio/mix.ts";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { ffmpeg, readStereo } from "./media.ts";
import { UserError } from "./paths.ts";

const RATE = 48_000;
/** The clearest range of the voice, about 1200 to 5000 Hz. */
const VOICE_RANGE = "equalizer=f=2500:t=o:w=2";

const inFolder = async <T>(use: (folder: string) => Promise<T>): Promise<T> => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "motionstudio-mix-"));
  try {
    return await use(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

/** Stereo samples, left and right in turn, as a WAV file of 32-bit numbers, so nothing clips before the final level is set. */
const writeStereo = (file: string, data: Float32Array) => {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.byteLength, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(3, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 8, 28);
  head.writeUInt16LE(8, 32);
  head.writeUInt16LE(32, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.byteLength, 40);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.concat([head, Buffer.from(data.buffer, data.byteOffset, data.byteLength)]));
};

/**
 * Music as long as the video, with `decibels` less in the range of the voice, but only while somebody speaks.
 * It glides between the track as it is and an equalised copy, so no change can click.
 */
export const makeRoom = async (
  { music, seconds, speech, decibels, output }: { music: string; seconds: number; speech: readonly (readonly [number, number])[]; decibels: number; output: string },
): Promise<void> => inFolder(async (folder) => {
  const cut = path.join(folder, "cut.wav");
  await ffmpeg(["-i", music, "-vn", "-af", `${VOICE_RANGE}:g=${-decibels}`, "-ar", String(RATE), "-c:a", "pcm_f32le", cut]);
  const [whole, open] = await Promise.all([readStereo(music, RATE), readStereo(cut, RATE)]);
  // An equaliser never changes the length, but a decoder may round it differently.
  const frames = Math.min(whole.length, open.length) / 2;
  if (frames < 1) throw new UserError(`${path.basename(music)} has no sound in it.`);
  const mixed = new Float32Array(Math.ceil(seconds * RATE) * 2);
  let share = 0;
  for (let frame = 0; frame < mixed.length / 2; frame++) {
    // Ears cannot follow a change faster than a millisecond.
    if (frame % 48 === 0) share = underSpeechAt(frame / RATE, speech);
    const from = (frame % frames) * 2;
    for (const side of [0, 1]) mixed[frame * 2 + side] = (whole[from + side] ?? 0) * (1 - share) + (open[from + side] ?? 0) * share;
  }
  writeStereo(output, mixed);
});

/** The answer of a room to one clap: noise that dies away. The same every time, and different in each ear, which makes it wide. */
export const echoOf = ({ seconds, delay }: { seconds: number; delay: number }): Float32Array => {
  const data = new Float32Array(Math.ceil((seconds + delay) * RATE) * 2);
  let state = 20_261_224;
  for (let i = Math.round(delay * RATE) * 2; i < data.length; i++) {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    // 60 dB quieter after `seconds`.
    data[i] = (state / 2 ** 31 - 1) * Math.exp((-6.9 * (Math.floor(i / 2) / RATE - delay)) / seconds);
  }
  return data;
};

const power = (data: Float32Array, end: number) => {
  let sum = 0;
  for (let i = 0; i < end; i++) sum += (data[i] ?? 0) ** 2;
  return sum / Math.max(1, end);
};

/** A spoken line as it sounds in a place. The words stay where they are, and the echo rings on after them. */
export const placeVoice = async (voice: string, space: SpaceName, output: string): Promise<void> => inFolder(async (folder) => {
  const place = spaces[space];
  const [clap, echo] = [path.join(folder, "clap.wav"), path.join(folder, "echo.wav")];
  writeStereo(clap, echoOf(place));
  await ffmpeg([
    "-i", voice, "-i", clap, "-filter_complex",
    `[0:a]aresample=${RATE},aformat=channel_layouts=stereo,apad=pad_dur=${place.seconds + place.delay}[voice];` +
      `[voice][1:a]afir,highpass=f=200,lowpass=f=${place.bright}[echo]`,
    "-map", "[echo]", "-ar", String(RATE), "-c:a", "pcm_f32le", echo,
  ]);
  const [dry, wet] = await Promise.all([readStereo(voice, RATE), readStereo(echo, RATE)]);
  // How loud FFmpeg makes an echo differs between its versions, so it is measured and set here.
  const level = Math.sqrt(power(dry, dry.length) / Math.max(1e-12, power(wet, Math.min(wet.length, dry.length)))) * 10 ** (-place.below / 20);
  writeStereo(output, Float32Array.from(wet, (value, i) => (dry[i] ?? 0) + value * level));
});

/**
 * Makes the sounds that a video asks for with `makeRoom` and `space`, in the finished bundle and never in the project.
 * `find` gives the file behind an address. Returns the music it made, or null, and whether there is anything to use.
 */
export const mixFor = async (plan: VideoPlan, publicFolder: string, find: (src: string) => string | undefined): Promise<{ used: boolean; music: string | null }> => {
  const target = (name: string) => path.join(publicFolder, name);
  const { music } = plan;
  let used = false;
  let made: string | null = null;
  if (music && music.makeRoom > 0) {
    const file = find(music.src);
    if (!file) throw new UserError("`makeRoom` needs music in a file: a built-in track, or your own in public/.");
    made = target(mixedMusic(plan.id));
    used = true;
    if (!existsSync(made)) {
      // One second more than needed, so that it never starts again at the last frame.
      const seconds = plan.durationInFrames / plan.fps + 1;
      await makeRoom({ music: file, seconds, speech: speechSpans(plan), decibels: music.makeRoom, output: made });
    }
  }
  for (const line of plan.scenes.flatMap(({ narration }) => narration)) {
    if (line.file === null || line.space === null) continue;
    used = true;
    const output = target(mixedVoice(line.file, line.space));
    if (!existsSync(output)) await placeVoice(target(line.file), line.space, output);
  }
  return { used, music: made };
};
