// Makes the built-in music for dark and heroic stories, and the riser. The tunes are our own, and every instrument is
// calculated here, so nothing is downloaded and everything is free to use in any video.
// Run `node packages/engine/sounds/build-tales.ts` after a change, then listen to the results.
import path from "node:path";
import { RATE } from "./instruments.ts";
import { hall, noise, wav } from "./studio.ts";

const TAU = 2 * Math.PI;
const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const save = (name: string, channels: Float32Array[]) => wav(path.join(import.meta.dirname, `${name}.wav`), channels, RATE);
const make = (seconds: number, signal: (t: number, i: number) => number) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => signal(i / RATE, i));
const lowpass = (hz: number) => { const a = 1 - Math.exp((-TAU * hz) / RATE); let p = 0; return (v: number) => (p += a * (v - p)); };
const loudest = (samples: Float32Array) => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 1e-9);
const level = (samples: Float32Array) => { const peak = loudest(samples); return samples.map((v) => v / peak); };
const known = new Map<string, Float32Array>();
const once = (key: string, build: () => Float32Array) => { const found = known.get(key) ?? level(build()); known.set(key, found); return found; };

/** A plucked silk string, like that of a koto: a loop of noise that loses its highs, plucked near one end. */
const pluck = (midi: number, seconds = 3.2) => once(`pluck${midi} ${seconds}`, () => {
  const period = RATE / pitch(midi);
  const whole = Math.floor(period - 0.5);
  const part = period - 0.5 - whole;
  const next = noise(midi * 31);
  const soft = lowpass(5200);
  const burst = Float32Array.from({ length: whole + 1 }, () => soft(next()));
  const from = Math.max(1, Math.round(whole * 0.14));
  const line = burst.map((v, i) => v - (burst[(i + whole + 1 - from) % (whole + 1)] ?? 0));
  const lose = 0.001 ** (1 / (pitch(midi) * seconds * 1.15));
  let [last, k] = [0, 0];
  return make(seconds, (t) => {
    const now = line[k] ?? 0;
    const after = line[(k + 1) % line.length] ?? 0;
    // Between two samples, so that high notes are in tune.
    const read = now * part + after * (1 - part);
    line[k] = lose * 0.5 * (read + last);
    last = read;
    k = (k + 1) % line.length;
    return now * Math.min(1, t / 0.001, (seconds - t) / 0.2);
  });
});

/** Several bowed strings that are never quite in tune with each other. */
const bow = (midi: number, seconds: number, { attack = 0.8, release = 1.2, bright = 5 } = {}) => once(`bow${midi} ${seconds} ${attack} ${bright}`, () => {
  const f = pitch(midi);
  const phases = [0.1, 0.43, 0.71, 0.93];
  const soft = [lowpass(f * bright), lowpass(f * bright * 1.4)] as const;
  return make(seconds + release, (t) => {
    const shake = 1 + 0.0035 * Math.sin(TAU * 5.1 * t) * Math.min(1, t / 0.6);
    let sum = 0;
    phases.forEach((phase, i) => {
      const next = (phase + (f * (1 + (i - 1.5) * 0.0024) * shake) / RATE) % 1;
      phases[i] = next;
      sum += 2 * next - 1;
    });
    return soft[1](soft[0](sum)) * Math.min(1, t / attack) ** 1.5 * Math.min(1, (seconds + release - t) / release);
  });
});

/** A bamboo flute: it slides up into the note, breathes, and only then begins to shake. */
const flute = (midi: number, seconds: number) => once(`flute${midi} ${seconds}`, () => {
  const f = pitch(midi);
  const next = noise(midi * 7 + 3);
  const [a, b] = [lowpass(f * 2.2), lowpass(f * 0.8)];
  let phase = 0;
  return make(seconds + 0.35, (t) => {
    phase += (TAU * f * (1 - 0.045 * Math.exp(-t * 11)) * (1 + 0.009 * Math.sin(TAU * 4.7 * t) * Math.min(1, Math.max(0, t - 0.35) / 0.6))) / RATE;
    const air = a(next());
    const shape = Math.min(1, t / 0.09) * Math.min(1, (seconds + 0.35 - t) / 0.35) ** 1.3;
    return shape * (Math.sin(phase) + 0.32 * Math.sin(2 * phase) + 0.12 * Math.sin(3 * phase) + (0.35 + 1.5 * Math.exp(-t * 18)) * (air - b(air)));
  });
});

/** A big drum with a skin. `size` 1 is a great taiko, 0.4 a small, tight one. */
const taiko = (size: number) => once(`taiko${size}`, () => {
  const next = noise(Math.round(size * 100));
  const skin = lowpass(900 + 900 / size);
  let phase = 0;
  return make(0.5 + 1.3 * size, (t) => {
    phase += (TAU * (62 / size) * (1 + 0.9 * Math.exp(-t * 38))) / RATE;
    const body = Math.sin(phase) * Math.exp((-t * 3.6) / size) + 0.5 * Math.sin(phase * 1.59 + 1) * Math.exp((-t * 8) / size) + 0.3 * Math.sin(phase * 2.65) * Math.exp((-t * 12) / size);
    return (body + skin(next()) * 1.5 * Math.exp((-t * 34) / size)) * Math.min(1, t / 0.0015, (0.5 + 1.3 * size - t) / 0.15);
  });
});

/** A wooden block, and the rim of the drum. */
const wood = () => once("wood", () => make(0.16, (t) => (Math.sin(TAU * 920 * t) + 0.6 * Math.sin(TAU * 1490 * t)) * Math.exp(-t * 55) * Math.min(1, t / 0.0008)));

/** A temple bell, struck far away. */
const bell = (midi: number) => once(`bell${midi}`, () => make(7, (t) => [[0.5, 0.5, 0.5], [1, 1, 0.7], [1.19, 0.5, 0.9], [2.02, 0.6, 1.4], [2.74, 0.35, 2.2], [3.76, 0.2, 3.4]]
  .reduce((sum, [ratio = 1, loud = 0, fade = 1]) => sum + loud * Math.sin(TAU * pitch(midi) * ratio * t) * Math.exp(-t * fade), 0) * Math.min(1, t / 0.004, (7 - t) / 1)));

type Put = (samples: Float32Array, at: number, loud: number, pan?: number) => void;
/** Writes a loop, with tails and echoes that wrap round to the start. Times are in beats. */
const compose = (name: string, tempo: number, bars: number, room: number, write: (put: Put) => void) => {
  const beat = 60 / tempo;
  const length = Math.round(beat * 4 * bars * RATE);
  const sides = [new Float32Array(length), new Float32Array(length)] as const;
  const human = noise(name.length * 53 + tempo);
  write((samples, at, loud, pan = 0) => {
    const start = Math.round((at * beat + (human() + 1) * 0.004) * RATE);
    const strength = loud * (1 + human() * 0.1);
    const gains = [Math.cos(((pan + 1) * Math.PI) / 4) * strength, Math.sin(((pan + 1) * Math.PI) / 4) * strength];
    sides.forEach((side, s) => {
      for (let i = 0; i < samples.length; i++) { const k = (start + i) % length; side[k] = (side[k] ?? 0) + (samples[i] ?? 0) * (gains[s] ?? 0); }
    });
  });
  const wet = sides.map((side, i) => { const twice = new Float32Array(length * 2); twice.set(side); twice.set(side, length); return hall(twice, i * 23).slice(length); });
  const mixed = sides.map((side, i) => side.map((v, k) => v + room * (0.8 * (wet[i]?.[k] ?? 0) + 0.2 * (wet[1 - i]?.[k] ?? 0))));
  const energy = Math.sqrt(mixed.reduce((sum, side) => sum + side.reduce((a, v) => a + v * v, 0), 0) / (2 * length));
  save(name, mixed.map((side) => side.map((v) => Math.tanh(((v * 0.15) / energy) * 1.05) * 0.95)));
};

/** Three notes at a time in the scale D, E flat, G, A, B flat: the sound of old Japanese songs. */
compose("dusk", 72, 16, 1.1, (put) => {
  const beat = 60 / 72;
  const low = [38, 38, 34, 34, 43, 43, 45, 38];
  const picked: [number, number][][] = [
    [[0, 62], [1, 69], [1.5, 70], [2.5, 69]], [[0, 67], [1.5, 63], [2, 62]], [[0, 58], [1, 65], [1.5, 70], [3, 69]], [[0, 65], [2, 62], [3, 63]],
    [[0, 67], [1, 70], [1.5, 74], [2.5, 70]], [[0, 69], [1.5, 67], [2, 63]], [[0, 69], [1, 73], [1.5, 76], [3, 73]], [[0, 74], [1.5, 69], [2.5, 62]],
  ];
  const song: [number, number, number][][] = [[[0, 74, 2.6], [3, 75, 0.8]], [[0, 74, 1], [1, 70, 2.6]], [[0, 69, 1.4], [1.5, 70, 2.2]], [[0, 65, 3]], [[0.5, 74, 1.4], [2, 79, 1.8]], [[0, 77, 0.8], [1, 75, 0.8], [2, 74, 1.8]], [[0, 73, 2.8]], [[0, 74, 3.4]]];
  for (let bar = 0; bar < 16; bar++) {
    const at = bar * 4;
    const root = low[bar % 8] ?? 38;
    put(bow(root, beat * 4, { bright: 7 }), at, 0.26, 0.2);
    put(bow(root + 12, beat * 4, { bright: 5 }), at, 0.2, -0.35);
    put(bow(root + 19, beat * 4, { attack: 1.4, bright: 4 }), at, bar >= 8 ? 0.17 : 0.1, 0.45);
    (picked[bar % 8] ?? []).forEach(([when, midi], i) => { put(pluck(midi), at + when, 0.5, i % 2 ? 0.3 : -0.2); if (i === 0) put(pluck(midi - 12), at + when, 0.34, -0.3); });
    // A heartbeat, felt more than heard.
    put(taiko(1), at, 0.3); if (bar % 2) put(taiko(0.8), at + 3.5, 0.16, 0.2);
    if (bar % 8 === 0) put(bell(50), at, 0.24, -0.4);
    if (bar >= 8) (song[bar % 8] ?? []).forEach(([when, midi, long]) => put(flute(midi, long * beat), at + when, 0.27, 0.15));
  }
});

/** Drums, a hard low string on every half beat, and a theme that comes in after eight bars. */
compose("clash", 138, 24, 0.6, (put) => {
  const beat = 60 / 138;
  const low = [38, 38, 34, 36, 38, 38, 43, 45];
  const theme: [number, number, number][][] = [[[0, 62, 1.5], [1.5, 65, 0.5], [2, 69, 2]], [[0, 67, 1.5], [1.5, 65, 0.5], [2, 64, 2]], [[0, 65, 1.5], [1.5, 70, 0.5], [2, 74, 2]], [[0, 72, 2], [2, 67, 2]], [[0, 74, 1.5], [1.5, 72, 0.5], [2, 69, 2]], [[0, 70, 1], [1, 69, 1], [2, 65, 2]], [[0, 67, 1.5], [1.5, 70, 0.5], [2, 74, 2]], [[0, 73, 2], [2, 76, 2]]];
  for (let bar = 0; bar < 24; bar++) {
    const at = bar * 4;
    const stage = Math.floor(bar / 8);
    const root = low[bar % 8] ?? 38;
    for (const [when, loud] of [[0, 0.95], [1.5, 0.55], [2, 0.75], [3.5, 0.5]] as const) put(taiko(1), at + when, loud, -0.1);
    for (let k = 0; k < 8; k++) {
      put(taiko(k % 2 ? 0.45 : 0.55), at + k * 0.5, k % 4 === 2 ? 0.4 : 0.2, k % 2 ? 0.45 : -0.45);
      put(bow(root + 12 + (k % 8 === 3 || k % 8 === 6 ? 7 : 0), beat * 0.36, { attack: 0.012, release: 0.09, bright: 9 }), at + k * 0.5, k % 4 === 0 ? 0.42 : 0.28, 0.25);
      if (stage > 0) put(bow(root + 24, beat * 0.3, { attack: 0.01, release: 0.08, bright: 8 }), at + k * 0.5 + 0.25, 0.14, -0.35);
    }
    if (stage > 0) { put(wood(), at + 1, 0.2, 0.5); put(wood(), at + 3, 0.2, 0.5); }
    put(bow(root, beat * 4, { attack: 0.08, release: 0.3, bright: 8 }), at, 0.3);
    for (const [when, up] of [[0, 0], [0.75, 7], [1.5, 12], [2.5, 7]] as const) put(pluck(root + 24 + up, 1.4), at + when, 0.3, -0.5);
    if (stage > 0) (theme[bar % 8] ?? []).forEach(([when, midi, long]) => {
      put(bow(midi, long * beat * 0.92, { attack: 0.05, release: 0.25, bright: 7 }), at + when, 0.34, -0.2);
      if (stage > 1) { put(bow(midi + 12, long * beat * 0.92, { attack: 0.05, release: 0.25, bright: 5 }), at + when, 0.2, 0.3); put(flute(midi + 12, long * beat * 0.9), at + when, 0.14, 0.1); }
    });
    if (bar % 8 === 7) for (let k = 0; k < 8; k++) put(taiko(0.6), at + 2 + k * 0.25, 0.15 + k * 0.07, k % 2 ? 0.3 : -0.3);
  }
});

// Tension before a reveal. It peaks after 1.17 seconds and then dies away: one that stops at its peak sounds like a broken file.
{
  const next = noise(23);
  let [low, mid] = [0, 0];
  const samples = level(make(1.6, (t) => {
    const f = 2 * Math.sin((Math.PI * 300 * 12 ** (Math.min(t, 1.17) / 1.2)) / RATE);
    low += f * mid;
    mid += f * (next() - low - mid / 3);
    return mid * (t < 1.17 ? (t / 1.17) ** 2 : Math.exp((1.17 - t) * 13)) * Math.min(1, (1.6 - t) / 0.05);
  }));
  save("riser", [samples.map((v) => v * 0.5)]);
}
