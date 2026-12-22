// Makes public/burp.wav: a low, rattling buzz through two throat resonances. Run: node make-burp.mjs
import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";
import { URL } from "node:url";
const rate = 48000, seconds = 0.62, n = Math.round(rate * seconds);
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const raw = new Float64Array(n);
let phase = 0, jitter = 1, strength = 1;
for (let i = 0; i < n; i++) {
  const p = i / n;
  const pitch = (72 + 34 * Math.sin(Math.PI * Math.min(1, p * 1.5)) - 18 * p) * jitter;
  phase += pitch / rate;
  if (phase >= 1) { phase -= 1; jitter = 0.86 + 0.28 * random(); strength = 0.65 + 0.35 * random(); }
  raw[i] = (Math.exp(-phase * 7) * 2 - 0.3) * strength + (random() - 0.5) * 0.16;
}
const resonate = (input, from, to, width) => {
  const out = new Float64Array(n);
  for (let i = 2; i < n; i++) {
    const f = from + (to - from) * Math.sin(Math.PI * (i / n)), r = Math.exp((-Math.PI * width) / rate);
    out[i] = (1 - r) * input[i] + 2 * r * Math.cos((2 * Math.PI * f) / rate) * out[i - 1] - r * r * out[i - 2];
  }
  return out;
};
const a = resonate(raw, 340, 620, 110), b = resonate(raw, 850, 1150, 160);
const mix = a.map((v, i) => {
  const t = i / rate;
  return (v + 0.6 * b[i]) * Math.min(1, t / 0.025) * Math.min(1, (seconds - t) / 0.16);
});
const peak = mix.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const wav = Buffer.alloc(44 + n * 2);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
mix.forEach((v, i) => wav.writeInt16LE(Math.round((v / peak) * 0.8 * 32767), 44 + i * 2));
writeFileSync(new URL("./public/burp.wav", import.meta.url), wav);
