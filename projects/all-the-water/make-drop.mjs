// Makes public/drop.wav: a short tone that jumps up, as a bubble does when a drop lands. Run: node make-drop.mjs
import { writeFileSync } from "node:fs";
const rate = 48000, n = Math.round(rate * 0.32);
const wav = Buffer.alloc(44 + n * 2);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
let phase = 0;
for (let i = 0; i < n; i++) {
  const t = i / rate;
  phase += (2 * Math.PI * (620 + 900 * (1 - Math.exp(-t * 26)))) / rate;
  const click = t < 0.012 ? Math.sin(t * 2 * Math.PI * 190) * (1 - t / 0.012) * 0.5 : 0;
  const ring = Math.sin(phase) * Math.min(1, t / 0.004) * Math.exp(-t * 17);
  const echo = t > 0.07 ? Math.sin(phase * 0.997) * Math.exp(-(t - 0.07) * 24) * 0.22 : 0;
  wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (ring + echo + click) * 0.75)) * 32000), 44 + i * 2);
}
writeFileSync(new URL("./public/drop.wav", import.meta.url), wav);
