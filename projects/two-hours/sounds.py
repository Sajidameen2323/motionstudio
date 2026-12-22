"""Makes the film's own sounds in public/. Run: python sounds.py"""
import wave
from pathlib import Path
import numpy as np

R = 44100; rng = np.random.default_rng(26); out = Path(__file__).parent / "public"
t = lambda s: np.arange(int(s * R)) / R
def noise(s, low, high, slope=0.0):
    n = int(s * R); f = np.fft.rfftfreq(n, 1 / R)
    g = (f / 200 + 1e-3) ** slope / (1 + (low / (f + 1e-3)) ** 4) / (1 + (f / high) ** 4)
    x = np.stack([np.fft.irfft(np.fft.rfft(rng.normal(size=n)) * g, n) for _ in range(2)]); return x / np.abs(x).max()
def boom(s, f0, f1, decay):
    x = t(s); f = f1 + (f0 - f1) * np.exp(-x * 9); return np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-x * decay) * np.clip(x / 0.004, 0, 1)
def room(x, s=1.4, wet=0.25):
    n = int(s * R); ir = rng.normal(size=(2, n)) * np.exp(-np.arange(n) / R * 5 / s); m = x.shape[1] + n
    y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m); dry = np.zeros((2, m)); dry[:, :x.shape[1]] = x; return dry + y / np.abs(y).max() * wet
def save(name, x, peak=0.8):
    x = np.tanh(x * 1.2 / np.abs(x).max()); x = x / np.abs(x).max() * peak
    n = int(0.05 * R); x[:, -n:] *= np.linspace(1, 0, n)
    with wave.open(str(out / name), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x.T * 32767).astype("<i2").tobytes())
def calm(name, x, level):
    n = int(0.5 * R); up = np.sqrt(np.linspace(0, 1, n)); x = np.concatenate([x[:, :n] * up + x[:, -n:] * up[::-1], x[:, n:-n]], axis=1)
    x = x / np.sqrt((x ** 2).mean()) * 10 ** (level / 20)
    with wave.open(str(out / name), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(x, -0.95, 0.95).T * 32767).astype("<i2").tobytes())
def waves(s, every, low): x = t(s); return low + (1 - low) * (0.5 + 0.5 * np.sin(2 * np.pi * x / every + 1.3 * np.sin(2 * np.pi * x / (every * 2.7)))) ** 1.6

calm("sea.wav", noise(16, 70, 420, -1.0) * waves(16, 5.2, 0.35) + 0.10 * noise(16, 500, 1800, -1.0) * waves(16, 5.2, 0.05), -25)
calm("wind.wav", noise(8, 70, 300, -0.9) * waves(8, 4.1, 0.4) + 0.05 * noise(8, 600, 1600, -1.0) * waves(8, 3.1, 0.1), -26)
# The floor jumps: a hit, and rock that keeps rolling and dies away.
s = 3.4; x = t(s); roll = noise(s, 65, 420, -0.7) * (np.exp(-x * 1.5) * np.clip(x / 0.02, 0, 1)) * (0.7 + 0.3 * np.interp(x * 9, np.arange(40), rng.random(40)))
b = np.zeros(int(s * R)); h = boom(1.6, 150, 58, 2.6); b[:len(h)] = h
save("quake.wav", room(roll * 0.8 + b * 0.8, 2.0, 0.3), 0.8)
# The wave: 5 s of growing water, the hit at exactly 5.05 s, and three seconds in which it runs off.
s = 8.6; x = t(s); hit = 5.05
grow = np.where(x < hit, 0.05 + 0.75 * np.clip(x / hit, 0, 1) ** 3.2, np.exp(-(x - hit) * 1.25))
body = noise(s, 70, 520, -0.7) + 0.38 * noise(s, 350, 2300, -0.8) * (0.6 + 0.4 * np.interp(x * 7, np.arange(70), rng.random(70)))
b = np.zeros(int(s * R)); h = boom(1.8, 140, 60, 2.2); k = int(hit * R); b[k:k + len(h)] = h
y = body * grow + b * 0.5; y *= np.clip((s - x) / 1.5, 0, 1)
save("wave.wav", y, 0.85)
# Far away, in the last scene: a low growl of the sea, never a siren.
s = 2.6; x = t(s); save("roar.wav", noise(s, 70, 420, -0.6) * np.clip(x / 0.7, 0, 1) ** 1.5 * np.clip((s - x) / 1.6, 0, 1) ** 1.5, 0.5)
