"""Makes the film's own sounds in public/. Run: python sounds.py"""
import wave
from pathlib import Path

import numpy as np

R = 44100
rng = np.random.default_rng(45)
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



def pan(x, side=0.0):
    a = (side + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])


def knock(s, hz, decay):
    """Something solid that is hit once: a few overtones that die at different speeds."""
    x = t(s)
    return sum(np.sin(2 * np.pi * hz * k * x) * np.exp(-x * decay * k ** 0.6) / k for k in (1, 2.3, 3.7)) * np.clip(x / 0.004, 0, 1)


def add(x, y, at):
    k = int(at * R)
    n = min(y.shape[-1], x.shape[1] - k)
    if n > 0:
        x[:, k:k + n] += y[..., :n]


# The carriage: a dark rolling floor, and wheels over a rail joint twice every 1.2 seconds. Its end runs into its start.
s = 6.5
floor = noise(s, 70, 420, -0.6) * (0.75 + 0.25 * wander(s, 3))
for beat in np.arange(0.2, s - 0.4, 1.2):
    for late, loud in ((0, 1), (0.17, 0.75)):
        add(floor, pan(knock(0.22, 105, 24) * loud * 0.55 + noise(0.22, 120, 900, -0.6)[0] * np.exp(-t(0.22) * 34) * 0.4, -0.15), beat + late)
calm("carriage.wav", floor, -22)

# Cicadas far away: three soft voices that swell and sink. No sharp top.
s = 8.5
x = t(s)
bugs = np.zeros((2, len(x)))
for hz, rate, side in ((2350, 23, -0.6), (2720, 19, 0.5), (2050, 27, 0.1)):
    bugs += pan(np.sin(2 * np.pi * hz * x + 1.5 * np.sin(2 * np.pi * 5 * x)) * (0.5 + 0.5 * np.sin(2 * np.pi * rate * x)) ** 2 * wander(s, 0.9, 0.35), side)
calm("cicadas.wav", bugs * 0.3 + noise(s, 90, 500, -0.6) * 0.5, -26)

# The bell of the streetcar, struck twice, and its wheels going by.
s = 3.4
x = t(s)
tram = noise(s, 80, 520, -0.5) * np.interp(x, [0, 1.5, 3.4], [0, 1, 0])[None] ** 1.6 * 0.8
for at, loud in ((0.35, 1), (0.72, 0.8)):
    n = t(1.6)
    bell = sum(np.sin(2 * np.pi * hz * n) * np.exp(-n * d) * a for hz, d, a in ((740, 3.4, 1), (1480, 5, 0.35), (2010, 7, 0.2))) * np.clip(n / 0.003, 0, 1)
    add(tram, pan(bell * loud * 0.22, 0.35), at)
save("tram.wav", room(tram, 1.0, 0.12), 0.5)

# Light without sound: a thin, soft glass tone that comes out of nothing.
s = 1.6
x = t(s)
glass = np.stack([sum(np.sin(2 * np.pi * hz * (1 + d) * x) * a for hz, a in ((987.8, 1), (1318.5, 0.6), (1975.5, 0.25))) for d in (0, 0.0016)])
save("light.wav", glass * shape(s, 0.35, 1.1), 0.4)


def wave_of_pressure(name, s, seed_low, body, dust):
    """Far away and enormous: a blow in the chest, then a long roll. Strongest from 80 to 400 Hz, so a phone can play it and nobody is hurt by it."""
    x = t(s)
    blow = boom(s, 190, seed_low, 2.2) * 0.9 + 0.6 * boom(s, 320, 125, 3.6)
    roar = noise(s, 85, 420, -0.4) * np.clip(x / 0.03, 0, 1) * np.exp(-x * body) * (0.7 + 0.3 * wander(s, 7))
    loose = noise(s, 200, 1300, -0.6) * np.clip((x - 0.1) / 0.35, 0, 1) * np.exp(-x * dust) * wander(s, 14, 0.3)
    save(name, room((blow + roar * 1.2 + loose * 0.4) * np.clip((s - x) / 1.0, 0, 1) ** 1.5, 2.0, 0.35), 0.9)


wave_of_pressure("wave-one.wav", 4.2, 66, 1.05, 1.3)
wave_of_pressure("wave-two.wav", 3.2, 74, 1.5, 1.7)

# Embers far off: a low breath and a few soft ticks.
s = 7.5
fire = noise(s, 80, 380, -0.7) * wander(s, 2.5, 0.5)
for _ in range(38):
    add(fire, pan(knock(0.05, rng.uniform(260, 700), 90) * rng.uniform(0.05, 0.28), rng.uniform(-0.7, 0.7)), rng.uniform(0, s - 0.1))
calm("embers.wav", fire, -24)

# Steam: three slow breaths of an engine that waits.
s = 3.6
x = t(s)
steam = np.zeros((2, len(x)))
for at, loud in ((0.0, 1), (1.05, 0.85), (2.05, 0.7)):
    add(steam, noise(1.4, 140, 1100, -0.6) * shape(1.4, 0.16, 1.1) * loud, at)
save("steam.wav", room(steam, 1.2, 0.2), 0.5)

# The shipyard far below: two hammer blows on a hull.
x = np.zeros((2, int(2.6 * R)))
for at, loud, side in ((0.1, 1, 0.4), (0.92, 0.7, 0.5)):
    add(x, pan(knock(1.4, 392, 5.5) * loud, side), at)
save("hammer.wav", room(x, 1.8, 0.45), 0.4)

# A clock on the wall.
x = np.zeros((2, int(1.4 * R)))
for at, hz in ((0.02, 620), (0.72, 540)):
    add(x, pan(knock(0.12, hz, 60), -0.3), at)
save("clock.wav", room(x, 0.5, 0.15), 0.35)

# Sheets of paper that sink and settle.
s = 2.8
x = t(s)
rustle = noise(s, 300, 1900, -0.5) * wander(s, 16) ** 2 * np.interp(x, [0, 0.3, 1.8, 2.8], [0, 1, 0.45, 0])[None]
for at in (0.9, 1.45, 2.1):
    add(rustle, pan(boom(0.2, 210, 140, 32) * 0.35, rng.uniform(-0.5, 0.5)), at)
save("paper.wav", room(rustle, 0.5, 0.1), 0.4)

# A quiet river against stone steps.
s = 8.5
river = noise(s, 110, 620, -0.6) * wander(s, 1.6, 0.45)
for _ in range(16):
    n = t(0.16)
    drop = np.sin(2 * np.pi * np.cumsum(rng.uniform(330, 560) + 900 * n) / R) * np.exp(-n * 24) * np.clip(n / 0.006, 0, 1)
    add(river, pan(drop * rng.uniform(0.05, 0.2), rng.uniform(-0.6, 0.6)), rng.uniform(0, s - 0.3))
calm("river.wav", river, -24)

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
