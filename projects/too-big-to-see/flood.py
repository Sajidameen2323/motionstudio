"""Lets the lake run out over the real passes north of the ripple field, and stores what the film needs. Run: python flood.py
data/overview.tif holds USGS heights, 20 m apart. The water follows a simple flow model (heights, friction, no more): a picture, not a study.
public/valley.bin: heights in decimetres above 800 m, 700 x 800, north at the top.
public/flood.png: moments of the flood side by side, 8 to a row. Red is depth (square root, 1 = 400 m). Green and blue are the speed to the east and to the south (0.5 = none, 1 = 40 m/s)."""
import json
from pathlib import Path
import numpy as np
from PIL import Image

here = Path(__file__).parent
z = np.asarray(Image.open(here / "data/overview.tif")).astype("f4")
((z - 800) * 10).clip(0, 65535).astype("<u2").tofile(here / "public/valley.bin")
H, W = z.shape
g = (z[0::2, 0::2] + z[1::2, 0::2] + z[0::2, 1::2] + z[1::2, 1::2]) / 4  # 40 m
h, w = g.shape
Y, X = np.mgrid[0:h, 0:w]
TOP, LOW = 1215.0, 905.0
# North and east of the divide the lake still stands high. The basin in the south-west has already emptied.
ridge = 88 + 0 * X
d = np.where((Y < ridge) | (X > 226), np.maximum(TOP - g, 0), np.maximum(LOW - g, 0)).astype("f4")
qx, qy = np.zeros((h, w + 1), "f4"), np.zeros((h + 1, w), "f4")
DX, G, N = 40.0, 9.81, 0.045
MOMENTS, STEP = 32, 21.0
high = d > np.maximum(LOW - g, 0) + 1  # the lake itself: no front runs over it
arrival = np.where(high, -10.0, 60.0).astype("f4")
EASE = 0.85  # how much a flow keeps of itself; the rest comes from its neighbours, which keeps the model calm
FAST = 42.0
shots = []
t = 0.0
for k in range(MOMENTS):
    until = t + (STEP if k else 0)
    while t < until:
        dt = min(0.4 * DX / np.sqrt(G * max(1, d.max())), until - t + 1e-3)
        s = g + d
        # Flow between neighbours, slowed by friction (Bates, Horritt and Fewtrell).
        f = np.maximum(s[:, 1:], s[:, :-1]) - np.maximum(g[:, 1:], g[:, :-1])
        f = np.maximum(f, 0)
        q = EASE * qx[:, 1:-1] + (1 - EASE) * (qx[:, :-2] + qx[:, 2:]) / 2
        qx[:, 1:-1] = np.where(f > 0.05, (q - G * f * dt * (s[:, 1:] - s[:, :-1]) / DX) / (1 + G * dt * N * N * np.abs(q) / np.maximum(f, 0.05) ** (7 / 3)), 0)
        qx[:, 1:-1] = np.clip(qx[:, 1:-1], -FAST * f, FAST * f)
        f = np.maximum(np.maximum(s[1:], s[:-1]) - np.maximum(g[1:], g[:-1]), 0)
        q = EASE * qy[1:-1] + (1 - EASE) * (qy[:-2] + qy[2:]) / 2
        qy[1:-1] = np.where(f > 0.05, (q - G * f * dt * (s[1:] - s[:-1]) / DX) / (1 + G * dt * N * N * np.abs(q) / np.maximum(f, 0.05) ** (7 / 3)), 0)
        qy[1:-1] = np.clip(qy[1:-1], -FAST * f, FAST * f)
        # Never more than there is.
        out = (np.maximum(qx[:, 1:], 0) + np.maximum(-qx[:, :-1], 0) + np.maximum(qy[1:], 0) + np.maximum(-qy[:-1], 0)) * dt / DX
        share = np.minimum(1, d / np.maximum(out, 1e-6))
        qx[:, 1:] *= np.where(qx[:, 1:] > 0, share, 1); qx[:, :-1] *= np.where(qx[:, :-1] < 0, share, 1)
        qy[1:] *= np.where(qy[1:] > 0, share, 1); qy[:-1] *= np.where(qy[:-1] < 0, share, 1)
        d += (qx[:, :-1] - qx[:, 1:] + qy[:-1] - qy[1:]) * dt / DX
        d = np.maximum(d, 0)
        # The rest of the lake stands behind the north edge and sinks. The south edge lets water go.
        level = TOP - 0.16 * t
        d[:2] = np.maximum(level - g[:2], 0)
        d[-3:] = np.minimum(d[-3:], np.maximum(LOW - g[-3:], 0))
        t += dt
        fast = np.hypot((qx[:, :-1] + qx[:, 1:]) / 2, (qy[:-1] + qy[1:]) / 2) / np.maximum(d, 0.5) > 3
        arrival = np.where((arrival > 59) & fast & (d > 0.4), t / STEP, arrival)
    vx, vy = (qx[:, :-1] + qx[:, 1:]) / 2, (qy[:-1] + qy[1:]) / 2
    speed = np.hypot(vx, vy) / np.maximum(d, 0.5)
    way = [np.where(d > 0.2, v / np.maximum(d, 0.5), 0) for v in (vx, vy)]
    for _ in range(3):  # what the eye would see from an aeroplane, not every eddy
        way = [(4 * v + np.roll(v, 1, 0) + np.roll(v, -1, 0) + np.roll(v, 1, 1) + np.roll(v, -1, 1)) / 8 for v in way]
    shots.append(np.dstack([np.sqrt(np.clip(d / 400, 0, 1)), *(np.clip(v / 80 + 0.5, 0, 1) for v in way)]))
    if k % 8 == 0:
        print(k, round(t), "deepest", round(float(d.max())), "fastest", round(float(speed[d > 1].max()), 1), "wet south", round(float((d[ridge[0, 0] + 20:] > 0.5).mean()), 2), flush=True)
rows = [np.concatenate(shots[i:i + 8], 1) for i in range(0, MOMENTS, 8)]
Image.fromarray((np.concatenate(rows, 0) * 255).round().astype("u1")).save(here / "public/flood.png")
# When the front reaches each place, in moments, so that its edge can move evenly between two of them.
for _ in range(4):
    near = np.min([np.roll(arrival, s, a) for s in (1, -1) for a in (0, 1)], 0)
    arrival = np.where((arrival > 59) & (near < 59), near + 0.3, arrival)
for _ in range(2):
    arrival = np.where(high, -10, (4 * arrival + sum(np.roll(arrival, s, a) for s in (1, -1) for a in (0, 1))) / 8)
((arrival + 10) * 900).clip(0, 65535).astype("<u2").tofile(here / "public/arrival.bin")
print(w, h)
