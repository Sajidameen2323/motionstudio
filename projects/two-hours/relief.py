"""Turns NOAA's ETOPO 2022 grid (io.dods, 1 minute) into what the film needs. Run: python relief.py <folder with io.dods>
heights io.bin, shadows io.png, and hours.bin: when the wave reaches each place, worked out from the depth (speed = root of g x depth)."""
import heapq, json, sys
from pathlib import Path
import numpy as np
from PIL import Image

src = Path(sys.argv[1]); out = Path(__file__).parent / "public"
raw = (src / "io.dods").read_bytes(); raw = raw[raw.index(b"\nData:\n") + 7:]
H, W = 1381, 1681
z = np.frombuffer(raw, ">f4", H * W, 8).reshape(H, W).astype("f4")
rest = raw[8 + H * W * 4:]; lat = np.frombuffer(rest, ">f8", H, 8); lon = np.frombuffer(rest, ">f8", W, 8 + H * 8 + 8)
assert abs(lat[0] + 3) < 0.02 and abs(lon[0] - 74) < 0.02, (lat[0], lon[0])
z = z[::-1]; lat = lat[::-1]
resize = lambda a, w, h: np.asarray(Image.fromarray(a.astype("f4"), "F").resize((w, h), Image.BICUBIC))

# Soft sun shadow and light from the sky. The sun is low in the east, as it was.
e = z * 12 / 111000; cell = 1 / 60
def shifted(dx, dy):
    ys = np.clip(np.arange(H) + dy, 0, H - 1); xs = np.clip(np.arange(W) + dx, 0, W - 1); return e[ys][:, xs]
a = np.radians(-28); rise = np.tan(np.radians(26)); over = np.full(z.shape, -9, "f4")
for s in np.unique(np.round(np.geomspace(1, 120, 45))): over = np.maximum(over, (shifted(round(np.cos(a) * s), round(np.sin(a) * s)) - e) / (s * cell) - rise)
sun = np.clip(0.5 - over / 0.3, 0, 1); sky = np.zeros(z.shape, "f4")
for k in range(10):
    t = 2 * np.pi * k / 10; top = np.zeros(z.shape, "f4")
    for s in (1, 2, 4, 8, 16, 32): top = np.maximum(top, (shifted(round(np.cos(t) * s), round(np.sin(t) * s)) - e) / (s * cell))
    sky += 1 - top / np.sqrt(1 + top * top)

# The wave's way, on a grid of 4 minutes, from the line that broke (after USGS: from the epicentre some 1,300 km north).
F = 4; h, w = H // F, W // F
depth = z[:h * F, :w * F].reshape(h, F, w, F).mean((1, 3)); la = lat[:h * F].reshape(h, F).mean(1); lo = lon[:w * F].reshape(w, F).mean(1)
speed = np.where(depth < -2, np.sqrt(9.81 * np.maximum(-depth, 12)), 0) * 3.6  # km/h
line = [(3.0, 95.2), (5.0, 93.6), (7.0, 92.7), (9.0, 92.2), (11.5, 92.0), (13.0, 92.3)]
hours = np.full((h, w), np.inf); heap = []
for (a1, o1), (a2, o2) in zip(line, line[1:]):
    for t in np.linspace(0, 1, 80):
        y = int(np.argmin(abs(la - (a1 + t * (a2 - a1))))); x = int(np.argmin(abs(lo - (o1 + t * (o2 - o1)))))
        if hours[y, x] > 0: hours[y, x] = 0; heap.append((0.0, y, x))
heapq.heapify(heap); near = [(dy, dx) for dy in range(-3, 4) for dx in range(-3, 4) if np.gcd(dy, dx) == 1]
km = F / 60 * 111.2; cos = np.cos(np.radians(la)); S = speed.tolist(); T = hours.tolist()
while heap:
    c, y, x = heapq.heappop(heap)
    if c > T[y][x]: continue
    v = S[y][x]
    for dy, dx in near:
        yy, xx = y + dy, x + dx
        if 0 <= yy < h and 0 <= xx < w and S[yy][xx] > 0 and S[y + dy // 2 if dy > 0 else y - (-dy) // 2][x + dx // 2 if dx > 0 else x - (-dx) // 2] > 0:
            n = c + km * ((dy * dy) + (dx * cos[y]) ** 2) ** 0.5 * 2 / (v + S[yy][xx])
            if n < T[yy][xx]: T[yy][xx] = n; heapq.heappush(heap, (n, yy, xx))
hours = np.array(T)
for name, a1, o1 in (("Kalmunai", 7.4, 82.0), ("Trincomalee", 8.6, 81.4), ("Galle", 5.9, 80.2), ("Peraliya", 6.15, 79.9), ("Banda Aceh", 5.6, 95.2)):
    y = int(np.argmin(abs(la - a1))); x = int(np.argmin(abs(lo - o1))); print(name, round(float(hours[max(0, y - 1):y + 2, max(0, x - 1):x + 2].min()), 2), "h")
# Land takes the time of the nearest water, so that the front does not tear at the coast.
hours[~np.isfinite(hours)] = 99
for _ in range(40):
    m = np.minimum.reduce([np.roll(hours, d, ax) for d in (1, -1) for ax in (0, 1)]); hours = np.where(hours > 90, np.where(m < 90, m + 0.02, 99), hours)
z.astype("<i2").tofile(out / "io.bin"); np.minimum(hours, 20).astype("<f4").tofile(out / "hours.bin")
Image.fromarray(np.dstack([sun * 255, sky * 25.5, sun * 0]).astype("u1")).save(out / "io.png")
json.dump({"w": W, "h": H, "hw": w, "hh": h, "west": float(lon[0]) - 1 / 120, "north": float(lat[0]) + 1 / 120, "east": float(lon[-1]) + 1 / 120, "south": float(lat[-1]) - 1 / 120}, open(out.parent / "relief.json", "w"), indent=1)
shade = np.clip(sun * 0.7 + 0.3, 0, 1) * sky / 10 * np.where(z > 0, 255, 150); Image.fromarray(shade.astype("u1")).resize((840, 690)).save(src / "shade.png")
