"""Turns NOAA's ETOPO 2022 grid (med.npz, and gap.npz at 15 seconds) into what the film needs. Run: python relief.py <folder with both>"""
import heapq, json, sys
from pathlib import Path
import numpy as np
from PIL import Image

src = Path(sys.argv[1]); out = Path(__file__).parent / "public"
d = np.load(src / "med.npz"); z = d["z"][::-1].astype("f4"); lat = d["lat"][::-1]; lon = d["lon"]
H, W = z.shape
resize = lambda a, w, h: np.asarray(Image.fromarray(a.astype("f4"), "F").resize((w, h), Image.BICUBIC))
blur = lambda a, k: resize(np.asarray(Image.fromarray(a.astype("f4"), "F").resize((max(2, a.shape[1] // k), max(2, a.shape[0] // k)), Image.BOX)), a.shape[1], a.shape[0])
COS = np.cos(np.radians(37))

def bake(h, cell, exaggerated):
    """Soft sun shadow and ambient occlusion. `cell` is the size of one sample in degrees of latitude."""
    e = h * exaggerated / 111000
    def shifted(dx, dy):
        ys = np.clip(np.arange(h.shape[0]) + dy, 0, h.shape[0] - 1); xs = np.clip(np.arange(h.shape[1]) + dx, 0, h.shape[1] - 1)
        return e[ys][:, xs]
    # The sun stands in the south-east, low.
    a = np.radians(52); ux, uy = np.cos(a), np.sin(a); rise = np.tan(np.radians(27))
    over = np.full(h.shape, -9, "f4")
    for s in np.unique(np.round(np.geomspace(1, 220 * 0.0167 / cell / 2, 70))):
        over = np.maximum(over, (shifted(round(ux * s), round(uy * s)) - e) / (s * cell) - rise)
    sun = np.clip(0.5 - over / 0.3, 0, 1)
    sky = np.zeros(h.shape, "f4")
    for k in range(12):
        t = 2 * np.pi * k / 12; top = np.zeros(h.shape, "f4")
        for s in (1, 2, 3, 5, 8, 13, 21, 34, 55):
            top = np.maximum(top, (shifted(round(np.cos(t) * s), round(np.sin(t) * s)) - e) / (s * cell))
        sky += 1 - top / np.sqrt(1 + top * top)
    return sun, sky / 12

# Which water each place belongs to, grown a little over the coast: 1 Atlantic, 2 west, 3 east, 4 others.
LON, LAT = np.meshgrid(lon, lat)
sea = z < 0
seen = np.zeros(z.shape, bool); todo = [(int((47.5 - 45) * 60), 60), (int((47.5 - 38.5) * 60), int((6 + 12) * 60)), (int((47.5 - 43.5) * 60), int((34 + 12) * 60))]
for p in todo: seen[p] = True
while todo:
    y, x = todo.pop()
    for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
        if 0 <= yy < H and 0 <= xx < W and sea[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; todo.append((yy, xx))
basin = np.zeros(z.shape, "u1")
east = (LON - 11.0) * (38.2 - 37.0) - (LAT - 37.0) * (15.65 - 11.0) > 0  # south-east of the line Tunis - Messina
east = np.where(LON > 15.65, (LAT < 41.2) | (LON > 16.2) | (LON - 15.65 > 0), east) | ((LAT > 42.2) & (LON > 12.2)) | ((LAT < 37) & (LON > 10))
basin[seen] = np.where(east, 3, 2)[seen]
basin[seen & (LON < -5.62)] = 1
basin[seen & (LAT > 43) & (LON < 0)] = 1
basin[seen & (LAT > 40.35) & (LON > 26.3)] = 4
basin[seen & (LAT < 30.4) & (LON > 32)] = 4
for _ in range(7):
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        basin = np.where(basin == 0, np.roll(basin, (dy, dx), (0, 1)), basin)

# The way the flood took: the easiest way down from the strait, as distance along it and distance from it.
y0, y1, x0, x1 = [int(v) for v in ((47.5 - 40.2) * 60, (47.5 - 35) * 60, (-6.3 + 12) * 60, (6.5 + 12) * 60)]
g = z[y0:y1, x0:x1]; cost = np.exp(np.clip(g, -3000, 400) / 500) + 0.03; cost[g > 0] = 60
start = (int((47.5 - 35.93) * 60) - y0, int((-5.95 + 12) * 60) - x0); end = (int((47.5 - 38.6) * 60) - y0, int((5.0 + 12) * 60) - x0)
best = np.full(g.shape, np.inf); best[start] = 0; before = {}; heap = [(0.0, start)]
while heap:
    c, p = heapq.heappop(heap)
    if p == end: break
    if c > best[p]: continue
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            q = (p[0] + dy, p[1] + dx)
            if (dy or dx) and 0 <= q[0] < g.shape[0] and 0 <= q[1] < g.shape[1]:
                n = c + cost[q] * (dy * dy + dx * dx) ** 0.5
                if n < best[q]: best[q] = n; before[q] = p; heapq.heappush(heap, (n, q))
way = [end]
while way[-1] != start: way.append(before[way[-1]])
way = np.array(way[::-1], float)
for _ in range(260): way[1:-1] = (way[:-2] + 2 * way[1:-1] + way[2:]) / 4
way = np.c_[lon[0] + (way[:, 1] + x0) / 60, 47.5 - (way[:, 0] + y0) / 60]
way = way[np.unique(np.r_[0:len(way):4, len(way) - 1])]
along = np.r_[0, np.cumsum(np.hypot(np.diff(way[:, 0]) * COS, np.diff(way[:, 1])))]
fw, fh = W // 3, H // 3
X, Y = np.meshgrid(np.linspace(lon[0], lon[-1], fw), np.linspace(lat[0], lat[-1], fh)); near = np.full(X.shape, 99, "f4"); s = np.zeros(X.shape, "f4")
for i in range(len(way) - 1):
    ax, ay = way[i]; bx, by = way[i + 1]; vx, vy = (bx - ax) * COS, by - ay; L = vx * vx + vy * vy
    t = np.clip((((X - ax) * COS) * vx + (Y - ay) * vy) / L, 0, 1); px, py = (X - ax) * COS - t * vx, (Y - ay) - t * vy
    dist = np.hypot(px, py); side = np.sign(vx * py - vy * px); closer = dist < np.abs(near)
    near = np.where(closer, dist * side, near); s = np.where(closer, along[i] + t * L ** 0.5, s)

# Without kinks, or the white water would break where the way bends.
for _ in range(3):
    s = blur(s, 5)
    near = np.where(np.abs(near) < 1.2, blur(near, 3), near)
sun, sky = bake(z, 1 / 60, 11)
z.astype("<i2").tofile(out / "med.bin")
Image.fromarray(np.dstack([sun * 255, sky * 255, basin * 50]).astype("u1")).save(out / "med.png")
np.dstack([s, near]).astype("<f4").tofile(out / "flow.bin")

# The strait, four times finer, and smoothed to half a cell. Below that the rock is made up, a few metres high.
UP = 2; q = np.load(src / "gap.npz"); p = q["z"][::-1].astype("f4"); glat = q["lat"][::-1]; glon = q["lon"]
h = resize(p, p.shape[1] * UP, p.shape[0] * UP); cell = 1 / 240 / UP
rng = np.random.default_rng(5); ridges = np.zeros(h.shape, "f4"); size, amount = 24, 1.0
while size >= 3:
    n = resize(rng.normal(size=(h.shape[0] // size + 2, h.shape[1] // size + 2)), h.shape[1], h.shape[0])
    ridges += amount * (0.9 - np.abs(n) * 1.5); size = size // 2 + (size == 3); amount *= 0.55
    if size < 4: break
relief = np.sqrt(np.maximum(blur((h - blur(h, 60)) ** 2, 40), 0))
edge = np.minimum.reduce([np.arange(h.shape[0])[:, None] * np.ones((1, h.shape[1])), np.arange(h.shape[1])[None] * np.ones((h.shape[0], 1)), np.arange(h.shape[0])[::-1, None] * np.ones((1, h.shape[1])), np.arange(h.shape[1])[None, ::-1] * np.ones((h.shape[0], 1))])
fade = np.clip(edge / 90, 0, 1)
h = h + ridges * np.where(h > -20, 3 + relief * 0.08, 2 + relief * 0.03) * fade * np.clip(np.abs(h) / 60 + 0.25, 0, 1)
sun, sky = bake(h, cell, 7)
h.astype("<i2").tofile(out / "gap.bin")
rows = np.clip(np.round((lat[0] - np.linspace(glat[0], glat[-1], h.shape[0])) * 60), 0, H - 1).astype(int); cols = np.clip(np.round((np.linspace(glon[0], glon[-1], h.shape[1]) - lon[0]) * 60), 0, W - 1).astype(int)
b = basin[rows][:, cols]
Image.fromarray(np.dstack([sun * 255, sky * 255, b * 50]).astype("u1")).save(out / "gap.png")
box = lambda x0, y0, w, h: {"west": round(-12 + x0 / 60, 5), "north": round(47.5 + 0.00833 - y0 / 60, 5), "east": round(-12 + (x0 + w) / 60, 5), "south": round(47.5 + 0.00833 - (y0 + h) / 60, 5)}
json.dump({"med": {"w": W, "h": H, **box(0, 0, W, H)}, "gap": {"w": h.shape[1], "h": h.shape[0], "west": round(float(glon[0]) - 1 / 480, 5), "north": round(float(glat[0]) + 1 / 480, 5), "east": round(float(glon[-1]) + 1 / 480, 5), "south": round(float(glat[-1]) - 1 / 480, 5)}, "flow": {"w": fw, "h": fh, "length": round(float(along[-1]), 3)},
           "way": [[round(float(a), 3), round(float(c), 3)] for a, c in way[::3]]}, open(out.parent / "relief.json", "w"), indent=1)
print(h.shape, along[-1]); Image.fromarray(np.dstack([sun * sky * 255] * 3).astype("u1")).save(src / "gapshade.png")
m = np.asarray(Image.open(out / "med.png").resize((1470, 540))); Image.fromarray(m).save(src / "medshade.png")
