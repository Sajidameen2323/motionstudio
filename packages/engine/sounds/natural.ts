// Makes the built-in sounds of everyday things from real recordings in the public domain (CC0, no credit needed):
// - Ben Burnes (Abstraction): books, bottles, swishes and the shop pack. - rubberduck: water, bubbles.
// - Kenney: cards and footsteps. - regahr/sound-stash: taps, mouth pops, pencil, air, clicks and glass, cut from CC0
//   recordings on Freesound that are listed with their makers in that repository's credits.md.
// Every sound has several takes, because the same recording twice in a row is what makes a sound feel like a machine.
// Run `node packages/engine/sounds/natural.ts` after a change, then listen. It needs FFmpeg, and downloads about 5 MB once.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { hall, wav } from "./studio.ts";

const RATE = 44_100;
const CACHE = path.resolve(import.meta.dirname, "../../../.cache/recordings");
const PACKS = "lavenderdotpet/CC0-Public-Domain-Sounds/f2b6264f9ab89fabc266914c3654685d68c5a39b";
const STASH = "regahr/sound-stash/fe03c9db7d66a27f3e488286fbe654bfea09e538/sounds";
const FOLDERS = {
  books: `${PACKS}/bb - Books, Paper, Writing (Jan 2021)`, pills: `${PACKS}/bb - Pill Bottles (Jun 2021)`, air: `${PACKS}/Micro Pack - Organic Wooshes`,
  shop: `${PACKS}/BB_Retail Therapy Sample Pack`, water: `${PACKS}/40-cc0-water-splash-slime-sfx`, mixed: `${PACKS}/100-CC0-SFX`,
  cards: `${PACKS}/kenney_casinoaudio/Audio`, steps: `${PACKS}/kenney_impactsounds/Audio`,
  ui: `${STASH}/ui`, paper: `${STASH}/paper`, drawing: `${STASH}/drawing`, wind: `${STASH}/air-and-whoosh`, glass: `${STASH}/ice-and-glass`,
};

const decode = (file: string): Float32Array => {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 2 ** 28 });
  return new Float32Array(Uint8Array.from(raw).buffer);
};
const recording = async (folder: keyof typeof FOLDERS, name: string): Promise<Float32Array> => {
  const file = path.join(CACHE, name);
  if (!existsSync(file)) {
    const answer = await fetch(`https://raw.githubusercontent.com/${FOLDERS[folder].split("/").map(encodeURIComponent).join("/")}/${encodeURIComponent(name)}`);
    if (!answer.ok) throw new Error(`Could not download ${name}`);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
  }
  return decode(file);
};

/** One pole pair: takes away what is below or above a frequency, 12 dB for each octave. */
const filter = (samples: Float32Array, kind: "low" | "high", frequency: number): Float32Array => {
  const w = (2 * Math.PI * frequency) / RATE;
  const [cos, alpha] = [Math.cos(w), Math.sin(w) / Math.SQRT2];
  const edge = kind === "low" ? 1 - cos : 1 + cos;
  const a0 = 1 + alpha;
  const [b0, b1, a1, a2] = [edge / 2 / a0, (kind === "low" ? edge : -edge) / a0, (-2 * cos) / a0, (1 - alpha) / a0];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return samples.map((x) => {
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    [x1, x2, y1, y2] = [x, x1, y, y1];
    return y;
  });
};
/** Slower is lower: what a bigger or softer thing would sound like. */
const speed = (samples: Float32Array, rate: number) => Float32Array.from({ length: Math.floor((samples.length - 1) / rate) }, (_, i) => {
  const k = Math.floor(i * rate);
  return (samples[k] ?? 0) + ((samples[k + 1] ?? 0) - (samples[k] ?? 0)) * (i * rate - k);
});
const mix = (seconds: number, parts: readonly (readonly [at: number, level: number, samples: Float32Array])[]) => {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const [at, level, samples] of parts) samples.forEach((v, i) => { const k = Math.round(at * RATE) + i; if (k < out.length) out[k] = (out[k] ?? 0) + v * level; });
  return out;
};
const topOf = (samples: Float32Array) => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 1e-9);
/** The loudest twentieth of a second, without the lows that small speakers and ears miss. */
const loudness = (samples: Float32Array) => {
  const heard = filter(samples, "high", 200);
  const size = RATE / 20;
  let best = 1e-9;
  for (let i = 0; i === 0 || i + size <= heard.length; i += size / 4) best = Math.max(best, Math.sqrt(heard.slice(i, i + size).reduce((sum, v) => sum + v * v, 0) / size));
  return best;
};

interface Cut {
  /** Seconds of the recording to keep. */
  from?: number;
  to?: number;
  rate?: number;
  /** Takes away rumble below this, and sharpness above this. */
  above?: number;
  below?: number;
  /** Seconds in which it comes and goes. */
  rise?: number;
  fall?: number;
  /** The moment that should match the picture: where it starts (default), or where it is loudest. */
  lead?: "start" | "peak";
  level?: number;
  /** How much of a small room is heard after it. Without any, a short sound stops dead, as no real one does. */
  room?: number;
}
const report: Record<string, { lead: number; seconds: number }[]> = {};
const take = (name: string, source: Float32Array, { from = 0, to = 60, rate = 1, above = 70, below = 7000, rise = 0.002, fall = 0.05, lead = "start", level = 1, room = 0 }: Cut = {}) => {
  let samples: Float32Array = speed(source.slice(Math.round(from * RATE), Math.round(to * RATE)), rate);
  samples = filter(filter(filter(samples, "high", above), "low", below), "low", below);
  if (room > 0) {
    const long = new Float32Array(samples.length + Math.round(0.6 * RATE));
    long.set(samples);
    const wet = filter(hall(long, 0), "high", 250);
    samples = long.map((v, i) => v + (wet[i] ?? 0) * room);
  }
  // Starts at the sound itself, and ends when it has died away.
  const near = topOf(samples) * 0.02;
  const first = samples.findIndex((v) => Math.abs(v) > near);
  const last = samples.findLastIndex((v) => Math.abs(v) > near);
  samples = samples.slice(Math.max(0, first - Math.round(0.003 * RATE)), last + 1);
  samples = samples.map((v, i) => v * Math.min(1, i / (rise * RATE), (samples.length - 1 - i) / (fall * RATE)));
  // All takes and all sounds equally loud, so that `volume` means the same for each. Peaks are rounded, not cut.
  const gain = (0.13 * level) / loudness(samples);
  samples = samples.map((v) => Math.tanh((v * gain) / 0.8) * 0.8);
  const takes = (report[name] ??= []);
  wav(path.join(import.meta.dirname, `natural/${name}-${takes.length + 1}.wav`), [samples], RATE);
  const top = topOf(samples);
  const peak = samples.findIndex((v) => Math.abs(v) === top) / RATE;
  takes.push({ lead: lead === "peak" ? Number(peak.toFixed(2)) : 0, seconds: Number((samples.length / RATE).toFixed(2)) });
};

const plop = await recording("mixed", "plop_01.ogg");
take("drop", plop, { rate: 0.9, room: 0.5, fall: 0.15 });
take("drop", await recording("mixed", "plop_02.ogg"), { from: 0.07, room: 0.4, fall: 0.15, lead: "peak" });
take("drop", plop, { rate: 1.12, below: 4500, room: 0.5, fall: 0.15 });
for (const [name, cut] of [["bubble_01.ogg", {}], ["bubble_02.ogg", {}], ["bubble_03.ogg", { below: 3500 }]] as const) take("bubble", await recording("water", name), cut);
for (const name of ["splash_09.ogg", "splash_10.ogg"]) take("splash", await recording("water", name), { below: 5000, fall: 0.08 });
take("pour", await recording("water", "loop_water_01.ogg"), { from: 0.2, to: 2.2, below: 3200, rise: 0.25, fall: 0.5, level: 0.7 });
take("page", await recording("books", "Page Turn 1.wav"), { from: 0.75, to: 1.95, above: 180, below: 4500, rise: 0.08, fall: 0.3, lead: "peak", level: 0.8 });
take("page", await recording("books", "Page Turn 2.wav"), { from: 0.2, to: 1.3, above: 180, below: 4000, rise: 0.08, fall: 0.3, lead: "peak", level: 0.8 });
take("page", await recording("books", "Page Turn 3.wav"), { from: 0.4, to: 1.5, above: 180, below: 4500, rise: 0.08, fall: 0.3, lead: "peak", level: 0.8 });
take("paper", await recording("paper", "r3_paper.wav"), { below: 5000, rise: 0.02, level: 0.8 });
for (const i of [1, 2, 3]) take("card", await recording("cards", `cardPlace${i}.ogg`), { above: 110, below: 4500, lead: "peak", room: 0.15 });
const pencil = await recording("drawing", "r3_pencil_lp7k.wav");
for (const from of [0.05, 0.95, 1.85]) take("scribble", pencil, { from, to: from + 0.8, above: 220, below: 5000, rise: 0.05, fall: 0.15, level: 0.7 });
const taps = await Promise.all([1, 2, 3].map((i) => recording("ui", `r3_tap_${i}.wav`)));
for (const tap of taps) take("tap", tap, { below: 5000, room: 0.2, fall: 0.1 });
taps.forEach((tap, i) => take("tick", tap, { rate: [1.7, 1.8, 1.62][i] ?? 1.7, below: 4500, level: 0.8, room: 0.15, fall: 0.1 }));
for (const name of ["r3_click_new.wav", "r3_click_send.wav"]) take("click", await recording("ui", name), { below: 4500, level: 0.8 });
take("typing", await recording("ui", "r3_typing.wav"), { above: 160, below: 4500, level: 0.7 });
for (const i of [1, 2, 4]) take("pop", await recording("ui", `r3_pop_${i}.wav`), { below: 4500, room: 0.2, fall: 0.1 });
for (const i of [1, 2]) take("lid", await recording("pills", `Bottle Pop ${i}.wav`), { below: 3500, room: 0.2, fall: 0.1 });
const clinks = [["glass", "r7_tink_a.wav", 0.8], ["shop", "Ceramic Bowl 2.wav", 1], ["glass", "r7_tap_b.wav", 0.9]] as const;
for (const [folder, name, rate] of clinks) take("clink", await recording(folder, name), { rate, above: 150, below: 4500, fall: 0.1, level: 0.8 });
// A heavy thing, with enough wood above the low part to be heard on a phone.
for (const [i, tap] of taps.entries()) {
  const thunk = await recording("shop", `Good Thunk ${i + 1}.wav`);
  take("thud", mix(0.6, [[0, 1 / topOf(thunk), thunk], [0, 0.5 / topOf(tap), speed(tap, 0.55)]]), { above: 45, below: 3000, fall: 0.15, level: 1.1, room: 0.25 });
}
for (const i of [1, 2, 3]) take("step", await recording("steps", `footstep_wood_00${i}.ogg`), { rate: 0.95, above: 80, below: 3500, level: 0.8, room: 0.3, fall: 0.1 });
take("whoosh", await recording("air", "Gentle Swish.wav"), { rate: 0.85, above: 150, below: 3200, rise: 0.05, fall: 0.2, lead: "peak", level: 0.6 });
take("whoosh", await recording("wind", "r3_air_brush.wav"), { above: 120, below: 3200, rise: 0.08, fall: 0.2, lead: "peak", level: 0.6 });
take("whoosh", await recording("wind", "r3_door_air.wav"), { above: 120, below: 3200, rise: 0.1, fall: 0.15, lead: "peak", level: 0.6 });

// Phones. The tones are a real xylophone, two octaves down: most phones use a marimba or something like it.
const bar = decode(path.join(import.meta.dirname, "notes/xylo.wav"));
const note = (midi: number) => speed(bar, 2 ** ((midi - 96) / 12));
for (const notes of [[79, 84], [76, 81], [84, 79]]) take("message", mix(0.8, notes.map((midi, i) => [i * 0.11, i ? 1 : 0.75, note(midi)] as const)), { below: 3800, rise: 0.004, fall: 0.15, level: 0.8, room: 0.25 });
// A phone that hums on a table is the table being tapped 160 times a second, so that is how it is made.
const [grain = new Float32Array()] = taps.map((tap) => tap.slice(0, Math.round(0.03 * RATE)));
for (const [first, pause] of [[0.28, 0.12], [0.34, 0.1]] as const) {
  const hum = [0, first + pause].flatMap((start) => Array.from({ length: Math.round(first * 160) }, (_, i) => {
    const t = i / 160;
    return [start + t, Math.min(1, t / 0.04, (first - t) / 0.05) * (0.85 + 0.15 * Math.sin(i * 1.7)), grain] as const;
  }));
  take("buzz", mix(first * 2 + pause + 0.05, hum), { above: 110, below: 1800, fall: 0.04, level: 0.5 });
}

// The table that library.ts holds.
console.log(Object.entries(report).map(([name, takes]) => `  ${name}: [${takes.map(({ lead, seconds }) => `[${lead}, ${seconds}]`).join(", ")}],`).join("\n"));
