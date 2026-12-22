"""Makes the film's own sounds in public/. Run: python sounds.py"""
import wave
from pathlib import Path

import numpy as np

R = 44100
rng = np.random.default_rng(8)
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


def waves(s, every, low):
    """Slow breathing: waves that come and go, never quite the same."""
    x = t(s)
    return low + (1 - low) * (0.5 + 0.5 * np.sin(2 * np.pi * x / every + 1.3 * np.sin(2 * np.pi * x / (every * 2.7)))) ** 1.6


# The narrator lives between 300 and 3000 Hz. Ambience stays mostly below, with only a breath of air above.
sea = noise(16, 70, 420, -1.0) * waves(16, 5.2, 0.35) + 0.10 * noise(16, 500, 1800, -1.0) * waves(16, 5.2, 0.05)
calm("sea.wav", sea, -25)
wind = noise(8, 70, 300, -0.9) * waves(8, 4.1, 0.4) + 0.06 * noise(8, 600, 1600, -1.0) * waves(8, 3.1, 0.1)
calm("wind.wav", wind, -26)
hit = np.zeros(int(2.2 * R))
b = boom(1.3, 120, 48, 3.6)
hit[int(0.45 * R):int(0.45 * R) + len(b)] = b
save("rock.wav", room(noise(2.2, 60, 420, -0.6) * shape(2.2, 0.35, 1.4) * 0.5 + 0.8 * stones(2.2, 220, 1.4) * shape(2.2, 0.2, 1.2) + hit * 0.8, 1.8, 0.3), 0.7)
save("break.wav", room(boom(2.4, 130, 46, 2.4) * 0.8 + stones(2.4, 320, 2.2) * 0.8 + noise(2.4, 80, 1400, -0.7) * np.exp(-t(2.4) * 2.6) * np.clip(t(2.4) / 0.03, 0, 1) * 0.7, 2.2, 0.35), 0.75)
rush = noise(12, 60, 380, -0.7) + 0.22 * noise(12, 350, 2200, -0.9) * wander(12, 3, 0.6)
calm("flood.wav", rush, -23)
