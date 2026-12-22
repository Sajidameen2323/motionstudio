// Writes public/score.wav: music for this film only, on the recorded instruments of the engine.
// Every time comes from the spoken words. Run after `ms voice`: node projects/two-hours/score.ts
// | part | the music |  shore: one high note, waiting | quake: a hit | crossing: a pulse that quickens | rising: climbs, then nearly stops
// | landfall: builds to the wave, then single notes | loss: one held chord | today: warm, and comes to rest
import path from "node:path";
import { readFileSync } from "node:fs";
import { fetchInstruments, hit, RATE, type HitName, type InstrumentName } from "../../packages/engine/sounds/instruments.ts";
import { hall, noise, play, wav } from "../../packages/engine/sounds/studio.ts";

await fetchInstruments();
interface Line { seconds: number; words: { text: string; start: number }[] }
const { lines } = JSON.parse(readFileSync(path.join(import.meta.dirname, "voice.json"), "utf8")) as { lines: Record<string, Line> };
/** Start of each scene, and of each line in it, as in video.ts. */
const PLAN: [scene: string, starts: number, lines: number[]][] = [["shore", 0, [0.5, 0.5]], ["quake", 7, [0.4]], ["crossing", 17.6, [0.3, 0.4, 0.3]], ["rising", 30.8, [0.3, 0.4]], ["landfall", 40.2, [0.5, 2.6]], ["loss", 50.6, [0.6]], ["today", 58.2, [0.5, 0.4, 0.3, 0.3, 0.5, 0.5]]];
const said = (id: string, word: string) => {
  const [scene, n] = id.split("-") as [string, string];
  const plan = PLAN.find(([name]) => name === scene);
  if (!plan) throw new Error(id);
  let at = plan[1];
  for (let i = 0; i < Number(n); i++) at += (plan[2][i] ?? 0) + (i > 0 ? (lines[`${scene}-${i}`]?.seconds ?? 0) : 0);
  const found = lines[id]?.words.find((w) => w.text.toLowerCase().startsWith(word));
  if (!found) throw new Error(`${id}: ${word}`);
  return at + found.start;
};
const END = 77.7, length = Math.round(END * RATE);
const sides = [new Float32Array(length), new Float32Array(length)] as const, human = noise(2612);
const put = (samples: Float32Array, at: number, level: number, pan = 0, attack = 0) => {
  const start = Math.round((at + (human() + 1) * 0.004) * RATE), loud = level * (1 + human() * 0.07);
  const gains = [Math.cos(((pan + 1) * Math.PI) / 4) * loud, Math.sin(((pan + 1) * Math.PI) / 4) * loud];
  sides.forEach((side, s) => { for (let i = Math.max(0, -start); i < samples.length && start + i < length; i++) side[start + i] = (side[start + i] ?? 0) + (samples[i] ?? 0) * (attack > 0 ? Math.min(1, i / (attack * RATE)) : 1) * (gains[s] ?? 0); });
};
const note = (name: InstrumentName, midi: number, at: number, seconds: number, level: number, { pan = 0, attack = 0, release = 0.8 } = {}) => put(play(name, midi, seconds, release), at, level, pan, attack);
const drum = (name: HitName, at: number, level: number, pan = 0) => put(hit(name), at, level, pan);
const strings = (notes: number[], at: number, seconds: number, level: number, attack = 0.8, release = 1.2) =>
  notes.forEach((midi, i) => note(midi < 60 ? "lowStrings" : "highStrings", midi, at, seconds, i === 0 ? level * 2 : level, { pan: i === 0 ? 0.2 : -0.5 + i * 0.3, attack, release }));
const piano = (tune: [at: number, midi: number][], level: number) => tune.forEach(([at, midi]) => note("piano", midi, at, 2.4, level, { pan: 0.1, release: 1.4 }));
const swell = (at: number, notes: number[], seconds: number, level: number) => notes.forEach((midi, i) => {
  const samples = play("piano", midi, seconds, 0.3).toReversed().map((v, k, all) => v * Math.min(1, k / (0.3 * all.length), (all.length - k) / (0.02 * RATE)));
  put(samples, at - samples.length / RATE, level, i % 2 ? 0.5 : -0.5);
});
const low = (at: number, level: number) => { note("piano", 26, at, 3.5, level, { release: 1.5 }); note("piano", 38, at, 3.5, level * 0.8, { release: 1.5 }); };
/** Short bowed notes, one after the other. */
const pulse = (from: number, to: number, every: number, notes: number[], level: (k: number) => number) => {
  for (let i = 0, at = from; at < to - 0.03; i++, at += every) { const k = (at - from) / (to - from); note("spiccato", notes[i % notes.length] ?? 74, at, 0.3, level(k) * (i % 4 ? 0.7 : 1), { pan: i % 2 ? 0.35 : -0.2, release: 0.12 }); if (i % 4 === 0) note("cellos", (notes[0] ?? 62) - 12, at, 0.5, level(k) * 1.2, { pan: -0.25, release: 0.15 }); }
};

// 1. Waiting. The tune of the film: A, F, E.
strings([57, 69, 81], 0, 6.4, 0.08, 0.12, 1.2);
piano([[0.03, 74], [said("shore-1", "two"), 81], [said("shore-1", "away") + 0.35, 77], [said("shore-2", "no"), 76], [5.6, 69]], 0.3);
[1.35, 2.35, 3.35, 4.35, 5.35, 6.1].forEach((at) => note("violas", 62, at, 0.5, 0.15, { pan: 0.3 }));
swell(7, [50, 57, 62], 1.2, 0.14);

// 2. The quake.
const lifts = said("quake-1", "lifts");
strings([38, 57, 62, 65], 7, 3.4, 0.12, 0.4); strings([34, 58, 62, 65], 10.2, lifts - 10.3, 0.13, 0.5, 0.3);
pulse(8, lifts - 0.1, 0.5, [62, 65, 69, 65], (k) => 0.09 + 0.07 * k);
swell(lifts, [38, 45, 50, 57], 1.3, 0.16);
low(lifts, 0.62); drum("bigDrum", lifts, 0.62); drum("cymbal", lifts, 0.12, -0.3);
strings([38, 50, 57, 61], lifts + 0.05, 17.4 - lifts, 0.17, 0.1, 0.8);
piano([[lifts + 1.0, 69], [lifts + 1.7, 65]], 0.28);

// 3. The wave crosses the ocean. The pulse gets quicker as the clock runs down.
const ship = said("crossing-3", "ship") - 0.35;
([[[38, 57, 62, 65], 17.6, 74], [[34, 58, 62, 65], 20.8, 77], [[41, 57, 60, 65], 24, 81]] as [number[], number, number][]).forEach(([notes, at, top], i, all) => {
  const to = all[i + 1]?.[1] ?? ship; strings(notes, at, to - at, 0.1, 0.4, 0.5); note("highStrings", top, at, to - at, 0.12, { pan: -0.3, attack: 0.5, release: 0.5 });
  pulse(at, to, [0.4, 0.3, 0.25][i] ?? 0.3, notes.slice(1).map((n) => n + 12), (k) => 0.1 + 0.02 * i + 0.02 * k);
});
strings([36, 55, 60, 64], ship, 30.7 - ship, 0.12, 0.3, 0.6); pulse(ship, 30.8, 0.5, [72, 76, 79, 76], () => 0.09);
piano([[ship + 0.05, 79], [ship + 1.3, 76], [ship + 2.4, 72]], 0.26);

// 4. It climbs, and then almost stops.
const piles = said("rising-1", "piles"), ten = said("rising-2", "ten");
strings([38, 57, 62], 30.8, piles - 30.8, 0.11, 0.3, 0.4); pulse(30.8, piles, 0.4, [62, 69, 74, 69], (k) => 0.11 - 0.02 * k);
[62, 65, 69, 74, 77].forEach((midi, i, all) => { const at = piles + ((ten - piles) * i) / all.length; strings([38, midi, midi + 7], at, ten - at, 0.075, 0.3, 0.25); });
pulse(piles, ten, 0.2, [62, 65, 69, 74, 77, 81], (k) => 0.09 + 0.12 * k);
for (let i = 0; i < 8; i++) drum("bigDrum", piles + ((ten - piles) * i) / 8, 0.07 + 0.025 * i);
low(ten + 0.02, 0.5); drum("bigDrum", ten + 0.02, 0.36); piano([[ten + 0.03, 86], [ten + 0.03, 74]], 0.3);
strings([50, 81], ten + 0.1, 40.1 - ten, 0.07, 0.2, 0.8);

// 5. The sea comes in. One climax, then single notes.
const HIT = 45.25;
for (let i = 0, at = 40.25; at < HIT - 0.2; i++, at += 1.0 - 0.09 * i) { drum("bigDrum", at, 0.15 + 0.035 * i); drum("softDrum", at + 0.22, 0.09 + 0.02 * i); if (i > 9) break; }
strings([38, 57, 62], 40.2, 2.6, 0.09, 0.8, 0.4); strings([38, 58, 62, 67], 42.6, 1.5, 0.12, 0.4, 0.3); strings([38, 61, 64, 70, 76], 44, HIT - 44, 0.15, 0.4, 0.2);
pulse(41.8, HIT, 0.17, [62, 63, 69, 70, 74], (k) => 0.04 + 0.17 * k);
swell(HIT, [38, 50, 57, 62, 69], 1.8, 0.2);
low(HIT, 0.75); drum("bigDrum", HIT, 0.75); drum("bigDrum", HIT + 0.1, 0.4, 0.4); drum("cymbal", HIT, 0.2, -0.3);
strings([38, 50, 57, 62], HIT, 1.0, 0.16, 0.05, 1.6);
strings([57, 69], 46.4, 3.8, 0.08, 0.9, 1.0);
piano([[46.5, 77], [47.6, 76], [48.9, 69]], 0.28);

// 6. One held chord, left alone.
strings([34, 53, 58, 62, 65], 50.6, 3.9, 0.13, 0.7, 1.4); strings([41, 53, 57, 60, 69], 54.5, 3.5, 0.13, 0.9, 1.2);
piano([[50.65, 81], [53, 77], [55.8, 76], [56.8, 72]], 0.28);

// 7. Today. Warm, a little watchful at the signs, then open.
const quake = said("today-2", "strong"), drains = said("today-3", "suddenly"), roar = said("today-4", "roar"), wait = said("today-5", "don't"), last = said("today-6", "this"), hours = said("today-6", "enough");
strings([41, 57, 60, 65], 58.2, quake - 58.2, 0.12, 0.5, 0.6);
[65, 69, 72, 77, 72, 69, 65, 69, 72, 76, 72, 69].forEach((midi, i) => note("piano", midi, 58.25 + i * 0.5, 1.6, 0.2, { pan: -0.2, release: 1 }));
([[[38, 57, 62, 65], quake, 69], [[34, 58, 62, 65], drains - 0.4, 70], [[33, 57, 61, 64], roar - 0.1, 73]] as [number[], number, number][]).forEach(([notes, at, top], i, all) => {
  const to = all[i + 1]?.[1] ?? wait; strings(notes, at, to - at, 0.11, 0.25, 0.5); note("piano", top, at, 2, 0.32, { release: 1 }); drum("softDrum", at, 0.3); pulse(at, to, 0.3, notes.slice(1).map((n) => n + 12), () => 0.08);
});
low(wait, 0.4); drum("softDrum", wait, 0.42);
strings([38, 57, 62, 66, 69], wait, last - wait, 0.15, 0.15, 0.7);
[62, 66, 69, 74, 78, 81].forEach((midi, i) => note("piano", midi, wait + i * 0.3, 1.8, 0.24, { pan: 0.2 - i * 0.08, release: 1 }));
strings([43, 59, 62, 67, 71], last - 0.2, hours - last + 0.1, 0.15, 0.3, 0.7); piano([[last, 79], [last + 0.75, 78], [last + 1.4, 74]], 0.28);
low(hours, 0.46); drum("softDrum", hours, 0.4);
strings([38, 50, 57, 62, 66], hours, 2.9, 0.16, 0.2, 1.5); piano([[hours + 0.75, 81], [hours + 1.4, 78], [hours + 2.1, 74]], 0.28);

const wet = sides.map((side, i) => hall(side, i * 23));
const mixed = sides.map((side, i) => side.map((v, k) => v + 0.95 * (wet[i]?.[k] ?? 0) + 0.2 * (wet[1 - i]?.[k] ?? 0)));
const energy = Math.sqrt(mixed.reduce((sum, side) => sum + side.reduce((a, v) => a + v * v, 0), 0) / (2 * length));
const end = (END - 0.05) * RATE;
wav(path.join(import.meta.dirname, "public/score.wav"), mixed.map((side) => side.map((v, i) => Math.tanh((v * 0.13) / energy) * 0.95 * Math.max(0, Math.min(1, (end - i) / (1.3 * RATE))))), RATE);
console.log({ lifts, ship, piles, ten, quake, drains, roar, wait, last, hours });
