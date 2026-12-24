import { musicVolumeAt, hushSpans, speechSpans } from "../../engine/src/audio/mix.ts";
import type { HeardSound } from "../../engine/src/audio/heard.tsx";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import type { Finding } from "./analyse.ts";
import type { Range } from "./plan.ts";

/** Background this close below the voice, in dB, gets a warning. The skill asks for 20, so that there is room to vary. */
export const BACKGROUND_ROOM = 14;
/** The same for music. The skill asks for 9 to 15. */
export const MUSIC_ROOM = 6;
/** Music this far below the voice in most lines, in what a phone can play, is not heard any more. */
export const MUSIC_LOST = 14;
/** Deeper than this, in Hz, a phone or laptop plays next to nothing. */
const PHONE = 170;
/** A `Sound` that keeps going under this many seconds of speech is not an event any more, but background. */
const LASTING = 2;
/** Quieter than its own loudest moment by this much, a sound has died away. */
const DIED_AWAY = 15;
const RATE = 16_000;

const decibels = (power: number) => 10 * Math.log10(power + 1e-12);

/** Average power of any stretch of a recording, at once. */
export class Recording {
  readonly seconds: number;
  readonly name: string | undefined;
  readonly #sums: Float64Array;
  /** The same, without the depths that small speakers leave out. */
  readonly #heard: Float64Array;
  readonly #rate: number;
  constructor(samples: Float32Array, rate = RATE, name?: string) {
    this.name = name;
    this.#rate = rate;
    this.seconds = samples.length / rate;
    this.#sums = new Float64Array(samples.length + 1);
    this.#heard = new Float64Array(samples.length + 1);
    const step = 1 - Math.exp((-2 * Math.PI * PHONE) / rate);
    let [deep, deeper] = [0, 0];
    for (let i = 0; i < samples.length; i++) {
      const value = samples[i] ?? 0;
      this.#sums[i + 1] = (this.#sums[i] ?? 0) + value ** 2;
      deep += step * (value - deep);
      deeper += step * (value - deep - deeper);
      this.#heard[i + 1] = (this.#heard[i] ?? 0) + (value - deep - deeper) ** 2;
    }
  }
  /** The same for a recording that repeats, also across its seam. */
  around(from: number, seconds: number, onPhone = false): number {
    if (this.seconds === 0) return 0;
    let [sum, at, left] = [0, from % this.seconds, seconds];
    while (left > 1e-6) {
      const part = Math.min(left, this.seconds - at);
      if (part <= 1e-6) { at = 0; continue; }
      sum += this.power(at, part, false, onPhone) * part;
      left -= part;
      at = 0;
    }
    return sum / seconds;
  }
  power(from: number, seconds: number, loop = false, onPhone = false): number {
    const sums = onPhone ? this.#heard : this.#sums;
    if (this.seconds === 0) return 0;
    const start = loop ? from % this.seconds : from;
    const at = (second: number) => Math.max(0, Math.min(sums.length - 1, Math.round(second * this.#rate)));
    const [a, b] = [at(start), at(start + seconds)];
    return ((sums[b] ?? 0) - (sums[a] ?? 0)) / Math.max(1, Math.round(seconds * this.#rate));
  }
}

/** How far one sound stays below the voice in the line where it comes closest. */
export interface Closest {
  kind: "music" | "background";
  name: string;
  /** dB below the voice. Negative is louder than the voice. */
  below: number;
  /** Start of that line, in seconds of the video. */
  at: number;
  text: string;
  /** Music only: dB below the voice in the middle one of all lines, counting only what a phone can play. */
  usual?: number;
}

export type Load = (src: string) => Promise<Recording | null>;

export const nameOf = (src: string) => decodeURIComponent(src.split(/[?#]/)[0]?.split("/").at(-1) ?? src);

/**
 * Compares the voice with everything that sounds at the same time, line by line. `heard` are the reports of a render.
 * Without them only the music is compared, because nobody knows yet what the scenes play.
 */
export const measureBalance = async (plan: VideoPlan, heard: readonly HeardSound[], load: Load, range?: Range): Promise<Closest[]> => {
  const { fps, music } = plan;
  const lines = plan.scenes.flatMap((scene) => scene.narration.flatMap((line) => {
    const from = scene.from + Math.round(line.at * fps);
    const to = from + Math.round(line.seconds * fps);
    const inside = !range || (from >= range.from && to <= range.to);
    return line.file === null || to <= from || !inside ? [] : [{ from, to, file: line.file, text: line.text }];
  }));
  const recordings = new Map<string, Promise<Recording | null>>();
  const open = (src: string) => {
    const known = recordings.get(src) ?? load(src);
    recordings.set(src, known);
    return known;
  };

  // Every sound that a scene plays, from one start to its end.
  const played = new Map<string, { src: string; ambience: boolean; powers: Map<number, number> }>();
  for (const sound of heard) {
    const recording = await open(sound.src);
    if (!recording) continue;
    const key = `${sound.src} ${sound.start}`;
    const known = played.get(key) ?? { src: sound.src, ambience: sound.ambience, powers: new Map<number, number>() };
    played.set(key, known);
    // The same frame can be reported twice if it was drawn again.
    known.powers.set(sound.frame, recording.power(sound.second, sound.rate / fps, sound.ambience) * sound.volume ** 2);
  }
  const speaking = (frame: number) => lines.some(({ from, to }) => frame >= from && frame < to);
  const background = [...played.values()].filter(({ ambience, powers }) => {
    if (ambience) return true;
    const loudest = decibels([...powers.values()].reduce((a, b) => Math.max(a, b), 0));
    return [...powers].filter(([frame, power]) => speaking(frame) && decibels(power) > loudest - DIED_AWAY).length >= LASTING * fps;
  });

  const closest = new Map<string, Closest>();
  const compare = (kind: Closest["kind"], name: string, below: number, line: (typeof lines)[number]) => {
    const known = closest.get(`${kind} ${name}`);
    if (!known || below < known.below) closest.set(`${kind} ${name}`, { kind, name, below, at: line.from / fps, text: line.text });
  };
  const track = music && music.volume > 0 ? await open(music.src) : null;
  const [speech, hush] = [speechSpans(plan), hushSpans(plan)];
  const usual: number[] = [];
  for (const line of lines) {
    const recording = await open(line.file);
    if (!recording) continue;
    const frames = line.to - line.from;
    const voice = decibels(recording.power(0, frames / fps));
    if (voice < -60) continue;
    if (track && music) {
      let [sum, onPhone] = [0, 0];
      for (let frame = line.from; frame < line.to; frame++) {
        const volume = musicVolumeAt(frame / fps, plan.durationInFrames / fps, music, speech, hush) ** 2;
        sum += track.power(frame / fps, 1 / fps, true) * volume;
        onPhone += track.power(frame / fps, 1 / fps, true, true) * volume;
      }
      usual.push(decibels(recording.power(0, frames / fps, false, true)) - decibels(onPhone / frames));
      compare("music", track.name ?? nameOf(music.src), voice - decibels(sum / frames), line);
    }
    // One file can start several times: together they are one background.
    const together = new Map<string, number>();
    for (const { src, powers } of background) {
      let sum = 0;
      for (let frame = line.from; frame < line.to; frame++) sum += powers.get(frame) ?? 0;
      if (sum > 0) together.set(src, (together.get(src) ?? 0) + sum);
    }
    for (const [src, sum] of together) compare("background", (await open(src))?.name ?? nameOf(src), voice - decibels(sum / frames), line);
  }
  const tenth = (value: number) => Math.round(value * 10) / 10;
  const middle = usual.toSorted((a, b) => a - b)[Math.floor(usual.length / 2)];
  return [...closest.values()].map((entry) => ({
    ...entry, below: tenth(entry.below), ...(entry.kind === "music" && middle !== undefined ? { usual: tenth(middle) } : {}),
  }));
};

/** Between the lines music rises this much, in dB. More would sound like a hand on the volume, less like nothing. */
const LIFT = 5;
/** How far, in dB, the music may be raised or lowered for one line against the others. It keeps its own quiet parts, but a quiet voice always gets room. */
const RIDE = { up: 4, down: 9 };
/** With its depths counted, music stays at least this far below the voice. Otherwise a deep track would be turned up until it booms. */
const DEEP_ROOM = 8;

/**
 * Finds the level of the music for `under`: line by line, that many dB below the voice, in what a phone can play.
 * Returns null if the level is set by hand, or if there is nothing to measure.
 */
export const settleMusic = async (plan: VideoPlan, load: Load): Promise<{ volume: number; ducks: number[] } | null> => {
  const { music, fps } = plan;
  if (!music?.measured) return null;
  const track = await load(music.src);
  if (!track) return null;
  const wanted: (number | null)[] = [];
  for (const scene of plan.scenes) {
    for (const line of scene.narration) {
      if (line.file === null) continue;
      const voice = await load(line.file);
      const start = scene.from / fps + line.at;
      const gap = (onPhone: boolean) => decibels(voice?.power(0, line.seconds, false, onPhone) ?? 0) - decibels(track.around(start, line.seconds, onPhone));
      const gain = Math.min(gap(true) - music.under, gap(false) - Math.min(DEEP_ROOM, music.under));
      // A pause in the music, or a line that is hardly there, says nothing about the level.
      wanted.push(voice && voice.power(0, line.seconds) > 1e-6 && track.around(start, line.seconds, true) > 1e-7 ? gain : null);
    }
  }
  const known = wanted.filter((gain) => gain !== null).toSorted((a, b) => a - b);
  const middle = known[Math.floor(known.length / 2)];
  if (middle === undefined) return null;
  // Every sound plays at half volume in the engine, so there is room for twice as much.
  const top = Math.min(20 * Math.log10(2), middle + LIFT);
  const ducks = wanted.map((gain) => Math.min(1, 10 ** ((Math.max(middle - RIDE.down, Math.min(middle + RIDE.up, gain ?? middle)) - top) / 20)));
  return { volume: 10 ** (top / 20), ducks };
};

export const balanceFindings = (balance: readonly Closest[]): Finding[] => [
  ...balance.filter(({ usual = 0 }) => usual > MUSIC_LOST).map(({ name, usual = 0 }): Finding => ({
    level: "warning",
    message: `Music ${name} can hardly be heard on a phone: usually ${usual.toFixed(0)} dB below the voice. Aim for 8 to 12: leave out volume and duckTo, so that it is measured, raise them, ` +
      "or give it more notes in the middle range.",
  })),
  ...balance.filter(({ kind, below }) => below < (kind === "music" ? MUSIC_ROOM : BACKGROUND_ROOM)).map(({ kind, name, below, at, text }): Finding => {
    const where = `${at.toFixed(1)}s ("${text.length > 40 ? `${text.slice(0, 40).trimEnd()}...` : text}")`;
    const level = below < 0 ? `${(-below).toFixed(0)} dB louder than the voice` : `only ${below.toFixed(0)} dB below the voice`;
    const aim = kind === "music" ? 9 : 20;
    const factor = 10 ** ((below - aim) / 20);
    return {
      level: "warning",
      message: `${kind === "music" ? "Music" : "Background"} ${name} is ${level} at ${where}. Aim for ${kind === "music" ? "8 to 12" : "20 or more"}: ` +
        `multiply its volume by ${factor.toFixed(2)}${kind === "music" ? ", lower duckTo, or raise `under`" : ", and play it with Ambience"}.`,
    };
  }),
];
