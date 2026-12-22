// Writes public/score.wav: music for this film only, on the recorded instruments of the engine.
// Times are seconds in the film, taken from the spoken words. Run after `ms voice`: node projects/vanished-sea/score.ts
import path from "node:path";
import { fetchInstruments, hit, RATE, type HitName, type InstrumentName } from "../../packages/engine/sounds/instruments.ts";
import { hall, noise, play, wav } from "../../packages/engine/sounds/studio.ts";

await fetchInstruments();

const SECONDS = 57.5;
const length = Math.round(SECONDS * RATE);
const sides = [new Float32Array(length), new Float32Array(length)] as const;
const human = noise(817);

const put = (samples: Float32Array, at: number, level: number, pan = 0, attack = 0) => {
  const start = Math.round((at + (human() + 1) * 0.004) * RATE);
  const loud = level * (1 + human() * 0.07);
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
/** Bowed strings: the lowest note on cellos, the rest spread out above. */
const strings = (notes: number[], at: number, seconds: number, level: number, attack = 0.8, release = 1.2) =>
  notes.forEach((midi, i) => note(midi < 60 ? "lowStrings" : "highStrings", midi, at, seconds, i === 0 ? level * 2 : level, { pan: i === 0 ? 0.2 : -0.5 + i * 0.3, attack, release }));
const piano = (tune: [at: number, midi: number][], level: number) => tune.forEach(([at, midi]) => note("piano", midi, at, 2.2, level, { pan: 0.1, release: 1.2 }));
/** Piano notes played backwards: they grow out of nothing and stop exactly at `at`. This is what carries a change of shot. */
const swell = (at: number, notes: number[], seconds: number, level: number) =>
  notes.forEach((midi, i) => {
    const samples = play("piano", midi, seconds, 0.3).toReversed().map((v, k, all) => v * Math.min(1, k / (0.3 * all.length), (all.length - k) / (0.02 * RATE)));
    put(samples, at - samples.length / RATE, level, i % 2 ? 0.5 : -0.5);
  });
const low = (at: number, level: number) => {
  note("piano", 26, at, 3.5, level, { release: 1.5 });
  note("piano", 38, at, 3.5, level * 0.8, { release: 1.5 });
};

// The gap, and the wall.
strings([38, 57, 62, 65], 0, 2.2, 0.13, 0.15);
piano([[0.02, 50], [0.06, 74], [0.95, 77], [1.5, 76]], 0.34);
low(2.42, 0.42);
drum("softDrum", 2.42, 0.45);
strings([34, 58, 62, 69], 2.45, 2.1, 0.13, 0.3);
piano([[2.9, 70], [3.5, 69], [4, 65]], 0.28);

// Up, to see the whole sea.
swell(4.66, [58, 65, 70, 74], 1.3, 0.2);
strings([34, 58, 62, 65, 72], 4.66, 3, 0.14, 0.25);
strings([41, 57, 60, 65, 69], 7.8, 3, 0.14, 0.7);
[58, 65, 70, 74, 70, 65].forEach((midi, i) => note("piano", midi, 4.7 + i * 0.5, 1.6, 0.2, { pan: -0.2, release: 1 }));
[53, 60, 65, 69, 72, 69].forEach((midi, i) => note("piano", midi, 7.8 + i * 0.5, 1.6, 0.2, { pan: -0.2, release: 1 }));

// Down again, with the water.
[84, 81, 77, 74, 72, 69, 65, 60].forEach((midi, i) => note("piano", midi, 10.95 + i * 0.16, 1.4, 0.2 + i * 0.012, { pan: 0.5 - i * 0.13, release: 1 }));
strings([36, 55, 60, 64, 67], 11.15, 3.1, 0.14, 0.6);
piano([[12.4, 67], [13, 72], [13.7, 76]], 0.26);

// The door shuts.
strings([38, 57, 62, 65], 14.5, 2.5, 0.11, 0.9, 0.3);
piano([[14.6, 69], [15.5, 65], [16.2, 64]], 0.3);
low(17.08, 0.6);
drum("bigDrum", 17.08, 0.5);

// The sea sinks, and the strings step down with it.
([[[38, 50, 62], 17.6, 1.9], [[36, 48, 60], 19.45, 1.7], [[34, 46, 58], 21.05, 1.6], [[33, 45, 57], 22.6, 1.9]] as [number[], number, number][])
  .forEach(([notes, at, seconds]) => strings(notes, at, seconds, 0.17, 0.5, 0.8));
piano([[18.7, 77], [19.5, 76], [20.7, 72], [21.1, 70], [22.6, 69], [23.4, 64]], 0.3);

// Salt: almost nothing left.
strings([69, 81], 24.6, 2.6, 0.07, 0.4, 1.5);
[[24.65, 86], [25.8, 81], [27.9, 79]].forEach(([at = 0, midi = 81]) => note("glock", midi, at, 2, 0.1, { pan: 0.3 }));
low(26.95, 0.3);
piano([[26.95, 69], [28.1, 64]], 0.24);

// Waiting, and the break.
strings([38, 50], 29.1, 1.5, 0.12, 1.3, 0.1);
swell(30.64, [38, 50, 57, 62], 1.4, 0.13);
low(30.66, 0.34);
drum("bigDrum", 30.66, 0.4);
drum("cymbal", 30.66, 0.1, -0.3);
([[[38, 57, 62, 65], 30.66, 8, 74], [[34, 58, 62, 65], 32.66, 7, 77], [[41, 57, 60, 65], 34.41, 7, 81], [[36, 55, 60, 64], 36.16, 8, 79]] as [number[], number, number, number][])
  .forEach(([notes, at, steps, top]) => {
    strings(notes, at, steps * 0.25, 0.09, 0.2, 0.3);
    note("highStrings", top, at, steps * 0.25, 0.14, { pan: -0.3, attack: 0.25, release: 0.4 });
    for (let i = 0; i < steps; i++) {
      note("spiccato", (notes[1 + (i % 3)] ?? 62) + 12, at + i * 0.25, 0.3, i % 4 ? 0.09 : 0.15, { pan: 0.35, release: 0.1 });
      note("cellos", (notes[0] ?? 38) + 12, at + i * 0.25, 0.4, 0.14, { pan: -0.25, release: 0.1 });
      if (i % 2 === 0) drum("bigDrum", at + i * 0.25, i % 4 ? 0.12 : 0.2);
    }
  });

// The water is back.
low(38.2, 0.28);
strings([41, 57, 60, 65, 69], 38.2, 1.9, 0.14, 0.3);
strings([36, 55, 60, 64, 67], 40.1, 1.9, 0.14, 0.6);
strings([38, 57, 62, 65, 69], 42, 1.7, 0.15, 0.6);
strings([34, 58, 62, 65, 74], 43.6, 1.6, 0.17, 0.6);
piano([[38.25, 72], [39.1, 69], [40.2, 67], [41.2, 72], [42.1, 74], [42.9, 77], [43.7, 81], [44.5, 79]], 0.28);

// The same gap.
swell(45.04, [53, 60, 65, 69], 1.1, 0.16);
strings([41, 57, 60, 65], 45.04, 3.2, 0.14, 0.3);
piano([[45.06, 77], [46, 76], [46.6, 72], [47.8, 69]], 0.32);
strings([34, 58, 61, 65], 48.65, 2.4, 0.13, 0.7);
piano([[48.75, 73], [50.3, 70]], 0.28);
strings([33, 57, 61, 64, 67], 51.2, 1.9, 0.14, 0.9, 0.2);
piano([[51.4, 69], [52.2, 67], [52.75, 64]], 0.26);
// Home: the last chord, which is left to ring.
low(53.16, 0.6);
drum("softDrum", 53.16, 0.6);
strings([38, 50, 57, 62], 53.18, 2.6, 0.15, 0.15, 1.6);
piano([[53.95, 65], [54.45, 69], [54.95, 74]], 0.26);

const wet = sides.map((side, i) => hall(side, i * 23));
const mixed = sides.map((side, i) => side.map((v, k) => v + 0.95 * (wet[i]?.[k] ?? 0) + 0.2 * (wet[1 - i]?.[k] ?? 0)));
const energy = Math.sqrt(mixed.reduce((sum, side) => sum + side.reduce((a, v) => a + v * v, 0), 0) / (2 * length));
const end = 56.9 * RATE;
wav(path.join(import.meta.dirname, "public/score.wav"), mixed.map((side) => side.map((v, i) => Math.tanh((v * 0.13) / energy) * 0.95 * Math.max(0, Math.min(1, (end - i) / (1.2 * RATE))))), RATE);
