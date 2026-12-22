// Writes public/score.wav: the music of this film only, on the recorded instruments of the engine.
// Everything is placed on spoken words, so a new voice moves the music. Run after `voice`: node projects/too-big-to-see/score.ts
// E minor, E major at the end. One tune, B A G E: a toy at the start, a giant in the flood, both at once at the end.
// The level of each part is set against the voice, in the range that small speakers can play. The engine does not lower it again.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fetchInstruments, hit, RATE, type HitName, type InstrumentName } from "../../packages/engine/sounds/instruments.ts";
import { hall, noise, play, wav } from "../../packages/engine/sounds/studio.ts";
import { SCENES } from "./timing.ts";

await fetchInstruments();
const HERE = import.meta.dirname;
interface Clip { file: string; seconds: number; words: { text: string; start: number; end: number }[] }
const clips = (JSON.parse(readFileSync(path.join(HERE, "voice.json"), "utf8")) as { lines: Record<string, Clip> }).lines;

// ---- When everything happens ----
const spoken: { id: string; from: number; to: number; clip: Clip }[] = [];
const starts: Record<string, number> = {};
let sceneStart = 0;
for (const scene of SCENES) {
  starts[scene.id] = sceneStart;
  let end = 0;
  scene.narration.forEach((line, i) => {
    const id = `${scene.id}-${i + 1}`;
    const clip = clips[id];
    if (!clip) throw new Error(`No voice for ${id}. Run: voice too-big-to-see`);
    const from = line.at ?? end + (line.pause ?? 0);
    end = from + clip.seconds;
    spoken.push({ id, from: sceneStart + from, to: sceneStart + end, clip });
  });
  sceneStart += scene.seconds;
}
const SECONDS = sceneStart;
/** The second at which a word of a line is spoken. */
const on = (id: string, word: string): number => {
  const line = spoken.find((entry) => entry.id === id);
  const found = line?.clip.words.find(({ text }) => text.replace(/[^\w-]/g, "").toLowerCase() === word.toLowerCase());
  if (!line || !found) throw new Error(`"${word}" is not in ${id}`);
  return line.from + found.start;
};
const T = {
  truck: on("sand-1", "truck"), ripples: on("sand-2", "ripples"), storey: on("sand-2", "four-storey"), ground: on("sand-3", "ground"), hills: on("sand-3", "hills"), water: on("sand-4", "water"),
  ice: starts["dam"] ?? 0, behind: on("dam-2", "Behind"), but: on("dam-3", "But"), foot: on("dam-3", "floats") + 0.62, lifted: on("dam-4", "lifted"), wall: on("dam-4", "lifted") + 0.98, and: on("dam-5", "And"),
  bare: on("dam-5", "days") + 0.4, again: starts["again"] ?? 0, broke: on("again-1", "broke"), dozens: on("again-1", "Dozens"), times: on("again-1", "times"),
  page: starts["proof"] ?? 0, geologist: on("proof-1", "geologist"), giant: on("proof-1", "giant"), experts: on("proof-2", "experts"), decades: on("proof-2", "decades"), what: on("proof-3", "What"),
  photographs: on("proof-3", "Photographs"), from: on("proof-3", "from"), air: on("proof-3", "air"), proof: on("proof-4", "proof"), along: on("proof-4", "along"), just: on("proof-4", "just"), see: on("proof-4", "see"),
};
/** The ice bursts a third of a second after the cracks begin to run. */
const BREAK = T.wall + 0.36;

/**
 * Where a part begins, and how loud its music is against the voice: while someone speaks, and while nobody does.
 * A note keeps the level of the part it begins in, so it rings on into the next one. Nothing is ever turned off from one moment to the next.
 */
const PARTS: [name: string, from: number, under: number, free: number][] = [
  ["trick", 0, -9, -6], ["fall", T.truck - 0.05, -9.5, -2], ["hills", T.ground - 0.35, -11, -7], ["water rises", T.water - 0.03, -9, -1],
  ["ice", T.water + 1.9, -9.5, -4], ["lake", T.behind - 0.03, -10.5, -2], ["it stops", T.but + 0.01, -12, -8], ["it lifts", T.lifted - 0.05, -13, -1],
  ["break", BREAK - 0.03, -8.5, 5], ["what it left", T.bare + 0.03, -8, -2],
  ["again", T.again - 0.02, -9.5, -4], ["layers", T.dozens - 0.03, -7.5, 1], ["argument", T.page + 0.1, -9, -5],
  ["experts", T.experts - 0.1, -13, -8], ["what helped", T.what - 0.05, -10.5, -5], ["photographs", T.photographs - 0.05, -9.5, -3], ["all along", T.proof - 0.05, -10, -3], ["home", T.see - 0.05, -9, 0],
];

// ---- Instruments ----
const length = Math.round((SECONDS + 1) * RATE);
/** One pair of channels for each part. */
const buses = PARTS.map(() => [new Float32Array(length), new Float32Array(length)] as const);
const human = noise(817);
const put = (samples: Float32Array, at: number, level: number, pan = 0, attack = 0) => {
  const sides = buses[Math.max(0, PARTS.findLastIndex(([, from]) => at >= from))] ?? [];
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

const Em = [64, 71, 76, 79], C = [64, 67, 72, 79], G = [62, 67, 71, 79], D = [62, 66, 69, 78], Am = [64, 69, 72, 76], B = [63, 66, 71, 78], E = [64, 68, 71, 76];

// ---- 1. The trick: small, light, a little too sweet ----
const tune = (at: number, step: number, notes: readonly number[], name: InstrumentName, level: number, seconds = 1.6) => notes.forEach((midi, i) => note(name, midi, at + i * step, i === notes.length - 1 ? seconds * 1.6 : seconds, level, { pan: 0.12, release: 1 }));
tune(0.02, 0.34, [83, 81, 79, 76], "piano", 0.42);
tune(0.02, 0.34, [95, 93, 91, 88], "glock", 0.10);
tune(1.66, 0.34, [83, 81, 79], "piano", 0.42);
pulse(0.02, T.truck, 0.34, () => [64, 67, 71, 67], () => 0.24, ["violins", "violas"]);
strings([64, 71], 0.1, T.truck - 0.1, 0.07, 0.8, 0.9);

// ---- 2. The truck: the floor drops away, and it moves ----
backwards(hit("cymbal"), T.truck, 0.8, 0.16);
slam(T.truck, 0.55);
const fallen = T.ground - 0.35;
const third = (fallen - T.truck) / 3;
const falling = (at: number) => (at < T.truck + third ? Em : at < T.truck + 2 * third ? C : D);
pulse(T.truck, fallen, 0.17, falling, (k) => 0.20 + 0.16 * k, ["spiccato", "violas"]);
[[40, 59, 67, 71], [36, 60, 67, 76], [38, 62, 66, 78]].forEach((notes, i) => strings(notes, T.truck + i * third, third, 0.15 + 0.03 * i, 0.3));
([[0.5, 71], [1.2, 69], [1.9, 67], [2.6, 64]] as const).forEach(([late, midi]) => { note("piano", midi, T.truck + late, 2, 0.36, { pan: 0.1 }); note("piano", midi + 12, T.truck + late, 2, 0.22, { pan: 0.2 }); });
slam(T.storey, 0.42, 26);
for (let i = 0; i < 6; i++) tom(T.storey + 0.34 + i * 0.17, 0.14 + i * 0.02, 12 + (i % 2) * 3, i % 2 ? 0.4 : -0.4);

// ---- 3. Only hills: the movement is gone ----
strings([52, 59, 66], fallen, T.water - fallen, 0.10, 0.4, 0.8);
tune(T.ground, 0.62, [78, 76, 71], "piano", 0.34, 1.8);
// The question. Water climbs over the lens, and the music with it.
const under = T.water + 1.93;
pulse(T.water, under, 0.2, () => [64, 66, 71, 74], (k) => 0.05 + 0.34 * k, ["violas", "violins"]);
shiver([64, 71], T.water + 0.4, under, 0.22);
backwards(play("piano", 64, 2, 0.3), under, 1.9, 0.4, -0.4);
backwards(play("piano", 71, 2, 0.3), under, 1.9, 0.4, 0.4);
slam(under, 0.40);

// ---- 4. The ice: wide and cold ----
const half = (T.behind - under) / 2;
[[40, 59, 64, 71, 78], [36, 60, 64, 71, 76]].forEach((notes, i) => strings(notes, under + i * half, half, 0.16, 0.5));
pulse(T.ice, T.behind, 0.34, (at) => (at < under + half ? [76, 83, 78, 71] : [76, 79, 84, 71]), () => 0.16, ["glock"]);
pulse(T.ice, T.behind, 0.34, (at) => (at < under + half ? [64, 71, 66, 71] : [64, 67, 72, 67]), (k) => 0.20 + 0.1 * k, ["violins", "cellos"]);
tune(T.ice + 0.5, 0.75, [71, 69, 67, 64], "highStrings", 0.16, 0.8);

// ---- 5. The lake: it climbs a step with every stretch of water, and gets faster ----
const steps = [Em, D, G, Am, B];
const rise = (T.but - T.behind) / steps.length;
const lakeAt = (at: number) => steps[Math.min(4, Math.floor((at - T.behind) / rise))] ?? Em;
pulse(T.behind, T.but, 0.17, lakeAt, (k) => 0.20 + 0.32 * k, ["spiccato", "cellos"]);
pulse(T.behind + 2 * rise, T.but, 0.085, (at) => lakeAt(at).map((midi) => midi + 12), (k) => 0.06 + 0.22 * k);
steps.forEach((notes, i) => {
  const at = T.behind + i * rise;
  strings([(notes[0] ?? 64) - 24 + ([0, 0, 5, 5, 8][i] ?? 0), ...notes], at, rise, 0.13 + 0.045 * i, 0.1, i === steps.length - 1 ? 0.8 : 0.4);
  drum("softDrum", at, 0.3 + 0.1 * i);
  tom(at + rise / 2, 0.16 + 0.07 * i, 7);
  note("tuba", 40 + ([0, -2, 3, 5, 7][i] ?? 0), at, 0.4, 0.18 + 0.07 * i, { release: 0.2 });
});
roll("softSnare", T.but - 1.1, T.but, 0.20);
// The climb arrives: one soft blow on "But", which is left to ring.
drum("softDrum", T.but, 0.4);
[40, 52, 59].forEach((midi) => note("piano", midi, T.but, 1.6, 0.24, { release: 1.8 }));

// ---- 6. "But ice floats": it dies away. A heart, and low bows that begin to shake ----
note("lowStrings", 40, T.but + 0.02, T.lifted - T.but, 0.16, { attack: 0.3 });
note("lowStrings", 41, T.foot, T.lifted - T.foot, 0.15, { attack: 0.6, pan: 0.3 });
for (let at = T.but + 0.05; at < T.lifted; at += 0.86) { tom(at, 0.34, 5); tom(at + 0.2, 0.22, 3); }
note("piano", 64, T.foot, 2, 0.16, { pan: -0.3 });
note("piano", 65, T.foot + 0.02, 2, 0.13, { pan: 0.3 });
// "Lifted": from here it can only go one way.
slam(T.lifted, 0.34, 29);
shiver([52, 59, 60, 64], T.lifted + 0.1, BREAK, 0.42);
shiver([71, 72, 76], T.lifted + 0.45, BREAK, 0.30);
roll("softSnare", T.lifted + 0.2, BREAK, 0.36);
// It peaks exactly on the break, never before it.
backwards(hit("cymbal"), BREAK, 1.1, 0.5);

// ---- 7. The break. The bows and the drums run straight into it ----
slam(BREAK, 1.3);
drum("cymbal", BREAK, 0.55, -0.3);
drum("cymbal", BREAK + 0.02, 0.4, 0.4);
drum("snare", BREAK, 0.5);
const flood = T.bare - BREAK;
const BEAT = flood / Math.round(flood / 0.46);
const floodChords = [[40, 59, 64, 67, 71, 76], [36, 60, 64, 67, 72, 76], [43, 59, 62, 67, 71, 79], [38, 57, 62, 66, 74, 78]];
const beats = Math.round(flood / BEAT);
for (let i = 0; i < beats; i++) {
  const at = BREAK + i * BEAT;
  const [root = 40, ...upper] = floodChords[Math.floor((i / beats) * 4)] ?? [];
  if (i % 2 === 0) { drum("bigDrum", at, 0.75); tom(at, 0.5, 9); } else { drum("snare", at, 0.34, 0.1); tom(at, 0.45, 12, -0.2); }
  [0.25, 0.5, 0.75].forEach((part, k) => tom(at + part * BEAT, 0.30, [14, 7, 11][k] ?? 9, [0.5, -0.5, 0.3][k]));
  // Short brass and low bows on every beat.
  [root, root + 12].forEach((midi) => { note("tuba", midi, at, 0.3, 0.5, { release: 0.12 }); note("lowStrings", midi, at, BEAT * 0.8, 0.36, { attack: 0.02, release: 0.15 }); });
  note("bassoon", root + 12, at + BEAT / 2, 0.25, 0.34, { release: 0.1, pan: -0.3 });
  for (let k = 0; k < 4; k++) upper.slice(0, 2).forEach((_, v) => note("spiccato", (upper[(k + v * 2 + i) % upper.length] ?? 64) + 12 * v, at + (k * BEAT) / 4, 0.12, k ? 0.27 : 0.4, { pan: v ? 0.6 : -0.6, release: 0.06 }));
}
// The giant tune over it: B, A, G, E, three octaves deep.
[71, 69, 67, 64].forEach((midi, i) => {
  const at = BREAK + (flood * i) / 4;
  [midi - 12, midi, midi + 12].forEach((pitch, v) => note(pitch < 60 ? "lowStrings" : "highStrings", pitch, at, flood / 4, 0.55, { attack: 0.03, release: 0.5, pan: [0.3, -0.2, -0.5][v] ?? 0 }));
  strings((floodChords[i] ?? []).slice(1), at, flood / 4, 0.22, 0.05, i === 3 ? 1.6 : 0.6);
  if (i) { drum("cymbal", at, 0.3, i % 2 ? 0.4 : -0.4); slam(at, 0.6, [28, 36, 31, 26][i] ?? 28); }
});
// The water runs off: one last blow, and what it leaves behind.
slam(T.bare + 0.05, 0.7);
strings([40, 55, 59, 64, 71], T.bare + 0.04, T.again - T.bare, 0.22, 0.05, 1.4);
drum("cymbal", T.bare + 0.04, 0.3, 0.2);
pulse(T.bare, T.again, 0.23, () => [64, 71, 67, 71], (k) => 0.26 * (1 - 0.6 * k), ["spiccato"]);
tune(T.bare + 0.35, 0.36, [83, 81, 79, 76], "piano", 0.40);

// ---- 8. Again, and again, and again ----
const quick = (at: number) => (at < T.broke ? Em : at < T.dozens ? C : at < T.times ? Am : B);
pulse(T.again + 0.15, T.broke, 0.2, quick, (k) => 0.24 + 0.1 * k, ["spiccato", "cellos"]);
pulse(T.broke, T.dozens, 0.15, quick, () => 0.34, ["spiccato", "cellos"]);
strings([40, 59, 67], T.again, T.broke - T.again, 0.13, 0.3, 0.2);
strings([36, 60, 67, 72], T.broke, T.dozens - T.broke, 0.18, 0.05, 0.2);
slam(T.broke, 0.5, 24);
// The stripes of the picture (see layerHits in Again.tsx): each one is a blow.
const layers = [on("again-1", "again"), T.dozens, T.times, T.times + 0.36, T.times + 0.62, T.times + 0.82];
for (let gap = 0.14; layers.length < 40; gap = Math.max(0.0145, gap * 0.78)) layers.push((layers.at(-1) ?? 0) + gap);
const CUT = Math.max(layers.at(-1) ?? 0, T.page - 0.22);
const ladder = [40, 42, 43, 45, 47, 48, 50, 51, 52, 54, 55, 57, 59, 60, 62, 63, 64, 66, 67, 69];
const blows = [...layers.slice(0, 6)];
for (let gap = 0.15; (blows.at(-1) ?? 0) + gap < CUT; gap = Math.max(0.062, gap * 0.88)) blows.push((blows.at(-1) ?? 0) + gap);
blows.forEach((at, i) => {
  const midi = ladder[Math.min(ladder.length - 1, i)] ?? 64;
  const loud = 0.5 + 0.6 * (i / blows.length);
  if (i < 7 || i % 2 === 0) drum("bigDrum", at, 0.45 * loud);
  tom(at, 0.5 * loud, 5 + Math.min(12, i), i % 2 ? 0.4 : -0.4);
  note("lowStrings", midi, at, 0.14, 0.4 * loud, { attack: 0.01, release: 0.06 });
  note("spiccato", midi + 24, at, 0.14, 0.5 * loud, { pan: 0.4, release: 0.05 });
  note("spiccato", midi + 31, at, 0.14, 0.4 * loud, { pan: -0.4, release: 0.05 });
  note("tuba", midi, at, 0.14, 0.32 * loud, { release: 0.05 });
});
strings([59, 63, 66, 71, 78], T.times, CUT - T.times, 0.22, CUT - T.times, 1.3);
roll("softSnare", T.times, CUT, 0.3);
// It lands on the page that falls, and rings on under the first words.
slam(CUT, 0.7);
drum("cymbal", CUT, 0.3, -0.2);
[59, 64, 71].forEach((midi) => note("piano", midi, CUT, 1.4, 0.3, { release: 1.6 }));

// ---- 9. The argument: dry and sly. The tune tries to begin, and gives up, twice ----
const sly = T.page + 0.12;
const riff = [52, 59, 64, 59, 55, 59, 63, 59];
const STEP = 0.21;
const talk = Math.round((T.photographs - 0.3 - sly) / STEP);
for (let i = 0; i < talk; i++) {
  const at = sly + i * STEP;
  note("cellos", riff[i % 8] ?? 52, at, 0.25, i % 4 ? 0.26 : 0.40, { pan: -0.35, release: 0.1 });
  if (i % 2) note("violas", (riff[(i + 2) % 8] ?? 59) + 12, at, 0.2, 0.26, { pan: 0.4, release: 0.1 });
  if (i % 8 === 0) note("bassoon", 40, at, 0.3, 0.36, { pan: -0.1, release: 0.1 });
  if (i % 8 === 5) note("clarinet", i % 16 === 5 ? 71 : 70, at, 0.2, 0.28, { pan: 0.25, release: 0.1 });
}
tune(T.geologist, 0.42, [83, 81], "piano", 0.40, 1);
slam(T.giant, 0.16);
// The map: a run that follows the water to the sea.
[64, 67, 71, 74, 76, 79, 76, 74, 71, 67, 64, 59].forEach((midi, i) => note("spiccato", midi, T.giant + 0.2 + i * 0.14, 0.2, 0.26 + i * 0.012, { pan: 0.5 - i * 0.09, release: 0.1 }));
strings([40, 59, 64, 67], T.giant, 2.2, 0.13, 0.2, 0.4);
// Every paper that falls on it is a door that shuts.
[T.experts, T.decades, T.decades + 0.22, T.decades + 0.44].forEach((at, i) => { const midi = [40, 43, 42, 39][i] ?? 40; note("piano", midi, at, 1.2, 0.26, { release: 0.5 }); note("piano", midi + 12, at, 1.2, 0.22, { release: 0.5 }); });
tune(T.decades - 0.5, 0.3, [83, 81], "piano", 0.36, 1);
strings([51, 59, 66], T.what, T.photographs - T.what, 0.12, 0.6, 0.9);

// ---- 10. The photographs: each one lets in more light ----
([[T.photographs, [36, 55, 64, 67], T.from], [T.from, [38, 57, 66, 69], T.air], [T.air, [43, 59, 67, 71, 74], T.proof]] as const).forEach(([at, notes, to], i) => {
  strings(notes, at, to - at, 0.17 + 0.03 * i, 0.05, 0.4);
  notes.forEach((midi) => note("piano", midi + 12, at, 1.6, 0.26, { release: 0.8 }));
  note("glock", (notes.at(-1) ?? 71) + 12, at, 1.5, 0.12);
  drum("softDrum", at, 0.3);
});

// ---- 11. All along: the small tune and the giant tune were the same ----
const last = (T.see - T.proof) / 3;
[71, 69, 67].forEach((midi, i) => {
  const at = T.proof + i * last;
  note("lowStrings", midi - 12, at, last, 0.36, { pan: 0.2, attack: 0.08, release: 0.4 });
  note("highStrings", midi, at, last, 0.28, { pan: -0.2, attack: 0.08, release: 0.4 });
  strings([[40, 59, 64], [36, 60, 64], [38, 59, 66]][i] ?? [], at, last, 0.13, 0.2, 0.4);
});
pulse(T.proof, T.see, 0.23, (at) => (at < T.proof + last ? Em : at < T.proof + 2 * last ? C : D), (k) => 0.18 + 0.14 * k, ["spiccato", "violins"]);
tune(T.proof, last / 2, [83, 81, 79, 76, 78, 80], "piano", 0.36, 1);
backwards(hit("cymbal"), T.see, 0.9, 0.22);

// ---- 12. Home, in major, and left to ring ----
slam(T.see, 0.5);
drum("cymbal", T.see, 0.18, 0.3);
strings([40, 52, 59, 64, 68, 76], T.see, 2.3, 0.30, 0.06, 1.6);
note("highStrings", 80, T.see + 0.6, 1.8, 0.2, { attack: 0.4, release: 1.4, pan: -0.3 });
([[0.5, 83], [0.84, 81], [1.18, 80], [1.52, 76]] as const).forEach(([late, midi]) => { note("piano", midi, T.see + late, 2.6, 0.40, { pan: 0.1, release: 1.6 }); note("glock", midi + 12, T.see + late, 2, 0.08, { pan: 0.3 }); });
E.forEach((midi, i) => note("piano", midi, T.see + 2.0 + i * 0.05, 2.6, 0.24, { release: 1.8 }));

// ---- The mix ----
/** First-order filters, run twice. */
const lowpass = (x: Float32Array, hz: number) => { const a = 1 - Math.exp((-2 * Math.PI * hz) / RATE); let [p, q] = [0, 0]; return x.map((v) => { p += a * (v - p); q += a * (p - q); return q; }); };
const highpass = (x: Float32Array, hz: number) => { const a = 1 - Math.exp((-2 * Math.PI * hz) / RATE); let [p, q] = [0, 0]; return x.map((v) => { p += a * (v - p); const one = v - p; q += a * (one - q); return one - q; }); };
/** What a phone can play. Levels are compared here: deep notes look loud on a meter and are not heard. */
const audible = (x: Float32Array) => lowpass(highpass(x, 170), 7000);
const power = (channels: Float32Array[], from: number, to: number) => {
  let sum = 0;
  const [a, b] = [Math.max(0, Math.round(from * RATE)), Math.min(length, Math.round(to * RATE))];
  for (const x of channels) for (let i = a; i < b; i++) sum += (x[i] ?? 0) ** 2;
  return sum / Math.max(1, (b - a) * channels.length);
};
const decibels = (p: number) => 10 * Math.log10(p + 1e-12);
const decode = (file: string) => { const raw = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 2 ** 28 }); return new Float32Array(Uint8Array.from(raw).buffer); };
const voice = new Float32Array(length);
for (const { from, clip } of spoken) decode(path.join(HERE, "public", clip.file)).forEach((v, i) => { const k = Math.round(from * RATE) + i; if (k < length) voice[k] = v; });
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
  const [, from, under, free] = PARTS[p] ?? ["", 0, -9, -4];
  const base = decibels(power(bus.map(audible), from, PARTS[p + 1]?.[1] ?? SECONDS - 1));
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
const outro = SECONDS * RATE;
// Soft clipping: catches single blows and gives the deep ones overtones that a phone can play.
const LIMIT = 0.92;
const finished = mixed.map((x) => x.map((v, i) => LIMIT * Math.tanh(v / LIMIT) * Math.max(0, Math.min(1, (outro - i) / (1.6 * RATE))) ** 1.5));
wav(path.join(HERE, "public/score.wav"), finished.map((x) => x.slice(0, Math.round(outro))), RATE);

const result = finished.map(audible);
console.log(`voice ${VOICE.toFixed(1)} dB, film ${SECONDS.toFixed(2)} s. Music against the voice, in what a phone can play:`);
PARTS.forEach(([name, from], i) => {
  const to = PARTS[i + 1]?.[1] ?? SECONDS;
  const split = (speaking: boolean) => { let [sum, n] = [0, 0]; for (let k = Math.round(from * RATE); k < Math.min(length, Math.round(to * RATE)); k++) if (((ducking[k] ?? 0) > 0.95) === speaking) { sum += ((result[0]?.[k] ?? 0) ** 2 + (result[1]?.[k] ?? 0) ** 2) / 2; n++; } return n < RATE * 0.1 ? "    -" : (decibels(sum / n) - VOICE).toFixed(1).padStart(5); };
  console.log(`${from.toFixed(2).padStart(6)}  ${name.padEnd(13)} under the voice ${split(true)}   alone ${split(false)}`);
});
