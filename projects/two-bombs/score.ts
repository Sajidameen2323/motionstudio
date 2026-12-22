// Writes public/score.wav: the music of this film, on the recorded instruments of the engine.
// Everything sits on spoken words, so a new voice moves the music. Run after `voice`: node projects/two-bombs/score.ts
// E minor, G major at the end. The idea: two notes, E and G, one for each city. The ear waits for a third, and it never comes.
import { fetchInstruments, hit, type InstrumentName } from "../../packages/engine/sounds/instruments.ts";
import { createBand, readFilm, type Part } from "../../packages/engine/sounds/score.ts";
import { play } from "../../packages/engine/sounds/studio.ts";
import { FLASH_ONE, FLASH_TWO, SCENES } from "./timing.ts";

await fetchInstruments();
const film = readFilm(import.meta.dirname, SCENES);
const { on, starts } = film;
const at = (scene: string) => starts[scene] ?? 0;
const up = on("hiroshima-2", FLASH_ONE.word);
const white = on("nagasaki-3", FLASH_TWO.word);
const T = {
  then: on("train-1", "Then"), nagasaki: on("train-1", "Nagasaki"), city: at("hiroshima"), name: on("hiroshima-1", "Tsutomu"), work: on("hiroshima-1", "work"), clock: on("hiroshima-2", "At"), looks: on("hiroshima-2", "looks"),
  up, light: up + FLASH_ONE.light, wave: up + FLASH_ONE.wave, after: at("after"), lives: on("after-1", "lives"), most: on("after-1", "Most"), next: on("after-2", "The"), train: on("after-2", "train"),
  still: at("nagasaki"), third: on("nagasaki-1", "On"), goes: on("nagasaki-1", "goes"), tells: on("nagasaki-2", "tells"), one: on("nagasaki-2", "one"), boss: on("nagasaki-2", "boss"), doubt: on("nagasaki-2", "doesn't"), talks: on("nagasaki-3", "He's"), when: on("nagasaki-3", "when"),
  white, light2: white + FLASH_TWO.light, wave2: white + FLASH_TWO.wave, again: on("again-1", "Again"), he: on("again-1", "lives"), tens: on("again-1", "Tens"), not: on("again-1", "not"),
  many: at("many"), japan: on("many-1", "Japan"), justOne: on("many-1", "one"), spent: on("many-2", "spent"), world: on("many-2", "world"), weapons: on("many-2", "weapons"),
  two: on("third-1", "Two"), cities: on("third-1", "cities"), never: on("third-1", "never"), last: on("third-1", "third"),
};

const PARTS: Part[] = [
  ["train", 0, -11.5, -5], ["morning", T.city - 0.05, -9, -4], ["quarter past", T.clock - 0.4, -14, -9], ["light", T.light - 0.02, -14, -11], ["wave", T.wave - 0.03, -9, 3],
  ["ash", T.after + 0.1, -12, -6], ["that train", T.next - 0.1, -12.5, -6], ["again morning", T.still - 0.05, -11.5, -5], ["office", T.tells - 0.2, -10, -5], ["not believed", T.talks - 0.05, -8.5, -3],
  ["white", T.light2 - 0.02, -14, -10], ["second wave", T.wave2 - 0.03, -9, 4], ["he lives", T.again - 0.1, -11, -6], ["many", T.many - 0.05, -9.5, -5], ["one", T.justOne - 0.05, -11, -5],
  ["asking", T.spent - 0.1, -8.5, -3], ["two cities", T.two - 0.05, -10, -6], ["end", T.last + 0.3, -9, 2],
];
const { note, drum, tom, strings, pulse, shiver, roll, backwards, slam, finish } = createBand(film, PARTS);

/** The motif. The second note is left open. */
const motif = (first: number, second: number, name: InstrumentName, level: number, { octave = 0, seconds = 2.4, attack = 0 } = {}) => {
  note(name, 64 + octave, first, seconds, level, { attack, release: 1.6, pan: -0.15 });
  note(name, 67 + octave, second, seconds, level, { attack, release: 1.8, pan: 0.15 });
};
/** The walking theme: plucked strings, one step after the other, with a small tune on top. Both mornings use it. */
const walk = (from: number, to: number, chords: readonly (readonly number[])[], level: number, thin = false) => {
  const beats = Math.round((to - from) / 0.29);
  const step = (to - from) / beats;
  for (let i = 0; i < beats; i++) {
    const now = from + i * step;
    const [root = 40, ...upper] = chords[Math.min(chords.length - 1, Math.floor((i / beats) * chords.length))] ?? [];
    if (i % 4 === 0) note("cellos", root + 12, now, 0.6, level * 1.25, { pan: -0.2, release: 0.5 });
    if (i % 4 === 2 && !thin) note("cellos", root + 19, now, 0.5, level * 0.9, { pan: -0.2, release: 0.5 });
    if (!thin || i % 3 !== 1) note(i % 2 ? "violas" : "violins", upper[[0, 1, 2, 1][i % 4] ?? 0] ?? 64, now, 0.5, level * (i % 2 ? 0.7 : 0.85), { pan: i % 2 ? 0.4 : -0.4, release: 0.4 });
  }
};
const G = [31, 67, 71, 74], Em = [28, 64, 67, 71], C = [36, 64, 67, 72], D = [38, 66, 69, 74], B = [35, 63, 66, 71];

// ---- 1. The train at night ----
motif(0.05, 1.45, "piano", 0.42);
note("piano", 40, 0.05, 3, 0.34, { release: 1.5 });
strings([40, 52, 59], 0.05, T.then - 0.05, 0.13, 0.5, 1);
strings([36, 55, 60, 64], T.then, T.nagasaki - T.then, 0.13, 0.4, 0.8);
pulse(T.then, T.nagasaki, 0.3, () => [52, 59, 64, 59], (k) => 0.14 + 0.08 * k, ["cellos", "violas"]);
// "To Nagasaki": the second city, darker.
[35, 47, 66, 71].forEach((midi) => note("piano", midi, T.nagasaki, 2, 0.24, { release: 1.4 }));
strings([35, 54, 59, 63], T.nagasaki, T.city - T.nagasaki, 0.15, 0.1, 1);

// ---- 2. A bright morning: almost happy ----
walk(T.city, T.clock - 0.45, [G, G, Em, C, D, G], 0.34);
strings([43, 62, 67], T.city, T.name - T.city, 0.07, 0.8, 0.8);
strings([48, 60, 64], T.name, T.clock - T.name, 0.07, 0.8, 1);
([[0.55, 74], [1.13, 71], [1.71, 67], [2.29, 69], [3.45, 71], [4.03, 67], [4.61, 64], [5.77, 66], [6.35, 67]] as const).forEach(([late, midi]) => note("flute", midi + 12, T.city + late, 0.5, 0.20, { pan: 0.2, release: 0.5 }));
// The steps get fewer, and stop on "up".
const slowing = [T.clock, T.clock + 0.45, T.clock + 0.98, T.looks - 0.02, T.up];
slowing.forEach((now, i) => { note("violins", [67, 71, 69, 66, 64][i] ?? 64, now, 1.4, 0.32, { release: 1.3, pan: 0.2 }); if (i % 2 === 0) note("cellos", [43, 0, 38, 0, 40][i] || 40, now, 1.4, 0.32, { release: 1.3 }); });
note("highStrings", 76, T.clock + 0.2, T.light - T.clock, 0.07, { attack: 1.2, release: 1 });

// ---- 3. Light, then nothing, then the wave ----
[83, 88].forEach((midi, i) => note("highStrings", midi, T.light, T.wave - T.light, 0.10, { attack: 0.25, release: 1.2, pan: i ? 0.5 : -0.5 }));
backwards(play("piano", 40, 2, 0.3), T.wave, 0.7, 0.2);
slam(T.wave, 0.8, 28);
tom(T.wave + 0.02, 0.5, 5);
strings([40, 47, 52], T.wave, T.after - T.wave, 0.3, 0.05, 2.2);
note("lowStrings", 41, T.wave + 0.1, 1, 0.16, { attack: 0.3, release: 2, pan: 0.4 });

// ---- 4. Ash: one cello, alone ----
([[0.12, 52, 1.6], [1.75, 55, 1.6]] as const).forEach(([late, midi, seconds]) => note("lowStrings", midi, T.after + late, seconds, 0.34, { attack: 0.35, release: 1.2 }));
note("lowStrings", 54, T.lives - 0.3, T.most - T.lives + 0.3, 0.32, { attack: 0.35, release: 1 });
strings([40, 47], T.lives, T.next - T.lives, 0.17, 0.8, 1.2);
note("lowStrings", 52, T.most, T.next - T.most, 0.32, { attack: 0.35, release: 1.2 });
note("piano", 76, T.most + 0.75, 2.4, 0.20, { pan: 0.3, release: 1.6 });

// ---- 5. That train: the motif again, and the steps begin to come back ----
motif(T.next, T.next + 1.15, "lowStrings", 0.32, { octave: -12, seconds: 1.1, attack: 0.12 });
walk(T.next, T.still, [Em, C], 0.22, true);
motif(T.next + 0.35, T.train, "piano", 0.24, { octave: 12 });

// ---- 6. The same morning, in minor: the same steps, with holes in them ----
walk(T.still, T.tells - 0.05, [Em, Em, C, B], 0.33, true);
strings([40, 59, 64], T.still, T.third - T.still, 0.09, 0.5, 0.8);
strings([36, 60, 64], T.third, T.goes - T.third, 0.10, 0.5, 0.8);
strings([35, 59, 63], T.goes, T.tells - T.goes, 0.11, 0.3, 0.8);
([[0.55, 74], [1.13, 71], [1.71, 67], [2.29, 66], [3.45, 64]] as const).forEach(([late, midi]) => note("clarinet", midi, T.still + late, 0.5, 0.22, { pan: 0.2, release: 0.5 }));

// ---- 7. Not believed: a clockwork that climbs, and never gets an answer ----
const climb: [number, readonly number[], number][] = [[T.tells - 0.05, [64, 67, 71, 67], 40], [T.one, [64, 69, 72, 69], 45], [T.boss, [66, 69, 72, 69], 42], [T.talks, [67, 71, 75, 71], 47]];
climb.forEach(([from, chord, root], i) => {
  const to = climb[i + 1]?.[0] ?? T.white;
  pulse(from, to, 0.2, () => chord, (k) => 0.16 + 0.05 * i + 0.05 * k, i < 2 ? ["cellos"] : ["spiccato", "cellos"]);
  strings([root, ...chord.slice(0, 2)], from, to - from, 0.10 + 0.03 * i, 0.4, 0.5);
  note("piano", root - 12, from, 1.4, 0.24, { release: 0.8 });
});
for (let now = T.talks, i = 0; now < T.white; now += 0.62, i++) { tom(now, 0.22 + 0.04 * i, 4); tom(now + 0.17, 0.14 + 0.03 * i, 2); }
shiver([71, 75, 78], T.when - 0.3, T.light2, 0.30);
roll("softDrum", T.when, T.light2, 0.16);
backwards(hit("cymbal"), T.light2, 0.9, 0.18);

// ---- 8. White. The same tone as the first time, so the ear knows before the eye ----
[83, 88].forEach((midi, i) => note("highStrings", midi, T.light2, T.wave2 - T.light2, 0.10, { attack: 0.12, release: 1.2, pan: i ? 0.5 : -0.5 }));
note("piano", 88, T.light2, 2, 0.12, { release: 1.4 });
backwards(play("piano", 35, 2, 0.3), T.wave2, 0.9, 0.24);
slam(T.wave2, 1, 28);
tom(T.wave2 + 0.02, 0.6, 5);
drum("cymbal", T.wave2 + 0.03, 0.12, -0.3);
strings([40, 47, 52, 55, 59], T.wave2, 1.1, 0.34, 0.04, 2.2);

// ---- 9. Again he lives. The motif, and a rest where a third note could be ----
motif(T.again, T.he, "piano", 0.38, { seconds: 2.2 });
strings([40, 47], T.again + 0.3, T.tens - T.again, 0.13, 0.9, 1.2);
note("lowStrings", 48, T.tens, T.not - T.tens, 0.28, { attack: 0.4, release: 1.2 });
strings([36, 52], T.tens, T.many - T.tens, 0.13, 0.5, 1.4);

// ---- 10. Many: one voice after the other comes in ----
const crowd = [45, 52, 57, 60, 64, 69, 72];
const gather = (T.japan - T.many) / crowd.length;
crowd.forEach((midi, i) => note(midi < 57 ? "lowStrings" : "highStrings", midi, T.many + i * gather, T.japan - T.many - i * gather, 0.15, { attack: 0.5, release: 0.9, pan: -0.6 + 0.2 * i }));
[0, 2, 4, 6].forEach((i) => note("piano", (crowd[i] ?? 60) + 12, T.many + i * gather, 2, 0.17, { release: 1.3, pan: 0.2 }));
strings([38, 57, 62, 66], T.japan, T.justOne - T.japan, 0.14, 0.4, 0.9);
// "Just one": all others are silent, and it is major for the first time since the morning.
[43, 55, 62, 67, 71].forEach((midi, i) => note("piano", midi, T.justOne + i * 0.03, 2.4, 0.24, { release: 1.6 }));
strings([43, 55, 62], T.justOne, T.spent - T.justOne, 0.13, 0.15, 1);

// ---- 11. What he asked: the walk whole again, slower, and a song for the cello over it ----
const asking = [[43, 67, 71, 74], [36, 64, 67, 72], [38, 66, 69, 74]];
const bar = (T.two - 0.05 - T.spent) / asking.length;
asking.forEach(([root = 43, ...upper], i) => {
  const from = T.spent + i * bar;
  strings([root, ...upper], from, bar, 0.14 + 0.02 * i, 0.25, 0.8);
  pulse(from, from + bar, bar / 4, () => upper, () => 0.24, ["violins", "violas"]);
});
([[0, 59, 0.75], [0.25, 62, 0.5], [0.42, 67, 1], [0.75, 66, 0.6], [1, 64, 0], [1, 64, 0.9]] as const).forEach(([part, midi, length]) => { if (length) note("lowStrings", midi, T.spent + part * bar * 2, length * bar, 0.36, { attack: 0.12, release: 0.7, pan: 0.1 }); });
note("lowStrings", 62, T.weapons - 0.1, T.two - T.weapons, 0.32, { attack: 0.2, release: 1.2, pan: 0.1 });

// ---- 12. Two cities. E, G. No third note. Then the light goes home ----
motif(T.two, T.cities, "piano", 0.36, { octave: 12, seconds: 2.6 });
motif(T.two, T.cities, "glock", 0.07, { octave: 24 });
strings([40, 52, 59], T.two, T.last + 0.2 - T.two, 0.09, 0.8, 1.2);
const home = T.last + 0.72;
strings([31, 43, 50, 55, 62, 71], home, 1.1, 0.26, 0.25, 1.3);
[31, 43, 50, 59, 62, 67].forEach((midi, i) => note("piano", midi, home + i * 0.055, 2.6, 0.26, { release: 1.6 }));

finish("score.wav", 1.1);
