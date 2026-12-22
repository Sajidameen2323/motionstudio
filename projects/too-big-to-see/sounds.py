"""Makes the film's own sounds in public/. Run: python sounds.py"""
import wave
from pathlib import Path

import numpy as np

R = 44100
rng = np.random.default_rng(23)
out = Path(__file__).parent / "public"


def t(s):
    return np.arange(int(s * R)) / R


def noise(s, low, high, slope=0.0):
    """Noise between two pitches, different left and right. A slope below 0 is darker."""
    n = int(s * R)
    f = np.fft.rfftfreq(n, 1 / R)
    g = (f / 200 + 1e-3) ** slope / (1 + (low / (f + 1e-3)) ** 4) / (1 + (f / high) ** 4)
    x = np.stack([np.fft.irfft(np.fft.rfft(rng.normal(size=n)) * g, n) for _ in range(2)])
    return x / np.abs(x).max()


def wander(s, rate, low=0.0):
    k = rng.random(int(s * rate) + 3)
    return low + (1 - low) * np.interp(t(s) * rate, np.arange(len(k)), k)


def shape(s, rise, fall):
    x = t(s)
    return np.clip(x / rise, 0, 1) ** 1.5 * np.clip((s - x) / fall, 0, 1) ** 1.5


def boom(s, f0, f1, decay):
    x = t(s)
    f = f1 + (f0 - f1) * np.exp(-x * 9)
    return np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-x * decay) * np.clip(x / 0.004, 0, 1)


def stones(s, count, early=1.0):
    x = np.zeros((2, int(s * R)))
    for _ in range(count):
        n = int(rng.uniform(0.02, 0.09) * R)
        at = int((rng.random() ** early) * (x.shape[1] - n - 1))
        tone = np.sin(2 * np.pi * rng.uniform(140, 1500) * np.arange(n) / R)
        hit = rng.normal(size=n) * np.exp(-np.arange(n) / n * 7) * tone * rng.random() ** 2
        side = rng.random()
        x[0, at:at + n] += hit * side
        x[1, at:at + n] += hit * (1 - side)
    return x / np.abs(x).max()


def room(x, s=1.4, wet=0.25):
    n = int(s * R)
    ir = rng.normal(size=(2, n)) * np.exp(-np.arange(n) / R * 5 / s)
    m = x.shape[1] + n
    y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)
    dry = np.zeros((2, m))
    dry[:, :x.shape[1]] = x
    return dry + y / np.abs(y).max() * wet


def save(name, x, peak=0.8):
    x = np.tanh(x * 1.2 / np.abs(x).max())
    x = x / np.abs(x).max() * peak
    with wave.open(str(out / name), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(R)
        w.writeframes((x.T * 32767).astype("<i2").tobytes())


def calm(name, x, level):
    """Ambience: even, dark, and always equally loud (level in dB, as an average). Its end runs into its start."""
    n = int(0.5 * R)
    up = np.sqrt(np.linspace(0, 1, n))
    x = np.concatenate([x[:, :n] * up + x[:, -n:] * up[::-1], x[:, n:-n]], axis=1)
    x = x / np.sqrt((x ** 2).mean()) * 10 ** (level / 20)
    save(name, x, min(0.9, np.abs(x).max()))


# Ice under load: a low note that slips and catches, never above a murmur.
s = 1.25
x = t(s)
pitch = 74 + 16 * np.sin(2 * np.pi * 0.8 * x + 0.6) + 9 * (wander(s, 9) - 0.5)
phase = 2 * np.pi * np.cumsum(pitch) / R
grip = 0.35 + 0.65 * wander(s, 13) ** 2
voice = sum(np.sin(phase * k + k) / k ** 1.15 for k in range(1, 8))
save("groan.wav", room(np.stack([voice, np.roll(voice, 260)]) * grip * shape(s, 0.3, 0.6) + 0.25 * noise(s, 80, 420, -0.6) * grip * shape(s, 0.3, 0.6), 1.6, 0.4), 0.6)

# One drop in a hollow place.
s = 0.25
x = t(s)
f = 520 + 380 * (x / s) ** 0.6
drop = np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-x * 26) * np.clip(x / 0.003, 0, 1)
save("drop.wav", room(np.stack([drop, drop * 0.8]), 1.1, 0.22), 0.5)

# The crack: dry and short, with wood in it and no glass.
s = 0.5
crack = noise(s, 160, 1300, -0.5) * np.exp(-t(s) * 42) + 0.8 * boom(s, 260, 110, 20) + 0.4 * np.roll(noise(s, 160, 1100, -0.5) * np.exp(-t(s) * 60), int(0.07 * R), axis=1)
save("crack.wav", room(crack, 0.9, 0.16), 0.7)

# The break: a blow with a body, then ice that splits and falls in pieces. Loud in the middle range, where a phone can play it.
s = 2.4
x = t(s)
splits = np.zeros((2, len(x)))
for k in range(16):
    at = int((0.02 + 1.7 * rng.random() ** 1.7) * R)
    n = min(int(rng.uniform(0.06, 0.22) * R), len(x) - at)
    f = rng.uniform(220, 900)
    snap = noise(0.25, f * 0.6, f * 3.2, -0.4)[:, :n] * np.exp(-np.arange(n) / R * rng.uniform(16, 38))
    splits[:, at:at + n] += snap * rng.uniform(0.35, 1) * np.array([[rng.uniform(0.3, 1)], [rng.uniform(0.3, 1)]])
burst = noise(s, 130, 2600, -0.55) * np.exp(-x * 2.0) * np.clip(x / 0.006, 0, 1)
save("break.wav", room(boom(s, 170, 68, 2.6) * 0.75 + burst * 0.85 + splits * 0.9 + stones(s, 320, 1.6) * 0.6 * shape(s, 0.01, 1.6), 1.1, 0.25), 0.9)

# Flood water: a wide, rolling roar with a middle, but no hiss.
roll = 0.62 + 0.38 * wander(8, 2.2) * wander(8, 7, 0.5)
calm("flood.wav", (noise(8, 90, 700, -0.5) + 0.5 * noise(8, 500, 2000, -0.7) * wander(8, 6, 0.4)) * roll, -21)

# Water running off gravel, and the last stones that settle.
s = 1.9
run = noise(s, 120, 620, -0.6) * (0.5 + 0.5 * wander(s, 11)) * shape(s, 0.25, 1.3)
last = np.zeros((2, int(s * R)))
for at, hz in ((0.55, 420), (0.86, 330), (1.02, 510), (1.38, 290), (1.47, 360)):
    n = int(0.06 * R)
    k = int(at * R)
    knock = np.sin(2 * np.pi * hz * t(0.06)[:n]) * np.exp(-np.arange(n) / R * 75) * np.clip(np.arange(n) / 60, 0, 1)
    pan = rng.uniform(0.3, 0.7)
    last[0, k:k + n] += knock * pan
    last[1, k:k + n] += knock * (1 - pan)
save("drain.wav", room(run * 0.55 + last * 1.1, 0.8, 0.18), 0.55)

# A soft pencil: two short strokes of dark friction.
s = 0.26
save("pencil.wav", noise(s, 350, 1900, -0.5) * (0.55 + 0.45 * wander(s, 60)) * shape(s, 0.05, 0.12), 0.4)

# Paper on a desk: a soft pat, three of them, each a little different.
for i, hz in enumerate((150, 175, 128)):
    s = 0.22
    pat = 0.9 * boom(s, hz * 1.5, hz, 32) + 0.5 * noise(s, 180, 1300, -0.5) * np.exp(-t(s) * (38 + 6 * i))
    save(f"paper-{i + 1}.wav", room(pat, 0.35, 0.08), 0.55)

# One small wave on sand: comes, breathes out, and is gone.
s = 2.7
x = t(s)
swash = np.interp(x, [0, 0.75, 1.15, 2.7], [0, 1, 0.55, 0]) ** 1.4
save("wave.wav", noise(s, 130, 620, -0.6) * swash + 0.16 * noise(s, 500, 1900, -0.8) * np.interp(x, [0, 0.8, 1.2, 2.7], [0, 0.5, 1, 0]) ** 2 * (0.6 + 0.4 * wander(s, 18)), 0.5)

if __name__ == "__main__":
    # Nobody here can hear them, so look at where their strength lies.
    print("file          s    peak  rms dB   <60  60-300  300-2k  2k-6k   >6k  (% of energy)")
    for f in sorted(out.glob("*.wav")):
        with wave.open(str(f)) as w:
            a = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, w.getnchannels()).T / 32768
        p = (np.abs(np.fft.rfft(a)) ** 2).sum(0)
        hz = np.fft.rfftfreq(a.shape[1], 1 / R)
        parts = [100 * p[(hz >= lo) & (hz < hi)].sum() / p.sum() for lo, hi in ((0, 60), (60, 300), (300, 2000), (2000, 6000), (6000, 3e4))]
        print(f"{f.name:12s} {a.shape[1] / R:4.1f}  {np.abs(a).max():.2f}  {10 * np.log10((a ** 2).mean()):6.1f}  " + "  ".join(f"{v:5.1f}" for v in parts))
