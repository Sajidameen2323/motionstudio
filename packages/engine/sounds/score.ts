// What a film's own music is made with: when words are spoken, players for the recorded instruments, and a mix set against the voice.
// See projects/two-bombs/score.ts for a score that uses it.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { hit, RATE, type HitName, type InstrumentName } from "./instruments.ts";
import { hall, noise, play, wav } from "./studio.ts";

interface Clip { file: string; seconds: number; words: { text: string; start: number; end: number }[] }
interface Spoken { id: string; from: number; to: number; clip: Clip }
export interface ScoreScene { id: string; seconds: number; narration: readonly { at?: number; pause?: number }[] }
/** Where a part begins, and how many dB its music lies above the voice (below 0: under it), while someone speaks and while nobody does. */
export type Part = [name: string, from: number, under: number, free: number];
export interface Film { folder: string; seconds: number; spoken: Spoken[]; starts: Record<string, number>; on: (line: string, word: string) => number }

/** When every scene starts and every word is spoken, in seconds of the film. For films whose scenes are joined by cuts. */
export const readFilm = (folder: string, scenes: readonly ScoreScene[], fps = 30): Film => {
  const clips = (JSON.parse(readFileSync(path.join(folder, "voice.json"), "utf8")) as { lines: Record<string, Clip> }).lines;
  const spoken: Spoken[] = [];
  const starts: Record<string, number> = {};
  let start = 0;
  for (const scene of scenes) {
    starts[scene.id] = start;
    let end = 0;
    scene.narration.forEach((line, i) => {
      const id = `${scene.id}-${i + 1}`;
      const clip = clips[id];
      if (!clip) throw new Error(`No voice for ${id}. Run the command "voice" first.`);
      const from = line.at ?? end + (line.pause ?? 0);
      end = from + clip.seconds;
      spoken.push({ id, from: start + from, to: start + end, clip });
    });
    start += Math.round(scene.seconds * fps) / fps;
  }
  const on = (id: string, word: string): number => {
    const line = spoken.find((entry) => entry.id === id);
    const found = line?.clip.words.find(({ text }) => text.replace(/[^\w'-]/g, "").toLowerCase() === word.toLowerCase());
    if (!line || !found) throw new Error(`"${word}" is not in ${id}`);
    return line.from + found.start;
  };
  return { folder, seconds: start, spoken, starts, on };
};

/** First-order filters, run twice. */
const lowpass = (x: Float32Array, hz: number) => { const a = 1 - Math.exp((-2 * Math.PI * hz) / RATE); let [p, q] = [0, 0]; return x.map((v) => { p += a * (v - p); q += a * (p - q); return q; }); };
const highpass = (x: Float32Array, hz: number) => { const a = 1 - Math.exp((-2 * Math.PI * hz) / RATE); let [p, q] = [0, 0]; return x.map((v) => { p += a * (v - p); const one = v - p; q += a * (one - q); return one - q; }); };
/** What a phone can play. Levels are compared here: deep notes look loud on a meter and are not heard. */
const audible = (x: Float32Array) => lowpass(highpass(x, 170), 7000);
const power = (channels: Float32Array[], from: number, to: number) => {
  let sum = 0;
  const [a, b] = [Math.max(0, Math.round(from * RATE)), Math.min(channels[0]?.length ?? 0, Math.round(to * RATE))];
  for (const x of channels) for (let i = a; i < b; i++) sum += (x[i] ?? 0) ** 2;
  return sum / Math.max(1, (b - a) * channels.length);
};
const decibels = (p: number) => 10 * Math.log10(p + 1e-12);
const decode = (file: string) => { const raw = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 2 ** 28 }); return new Float32Array(Uint8Array.from(raw).buffer); };

/** Players that write into one pair of channels per part. A note keeps the level of the part it begins in, so it rings on into the next one. */
export const createBand = ({ folder, seconds, spoken }: Film, parts: readonly Part[]) => {
  const length = Math.round((seconds + 1) * RATE);
  /** One pair of channels for each part. */
  const buses = parts.map(() => [new Float32Array(length), new Float32Array(length)] as const);
  const human = noise(817);
  const put = (samples: Float32Array, at: number, level: number, pan = 0, attack = 0) => {
    const sides = buses[Math.max(0, parts.findLastIndex(([, from]) => at >= from))] ?? [];
    const start = Math.round((at + (human() + 1) * 0.004) * RATE);
    const loud = level * (1 + human() * 0.08);
    const gains = [Math.cos(((pan + 1) * Math.PI) / 4) * loud, Math.sin(((pan + 1) * Math.PI) / 4) * loud];
    sides.forEach((side, s) => {
      for (let i = Math.max(0, -start); i < samples.length && start + i < length; i++) {
        side[start + i] = (side[start + i] ?? 0) + (samples[i] ?? 0) * (attack > 0 ? Math.min(1, i / (attack * RATE)) : 1) * (gains[s] ?? 0);
      }
    });
  };
  const note = (name: InstrumentName, midi: number, at: number, seconds: number, level: number, { pan = 0, attack = 0, release = 0.8 } = {}) =>
    put(play(name, midi, seconds, release), at, level, pan, attack);
  const drum = (name: HitName, at: number, level: number, pan = 0) => put(hit(name), at, level, pan);
  /** The same drum, tuned: small ones give the big ones a rhythm that a phone can play. */
  const tom = (at: number, level: number, up: number, pan = 0) => {
    const samples = hit("bigDrum");
    const step = 2 ** (up / 12);
    put(Float32Array.from({ length: Math.min(Math.floor(samples.length / step), RATE) }, (_, i) => (samples[Math.floor(i * step)] ?? 0) * Math.max(0, 1 - i / RATE)), at, level, pan);
  };
  const strings = (notes: readonly number[], at: number, seconds: number, level: number, attack = 0.4, release = 0.8) =>
    notes.forEach((midi, i) => note(midi < 57 ? "lowStrings" : "highStrings", midi, at, seconds, i === 0 ? level * 1.4 : level, { pan: -0.6 + (1.2 * i) / Math.max(1, notes.length - 1), attack, release }));
  /** Runs through a chord in equal steps that fit exactly between two moments. */
  const pulse = (from: number, to: number, step: number, chord: (at: number) => readonly number[], level: (k: number) => number, voices: readonly InstrumentName[] = ["spiccato"]) => {
    const count = Math.max(1, Math.round((to - from) / step));
    for (let i = 0; i < count; i++) {
      const at = from + ((to - from) * i) / count;
      const notes = chord(at);
      const loud = level(i / count) * (i % 4 === 0 ? 1.35 : i % 2 ? 0.8 : 1);
      voices.forEach((name, v) => note(name, (notes[(i + v) % notes.length] ?? 64) + (name === "cellos" ? -12 : 0), at, step * 1.2, loud, { pan: v % 2 ? -0.45 : 0.4, release: 0.12 }));
    }
  };
  /** Bows that shake on the spot and grow: tension without a tune. */
  const shiver = (notes: readonly number[], from: number, to: number, level: number) => {
    for (let at = from; at < to; at += 0.058) {
      const k = (at - from) / (to - from);
      notes.forEach((midi, i) => note("spiccato", midi, at + i * 0.012, 0.07, level * (0.08 + 0.92 * k ** 2), { pan: i % 2 ? 0.55 : -0.55, release: 0.05 }));
    }
  };
  const roll = (name: HitName, from: number, to: number, level: number) => {
    for (let at = from; at < to; at += 0.062) drum(name, at, level * (0.05 + 0.95 * ((at - from) / (to - from)) ** 2.2), human() * 0.3);
  };
  /** Something recorded, backwards: it grows out of nothing and stops exactly at `to`. */
  const backwards = (samples: Float32Array, to: number, seconds: number, level: number, pan = 0) => {
    const part = samples.slice(0, Math.round(seconds * RATE)).toReversed();
    put(part.map((v, i) => v * Math.min(1, i / (part.length * 0.4)) * Math.min(1, (part.length - i) / 400)), to - part.length / RATE, level, pan);
  };
  const slam = (at: number, level: number, root = 28) => {
    drum("bigDrum", at, level);
    tom(at, level * 0.8, 9, 0.2);
    note("piano", root, at, 2.5, level * 0.7, { release: 1.2 });
    note("piano", root + 12, at, 2.5, level * 0.7, { release: 1.2 });
    note("tuba", root + 12, at, 0.9, level * 0.6, { release: 1 });
  };

  /** Sets every part against the voice, adds the hall and writes `public/<file>`. `tail` is how long the end takes to fade. */
  const finish = (file = "score.wav", tail = 1.6) => {
    const voice = new Float32Array(length);
    for (const { from, clip } of spoken) decode(path.join(folder, "public", clip.file)).forEach((v, i) => { const k = Math.round(from * RATE) + i; if (k < length) voice[k] = v; });
    const heardVoice = audible(voice);
    let [talkPower, talkTime] = [0, 0];
    for (const { from, to } of spoken) { talkPower += power([heardVoice], from, to) * (to - from); talkTime += to - from; }
    const VOICE = decibels(talkPower / talkTime);

    /** 1 while someone speaks. It goes down before the first word and comes back slower, without corners. */
    const ducking = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const now = i / RATE;
      let near = Infinity;
      for (const { from, to } of spoken) near = Math.min(near, now < from ? (from - now) / 0.45 : now > to ? (now - to) / 0.6 : 0);
      const k = Math.max(0, 1 - near);
      ducking[i] = k * k * (3 - 2 * k);
    }
    // The level of each part is measured where it plays, and its volume then only moves with the voice.
    let mixed: Float32Array[] = [new Float32Array(length), new Float32Array(length)];
    buses.forEach((bus, p) => {
      const [, from, under, free] = parts[p] ?? ["", 0, -9, -4];
      const to = parts[p + 1]?.[1] ?? seconds - 1;
      // Only this stretch is filtered: before it the part is silent.
      const base = decibels(power(bus.map((side) => audible(side.slice(Math.round(from * RATE), Math.round(to * RATE)))), 0, to - from));
      bus.forEach((side, s) => side.forEach((v, i) => {
        const sum = mixed[s];
        if (v !== 0 && sum) sum[i] = (sum[i] ?? 0) + v * 10 ** ((VOICE + free + (under - free) * (ducking[i] ?? 0) - base) / 20);
      }));
    });
    // The hall comes after all volumes, so what has been played goes on sounding in it.
    const wet = mixed.map((side, i) => hall(side, i * 23));
    mixed = mixed.map((side, i) => side.map((v, k) => 0.9 * v + 0.45 * (wet[i]?.[k] ?? 0) + 0.13 * (wet[1 - i]?.[k] ?? 0)));
    // A gap in the talk between 1 and 4 kHz, so that the words stay clear without making everything quiet.
    mixed = mixed.map((x) => { const body = highpass(x, 38); const speechRange = lowpass(highpass(x, 1100), 4000); return body.map((v, i) => v - 0.38 * (ducking[i] ?? 0) * (speechRange[i] ?? 0)); });
    const outro = seconds * RATE;
    // Soft clipping: catches single blows and gives the deep ones overtones that a phone can play.
    const LIMIT = 0.92;
    const finished = mixed.map((x) => x.map((v, i) => LIMIT * Math.tanh(v / LIMIT) * Math.max(0, Math.min(1, (outro - i) / (tail * RATE))) ** 1.5));
    wav(path.join(folder, "public", file), finished.map((x) => x.slice(0, Math.round(outro))), RATE);

    const result = finished.map(audible);
    console.log(`voice ${VOICE.toFixed(1)} dB, film ${seconds.toFixed(2)} s. Music against the voice, in what a phone can play:`);
    parts.forEach(([name, from], i) => {
      const to = parts[i + 1]?.[1] ?? seconds;
      const split = (speaking: boolean) => { let [sum, n] = [0, 0]; for (let k = Math.round(from * RATE); k < Math.min(length, Math.round(to * RATE)); k++) if (((ducking[k] ?? 0) > 0.95) === speaking) { sum += ((result[0]?.[k] ?? 0) ** 2 + (result[1]?.[k] ?? 0) ** 2) / 2; n++; } return n < RATE * 0.1 ? "    -" : (decibels(sum / n) - VOICE).toFixed(1).padStart(5); };
      console.log(`${from.toFixed(2).padStart(6)}  ${name.padEnd(13)} under the voice ${split(true)}   alone ${split(false)}`);
    });
  };
  return { put, note, drum, tom, strings, pulse, shiver, roll, backwards, slam, finish };
};
