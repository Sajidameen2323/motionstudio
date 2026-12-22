// Real recorded instruments from VSCO 2 Community Edition by Versilian Studios (CC0, no credit needed).
// The recordings stay in `.cache/instruments`. Only the finished music is part of the engine.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const FOLDER = path.join(ROOT, ".cache/instruments");
const REPOSITORY = "sgossner/VSCO-2-CE";
export const RATE = 44_100;

/** Folder, and which files in it. About 145 MB in all. */
const SETS = {
  violins: ["Strings/Violin Section/Pizz", /v2_rr1/], violas: ["Strings/Viola Section/pizz", /v2_rr1/], cellos: ["Strings/Cello Section/pizzT", /v2_RR1/],
  bass: ["Strings/Solo Contrabass/Pizz", /_v3_rr1/], highStrings: ["Strings/Violin Section/susVib", /_v1/], lowStrings: ["Strings/Cello Section/susvib", /_v1_1/],
  spiccato: ["Strings/Violin Section/Spic", /v2_rr1/], marimba: ["Percussion/Marimba", /./], glock: ["Percussion/Glock", /./], xylo: ["Percussion/Xylo", /./],
  clarinet: ["Woodwinds/Clarinet/stac", /v2_rr1/], bassoon: ["Woodwinds/Bassoon/stac", /v2_rr1/], flute: ["Woodwinds/Flute/stac", /v2_rr1/], tuba: ["Brass/Tuba/stac", /v2_rr1/],
  piano: ["Keys/Upright Nr1", /_mf_RR1/],
} satisfies Record<string, [string, RegExp]>;
const HITS = {
  bigDrum: ["Percussion", /^BDrumNewhit_v3_rr1/], softDrum: ["Percussion", /^BDrumNewhit_v2_rr1/], snare: ["Percussion", /^Snare2-HitSN_v5_rr1/], softSnare: ["Percussion", /^Snare2-HitSN_v3_rr1/],
  tambourine: ["Percussion", /^Tamb1-Hit_v1_rr1/], triangle: ["Percussion", /^Triangle3-HitM_v1_rr1/], shaker: ["VSCO 1 Percussion/varWood/Camo's Shaker", /^shake1/], shakerBack: ["VSCO 1 Percussion/varWood/Camo's Shaker", /^shake3/],
  cymbal: ["VSCO 1 Percussion/varMetal/Cymbals/susp", /susp_hit_hardmall_mf/],
} satisfies Record<string, [string, RegExp]>;
export type InstrumentName = keyof typeof SETS;
export type HitName = keyof typeof HITS;

/** Downloads what is missing. */
export const fetchInstruments = async () => {
  const wanted = [...Object.values(SETS), ...Object.values(HITS)] as [string, RegExp][];
  if (wanted.every(([folder, name]) => existsSync(path.join(FOLDER, folder)) && readdirSync(path.join(FOLDER, folder)).some((file) => name.test(file)))) return;
  const { tree } = (await (await fetch(`https://api.github.com/repos/${REPOSITORY}/git/trees/master?recursive=1`)).json()) as { tree: { path: string }[] };
  for (const [folder, name] of wanted) {
    for (const { path: file } of tree) {
      if (path.posix.dirname(file) !== folder || !file.endsWith(".wav") || !name.test(path.posix.basename(file))) continue;
      const target = path.join(FOLDER, file);
      if (existsSync(target)) continue;
      const answer = await fetch(`https://raw.githubusercontent.com/${REPOSITORY}/master/${file.split("/").map(encodeURIComponent).join("/")}`);
      if (!answer.ok) throw new Error(`Could not download ${file}`);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, Buffer.from(await answer.arrayBuffer()));
    }
  }
};

const decode = (file: string): Float32Array => {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 2 ** 28 });
  const samples = new Float32Array(Uint8Array.from(raw).buffer);
  // Starts right at the attack, so that notes are in time, and at one loudness.
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const first = samples.findIndex((v) => Math.abs(v) > peak * 0.06);
  return samples.slice(Math.max(0, first - 90)).map((v) => v / peak);
};

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** Strength of a pitch in a recording: how well it repeats after one period, or several for a finer answer. */
const repeats = (samples: Float32Array, midi: number, periods = 1) => {
  const lag = (periods * RATE) / (440 * 2 ** ((midi - 69) / 12));
  const from = Math.round(RATE * 0.05);
  let [together, alone] = [0, 1e-9];
  for (let i = from; i < from + 6000; i++) {
    const at = i + lag;
    const low = Math.floor(at);
    const later = (samples[low] ?? 0) * (1 - at + low) + (samples[low + 1] ?? 0) * (at - low);
    together += (samples[i] ?? 0) * later;
    alone += ((samples[i] ?? 0) ** 2 + later ** 2) / 2;
  }
  return together / alone;
};

export interface Zone { midi: number; samples: Float32Array }
const loaded = new Map<string, Zone[]>();
/** Finding the pitch of every recording takes seconds, so the result is kept. Raise the number when `decode` or the tuning changes. */
const READY = path.join(FOLDER, "ready-1");
const restore = (name: InstrumentName): Zone[] | null => {
  if (!existsSync(path.join(READY, `${name}.json`))) return null;
  const index = JSON.parse(readFileSync(path.join(READY, `${name}.json`), "utf8")) as { midi: number; length: number }[];
  const all = new Float32Array(Uint8Array.from(readFileSync(path.join(READY, `${name}.f32`))).buffer);
  let from = 0;
  return index.map(({ midi, length }) => ({ midi, samples: all.slice(from, (from += length)) }));
};
const keep = (name: InstrumentName, zones: readonly Zone[]) => {
  mkdirSync(READY, { recursive: true });
  writeFileSync(path.join(READY, `${name}.f32`), Buffer.concat(zones.map(({ samples }) => Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength))));
  // Written last: without it the other file is ignored.
  writeFileSync(path.join(READY, `${name}.json`), JSON.stringify(zones.map(({ midi, samples }) => ({ midi, length: samples.length }))));
};

/** The recordings of one instrument with their real pitch. File names count octaves differently for each instrument, so the octave is measured. */
export const instrument = (name: InstrumentName): Zone[] => {
  const known = loaded.get(name);
  if (known) return known;
  const ready = restore(name);
  if (ready) {
    loaded.set(name, ready);
    return ready;
  }
  const [folder, pattern] = SETS[name];
  const files = readdirSync(path.join(FOLDER, folder)).filter((file) => pattern.test(file) && file.endsWith(".wav")).flatMap((file) => {
    const match = /_([A-G]#?)(-?\d)_/.exec(file) ?? /_([A-G]#?)(-?\d)\./.exec(file);
    if (!match) return [];
    const samples = decode(path.join(FOLDER, folder, file));
    const written = NAMES.indexOf(match[1] ?? "") + 12 * (Number(match[2]) + 1);
    // The highest octave that fits: a sound also repeats after twice its period.
    const fits = [0, 12, 24].map((shift) => ({ shift, fit: repeats(samples, written + shift) }));
    const best = Math.max(...fits.map(({ fit }) => fit));
    return [{ written, samples, shift: fits.findLast(({ fit }) => fit > best - 0.06)?.shift ?? 0 }];
  });
  // One instrument counts its octaves in one way, so the files vote.
  const votes = (shift: number) => files.filter((file) => file.shift === shift).length;
  const [shift = 0] = [0, 12, 24].toSorted((a, b) => votes(b) - votes(a));
  const zones = files.map(({ written, samples }) => {
    // Players are up to a third of a semitone off. Together that sounds sour, so it is corrected.
    const cents = Array.from({ length: 17 }, (_, i) => (i - 8) * 4);
    const [off = 0] = cents.toSorted((a, b) => repeats(samples, written + shift + b / 100, 6) - repeats(samples, written + shift + a / 100, 6));
    return { midi: written + shift + off / 100, samples };
  });
  const result = zones.toSorted((a, b) => a.midi - b.midi);
  loaded.set(name, result);
  keep(name, result);
  return result;
};

const hits = new Map<HitName, Float32Array>();
export const hit = (name: HitName): Float32Array => {
  const known = hits.get(name);
  if (known) return known;
  const [folder, pattern] = HITS[name];
  const file = readdirSync(path.join(FOLDER, folder)).find((entry) => pattern.test(entry) && entry.endsWith(".wav"));
  if (!file) throw new Error(`No recording for ${name}`);
  const samples = decode(path.join(FOLDER, folder, file));
  hits.set(name, samples);
  return samples;
};
