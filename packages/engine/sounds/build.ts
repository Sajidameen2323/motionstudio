// Makes the engine's built-in sounds. The tunes are our own, played on recorded instruments that are in the
// public domain (see instruments.ts), so everything is free to use in any video.
// Run `node packages/engine/sounds/build.ts` after a change, then listen to the results. It needs FFmpeg, and
// downloads about 145 MB of recordings the first time.
import path from "node:path";
import { fetchInstruments, hit, RATE, type HitName, type InstrumentName } from "./instruments.ts";
import { hall, noise, play, wav as writeWav } from "./studio.ts";

await fetchInstruments();

const TAU = 2 * Math.PI;
type Signal = (time: number) => number;

const wav = (name: string, channels: Float32Array[], rate: number) => writeWav(path.join(import.meta.dirname, `${name}.wav`), channels, rate);

/** Resonant band-pass over noise, with a centre frequency that can move. */
const band = (length: number, rate: number, seed: number, frequency: Signal, q: number) => {
  const next = noise(seed);
  const out = new Float32Array(length);
  let low = 0;
  let mid = 0;
  for (let i = 0; i < length; i++) {
    const f = 2 * Math.sin((Math.PI * Math.min(frequency(i / rate), rate / 7)) / rate);
    low += f * mid;
    mid += f * (next() - low - mid / q);
    out[i] = mid;
  }
  return out;
};

const peakTo = (samples: Float32Array, peak: number) => {
  const highest = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  return samples.map((value) => (value * peak) / highest);
};

const effect = (name: string, seconds: number, peak: number, make: (length: number) => Float32Array) => {
  const samples = peakTo(make(Math.round(seconds * RATE)), peak);
  // Two milliseconds at both ends, so nothing starts or stops with a click.
  const edge = RATE * 0.002;
  wav(name, [samples.map((v, i) => v * Math.min(1, i / edge, (samples.length - 1 - i) / edge))], RATE);
};
const tone = (length: number, signal: Signal) => Float32Array.from({ length }, (_, i) => signal(i / RATE));

effect("whoosh", 0.5, 0.6, (n) =>
  band(n, RATE, 11, (t) => 350 + 2600 * Math.sin(Math.min(1, t / 0.5) * Math.PI) ** 2, 1.4).map(
    (v, i) => v * Math.sin((i / n) * Math.PI) ** 2.2,
  ),
);
effect("pop", 0.16, 0.7, (n) => {
  let phase = 0;
  return tone(n, (t) => {
    phase += (TAU * (320 + 620 * (1 - Math.exp(-t * 45)))) / RATE;
    return Math.sin(phase) * Math.exp(-t * 32);
  });
});
effect("riser", 1.2, 0.5, (n) => {
  const air = band(n, RATE, 23, (t) => 300 * 12 ** (t / 1.2), 3);
  return air.map((v, i) => v * (i / n) ** 2 * Math.min(1, (n - i) / (RATE * 0.04)));
});
effect("scribble", 0.6, 0.4, (n) =>
  band(n, RATE, 31, (t) => 2600 + 900 * Math.sin(TAU * 7 * t), 1.6).map((v, i) => {
    const t = i / RATE;
    return v * (0.35 + 0.65 * Math.sin(TAU * 3.5 * t) ** 2) * Math.sin(Math.min(1, t / 0.6) * Math.PI) ** 0.5;
  }),
);

/** Lays parts over each other, each with a start in seconds and a level. */
const layer = (length: number, parts: readonly (readonly [at: number, level: number, samples: Float32Array])[]) => {
  const out = new Float32Array(length);
  for (const [at, level, samples] of parts) {
    const start = Math.round(at * RATE);
    for (let i = 0; i < samples.length && start + i < length; i++) out[start + i] = (out[start + i] ?? 0) + (samples[i] ?? 0) * level;
  }
  return out;
};
const fading = (samples: Float32Array, rate: number) => samples.map((v, i) => v * Math.exp((-i / RATE) * rate));

effect("tick", 0.14, 0.5, (n) => layer(n, [[0, 1, fading(play("xylo", 96, 0.14), 28)]]));
effect("thud", 0.9, 0.9, (n) => layer(n, [[0, 1, hit("bigDrum")], [0, 0.25, fading(hit("softSnare"), 40)]]).map((v, i) => v * Math.min(1, (n - i) / (RATE * 0.3))));
effect("chime", 1.8, 0.5, (n) => layer(n, [[0, 0.8, play("glock", 84, 1.6)], [0.09, 0.7, play("glock", 88, 1.6)], [0.18, 1, play("glock", 91, 1.6)]]).map((v, i) => v * Math.min(1, (n - i) / (RATE * 0.5))));
effect("clink", 0.5, 0.5, (n) => layer(n, [[0, 1, fading(play("glock", 106, 0.5), 11)], [0.012, 0.4, fading(play("glock", 111, 0.4), 18)], [0, 0.3, fading(hit("triangle"), 30)]]));
effect("step", 0.16, 0.6, (n) => layer(n, [[0, 1, fading(hit("softDrum"), 38)], [0, 0.5, fading(hit("shaker"), 45)]]));
effect("sting", 1.1, 0.8, (n) => layer(n, ([[0, 55, 43], [0.17, 54, 42], [0.34, 48, 36]] as const).flatMap(([at, high, low]) => [
  [at, 0.8, play("bassoon", high, 0.5)] as const, [at, 1, play("tuba", low, 0.6)] as const, [at, 0.8, play("cellos", high, 0.6)] as const,
]).concat([[0.34, 1, hit("softDrum")]])));
effect("sip", 0.42, 0.4, (n) => band(n, RATE, 57, (t) => 1500 + 3600 * t, 3.5).map((v, i) => {
  const t = i / RATE;
  return v * Math.sin((i / n) * Math.PI) ** 0.7 * (0.55 + 0.45 * Math.sin(TAU * (26 + 20 * t) * t));
}));
// Liquid: many small drops, each a short tone that rises as its bubble closes, over a thin hiss.
effect("pour", 1.6, 0.5, (n) => {
  const random = noise(71);
  const drops = Array.from({ length: 150 }, () => {
    const at = 0.02 + (Math.abs(random()) * 1.45);
    // A cup sounds higher as it fills.
    const f = 420 + at * 420 + Math.abs(random()) * 700;
    const size = 0.02 + Math.abs(random()) * 0.035;
    return [at, 0.15 + Math.abs(random()) * 0.5, tone(Math.round(size * 3 * RATE), (t) => Math.sin(TAU * f * (t + (t * t * 3))) * Math.exp(-t / size) * Math.min(1, t / 0.002))] as const;
  });
  const hiss = band(n, RATE, 9, (t) => 1500 + t * 500, 1.2).map((v) => v * 0.16);
  return layer(n, [...drops, [0, 1, hiss]]).map((v, i) => v * Math.min(1, i / (0.12 * RATE), (n - i) / (0.25 * RATE)));
});

type Add = (name: InstrumentName, midi: number, at: number, options?: { for?: number; level?: number; pan?: number; attack?: number; release?: number }) => void;
type Drum = (name: HitName, at: number, level?: number, pan?: number) => void;

/** Writes a loop. Tails and echoes wrap round to the start, so it has no seam. Times are in beats. */
const compose = (name: string, tempo: number, bars: number, room: number, write: (add: Add, drum: Drum) => void) => {
  const beat = 60 / tempo;
  const length = Math.round(beat * 4 * bars * RATE);
  const sides = [new Float32Array(length), new Float32Array(length)] as const;
  const human = noise(name.length * 97 + tempo);
  const put = (samples: Float32Array, at: number, level: number, pan: number, attack: number) => {
    // Players are never quite together, nor equally loud.
    const start = Math.round((at * beat + (human() + 1) * 0.005) * RATE);
    const loud = level * (1 + human() * 0.08);
    const gains = [Math.cos(((pan + 1) * Math.PI) / 4) * loud, Math.sin(((pan + 1) * Math.PI) / 4) * loud];
    for (let i = 0; i < samples.length; i++) {
      const value = (samples[i] ?? 0) * (attack > 0 ? Math.min(1, i / (attack * RATE)) : 1);
      const k = (start + i) % length;
      sides[0][k] = (sides[0][k] ?? 0) + value * (gains[0] ?? 0);
      sides[1][k] = (sides[1][k] ?? 0) + value * (gains[1] ?? 0);
    }
  };
  write(
    (which, midi, at, { for: beats = 1, level = 0.5, pan = 0, attack = 0, release = 0.15 } = {}) => put(play(which, midi, beats * beat, release), at, level, pan, attack),
    (which, at, level = 0.5, pan = 0) => put(hit(which), at, level, pan, 0),
  );
  const wet = sides.map((side, i) => {
    const twice = new Float32Array(length * 2);
    twice.set(side);
    twice.set(side, length);
    return hall(twice, i * 23).slice(length);
  });
  const mixed = sides.map((side, i) => side.map((v, k) => v + room * (0.8 * (wet[i]?.[k] ?? 0) + 0.2 * (wet[1 - i]?.[k] ?? 0))));
  // The same loudness for every track, with the peaks rounded off.
  const energy = Math.sqrt(mixed.reduce((sum, side) => sum + side.reduce((a, v) => a + v * v, 0), 0) / (2 * length));
  wav(name, mixed.map((side) => side.map((v) => Math.tanh(((v * 0.15) / energy) * 1.05) * 0.95)), RATE);
};

// Plucked strings, a tuba and two woodwinds that answer each other. The second half creeps along in minor.
compose("romp", 132, 16, 0.5, (add, drum) => {
  const bars: { bass: [number, number]; chord: number[]; tune: [number, number][]; answer?: [number, number][] }[] = [
    { bass: [36, 43], chord: [60, 64, 67], tune: [[0, 76], [0.5, 79], [1.5, 76], [2, 72], [3, 74]] },
    { bass: [36, 43], chord: [60, 64, 67], tune: [[0, 76], [1, 74], [1.5, 75], [2, 76]], answer: [[2.5, 60], [3, 59], [3.5, 55]] },
    { bass: [41, 48], chord: [60, 65, 69], tune: [[0, 77], [0.5, 81], [1.5, 77], [2, 72], [3, 69]] },
    { bass: [43, 38], chord: [59, 62, 67], tune: [[0, 74], [1, 73], [1.5, 74], [2, 71]], answer: [[2.5, 50], [3, 53], [3.5, 55]] },
    { bass: [36, 43], chord: [60, 64, 67], tune: [[0, 76], [0.5, 79], [1.5, 84], [2, 79], [3, 76]] },
    { bass: [45, 40], chord: [60, 64, 69], tune: [[0, 72], [0.5, 76], [1.5, 81], [2.5, 80], [3, 81]] },
    { bass: [38, 43], chord: [59, 62, 65], tune: [[0, 77], [1, 74], [2, 71], [2.5, 72], [3, 74]] },
    { bass: [36, 43], chord: [60, 64, 67], tune: [[0, 72], [1, 67], [1.5, 68], [2, 72]], answer: [[2.5, 55], [3, 56], [3.5, 59]] },
    { bass: [45, 40], chord: [57, 60, 64], tune: [], answer: [[0, 57], [0.5, 60], [1, 64], [2, 63], [2.5, 64], [3, 60]] },
    { bass: [40, 47], chord: [56, 59, 64], tune: [[2.5, 76], [3, 80], [3.5, 83]], answer: [[0, 56], [0.5, 59], [1, 64]] },
    { bass: [45, 40], chord: [57, 60, 64], tune: [], answer: [[0, 57], [0.5, 60], [1, 64], [2, 63], [2.5, 64], [3, 69]] },
    { bass: [38, 45], chord: [57, 60, 66], tune: [[2, 78], [2.5, 81], [3, 78], [3.5, 74]], answer: [[0, 62], [1, 60], [1.5, 57]] },
    { bass: [41, 48], chord: [60, 65, 69], tune: [[0, 77], [0.5, 77], [1.5, 81], [2, 77], [3, 72]] },
    { bass: [36, 43], chord: [60, 64, 67], tune: [[0, 76], [0.5, 76], [1.5, 79], [2, 76], [3, 72]] },
    { bass: [38, 45], chord: [57, 62, 65], tune: [[0, 74], [0.5, 77], [1, 81], [1.5, 77], [2, 74], [3, 77]] },
    { bass: [43, 43], chord: [59, 62, 65], tune: [[0, 79], [1, 77], [2, 74], [3, 71]], answer: [[1, 55], [2, 53], [3, 50]] },
  ];
  bars.forEach(({ bass, chord, tune, answer = [] }, bar) => {
    const at = bar * 4;
    const full = (bar >= 4 && bar < 8) || bar >= 12;
    bass.forEach((midi, i) => {
      add("tuba", midi, at + i * 2, { for: 0.8, level: 0.55 });
      add("bass", midi, at + i * 2, { for: 1.6, level: 0.5 });
    });
    for (const weak of [1, 3]) {
      chord.forEach((midi, i) => add(i === 0 ? "cellos" : "violas", midi, at + weak, { level: 0.34, pan: 0.45 - i * 0.2 }));
      drum("softSnare", at + weak, full ? 0.2 : 0.1, -0.15);
    }
    drum("softDrum", at, full ? 0.5 : 0.32);
    for (let half = 0; half < 8; half++) drum(half % 2 ? "shakerBack" : "shaker", at + half * 0.5, half % 2 ? 0.16 : 0.09, 0.4);
    tune.forEach(([when, midi]) => {
      add("clarinet", midi, at + when, { level: 0.5, pan: -0.25 });
      add("violins", midi, at + when, { level: 0.42, pan: -0.5 });
      if (full) {
        add("xylo", midi + 12, at + when, { level: 0.26, pan: 0.3 });
        if (when % 1 === 0) add("flute", midi + 12, at + when, { level: 0.24, pan: 0.15 });
      }
    });
    answer.forEach(([when, midi]) => add("bassoon", midi, at + when, { level: 0.6, pan: 0.3 }));
    if (full && bar % 2 === 0) drum("tambourine", at + 3, 0.16, 0.5);
    if (bar === 8 || bar === 10) [0, 1, 2, 3].forEach((when) => add("marimba", 45 + (when % 2) * 12, at + when + 0.5, { level: 0.3, pan: -0.4 }));
  });
  // A roll back into the first bar.
  for (let i = 0; i < 8; i++) drum("softSnare", 62 + i * 0.25, 0.06 + i * 0.035);
  drum("triangle", 0, 0.18, 0.5);
  drum("cymbal", 48, 0.1, -0.4);
});

// Piano and marimba over warm strings, with a light pulse from the fifth bar.
compose("drift", 96, 16, 0.8, (add, drum) => {
  const chords = [[33, 60, 64, 67, 71], [41, 60, 65, 69, 72], [36, 59, 64, 67, 74], [43, 59, 62, 67, 69], [33, 60, 64, 67, 71], [41, 60, 65, 69, 72], [38, 60, 65, 69, 72], [43, 60, 62, 67, 74]];
  const tune: [number, number][][] = [[[0, 76], [1.5, 79], [3, 81]], [[0, 79], [2, 76]], [[0, 74], [1.5, 76], [3, 79]], [[0, 74]], [[0, 76], [1.5, 79], [3, 84]], [[0, 81], [2, 79]], [[0, 77], [1.5, 76], [3, 74]], [[0, 74], [2, 71]]];
  for (let bar = 0; bar < 16; bar++) {
    const [bass = 36, ...upper] = chords[bar % 8] ?? [];
    const at = bar * 4;
    const full = bar >= 4;
    add("lowStrings", bass + 12, at, { for: 4, level: 0.26, pan: 0.3, attack: 0.5, release: 0.9 });
    upper.slice(0, 3).forEach((midi, i) => add(midi < 62 ? "lowStrings" : "highStrings", midi, at, { for: 4, level: 0.12, pan: -0.5 + i * 0.5, attack: 0.7, release: 1 }));
    for (const when of [0, 2.5]) add("bass", bass, at + when, { for: 1.6, level: 0.45 });
    for (let step = 0; step < 8; step++) {
      const midi = upper[[0, 2, 1, 3, 2, 1, 3, 2][step] ?? 0] ?? 60;
      add("marimba", midi, at + step * 0.5, { for: 1.5, level: step % 4 === 0 ? 0.3 : 0.2, pan: step % 2 ? 0.45 : -0.45 });
      if (full) drum(step % 2 ? "shakerBack" : "shaker", at + step * 0.5, step % 2 ? 0.13 : 0.07, 0.4);
    }
    [bass + 12, ...upper.slice(0, 2)].forEach((midi) => add("piano", midi, at, { for: 4, level: 0.2, release: 0.5 }));
    if (full) {
      drum("softDrum", at, 0.4);
      drum("softDrum", at + 2.5, 0.28);
    }
    if (bar >= 8) (tune[bar % 8] ?? []).forEach(([when, midi]) => {
      add("piano", midi, at + when, { for: 2, level: 0.34, pan: 0.1, release: 0.6 });
      add("glock", midi + 12, at + when, { for: 1.5, level: 0.06, pan: 0.4 });
    });
  }
});

// Slow piano over strings. The violins join for the second half.
compose("ember", 66, 16, 1.1, (add) => {
  const chords = [[38, 57, 62, 65], [34, 58, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64], [38, 57, 62, 65], [43, 58, 62, 67], [45, 57, 61, 64], [38, 57, 62, 64]];
  const tune: [number, number][][] = [[[0, 77], [2, 76], [3, 72]], [[0, 74]], [[0, 72], [2, 69], [3, 70]], [[0, 67]], [[0, 77], [2, 81], [3, 79]], [[0, 79], [2, 77]], [[0, 76], [2, 73]], [[0, 74]]];
  for (let bar = 0; bar < 16; bar++) {
    const [bass = 38, ...upper] = chords[bar % 8] ?? [];
    const at = bar * 4;
    add("lowStrings", bass, at, { for: 4, level: 0.34, pan: 0.3, attack: 0.9, release: 1.4 });
    upper.forEach((midi, i) => add(midi < 60 ? "lowStrings" : "highStrings", midi, at, { for: 4, level: 0.14, pan: -0.5 + i * 0.4, attack: 1.1, release: 1.5 }));
    add("piano", bass, at, { for: 4, level: 0.3, pan: -0.2, release: 1 });
    [0, 1, 2, 1].forEach((voice, i) => add("piano", upper[voice] ?? 60, at + 0.5 + i, { for: 2, level: 0.14, pan: -0.1, release: 0.8 }));
    (tune[bar % 8] ?? []).forEach(([when, midi], i, all) => {
      const long = (all[i + 1]?.[0] ?? 4) - when;
      add("piano", midi, at + when, { for: long + 1, level: 0.42, pan: 0.15, release: 1 });
      if (bar >= 8) add("highStrings", midi, at + when, { for: long, level: 0.2, pan: -0.4, attack: 0.25, release: 0.7 });
    });
  }
});

// Short, hard strings over a drum on every beat. It grows every four bars.
compose("pulse", 120, 16, 0.45, (add, drum) => {
  const chords = [[33, 64, 69, 72], [33, 64, 69, 72], [29, 65, 69, 72], [31, 62, 67, 71], [33, 64, 69, 76], [33, 64, 69, 76], [29, 65, 69, 77], [31, 62, 67, 74]];
  const hook: [number, number][][] = [[[0, 81], [1.5, 79], [3, 76]], [[0, 76], [2, 72]], [[0, 77], [1.5, 76], [3, 72]], [[0, 74], [2, 71]], [[0, 81], [1.5, 84], [3, 83]], [[0, 81], [2, 76]], [[0, 77], [1.5, 81], [3, 84]], [[0, 83], [2, 79], [3, 74]]];
  for (let bar = 0; bar < 16; bar++) {
    const [bass = 33, ...upper] = chords[bar % 8] ?? [];
    const at = bar * 4;
    const stage = Math.floor(bar / 4);
    for (let step = 0; step < 4; step++) {
      drum("bigDrum", at + step, step % 2 ? 0.45 : 0.7);
      if (step % 2) drum("snare", at + step, stage > 0 ? 0.42 : 0.25, -0.1);
      if (stage > 0) drum("tambourine", at + step + 0.5, 0.16, 0.45);
    }
    for (let k = 0; k < 16; k++) {
      const high = upper[[0, 1, 2, 1][k % 4] ?? 0] ?? 64;
      if (k % 2 === 0 || stage > 1) add("spiccato", high, at + k * 0.25, { for: 0.3, level: k % 4 === 0 ? 0.34 : 0.2, pan: -0.35 });
      if (stage > 0) drum(k % 2 ? "shakerBack" : "shaker", at + k * 0.25, k % 4 === 2 ? 0.16 : 0.07, 0.5);
    }
    for (const when of [0, 0.75, 1.5, 2.5, 3.25]) {
      add("bass", bass + 12, at + when, { for: 0.6, level: 0.6 });
      add("cellos", bass + 24, at + when, { for: 0.5, level: 0.34, pan: 0.3 });
    }
    for (const when of [0, 1.5, 3]) upper.forEach((midi, i) => add("piano", midi, at + when, { for: 0.5, level: 0.24, pan: -0.2 + i * 0.2 }));
    if (stage > 0) add("lowStrings", bass + 24, at, { for: 4, level: 0.22, pan: 0.4, attack: 0.1, release: 0.3 });
    if (stage > 1) (hook[bar % 8] ?? []).forEach(([when, midi], i, all) => {
      const long = (all[i + 1]?.[0] ?? 4) - when;
      add("highStrings", midi, at + when, { for: long, level: 0.3, pan: -0.25, attack: 0.06, release: 0.25 });
      add("glock", midi + 12, at + when, { for: 1, level: 0.1, pan: 0.4 });
    });
  }
  drum("cymbal", 0, 0.2, -0.4);
  drum("cymbal", 32, 0.22, 0.4);
  for (let i = 0; i < 8; i++) drum("snare", 62 + i * 0.25, 0.1 + i * 0.05);
});
