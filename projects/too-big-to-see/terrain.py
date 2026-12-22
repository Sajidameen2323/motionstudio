"""Turns the USGS heights in data/ripples.tif into what the film needs. Run: python terrain.py
public/ripples.bin: heights in centimetres above BASE, 1800 x 1800, 3 m apart, north at the top.
public/ripples.png: red is sunlight with soft shadows, green is open sky."""
import json
from pathlib import Path
import numpy as np
from PIL import Image

here = Path(__file__).parent
z = np.asarray(Image.open(here / "data/ripples.tif")).astype("f4")
CELL, HIGHER = 3.0, 1.55
# Where the camera lands: the trough below the tallest free-standing ripple in this field.
FOOT = (1004, 1008)


def blur(a, k):
    for _ in range(3):
        for ax in (0, 1):
            c = np.cumsum(np.concatenate([np.repeat(np.take(a, [0], ax), k + 1, ax), a, np.repeat(np.take(a, [-1], ax), k, ax)], ax), ax, dtype="f8")
            n = a.shape[ax]
            a = ((np.take(c, range(2 * k + 1, 2 * k + 1 + n), ax) - np.take(c, range(n), ax)) / (2 * k + 1)).astype("f4")
    return a


# A farm yard and two places where the survey left stripes: smoothed over.
Y, X = np.mgrid[0:1800, 0:1800]
soft = blur(z, 4)
for x, y, rx, ry in ((979, 987, 17, 9), (1080, 998, 26, 13), (1078, 1002, 10, 14)):
    w = np.clip(1.6 - 1.6 * np.hypot((X - x) / rx, (Y - y) / ry), 0, 1)
    z = z * (1 - w) + soft * w

e = z * HIGHER
az, alt = np.radians(158), np.radians(14)
ux, uy = np.sin(az), -np.cos(az)  # in the picture, down is south


def shifted(dx, dy):
    return e[np.clip(np.arange(1800) + dy, 0, 1799)][:, np.clip(np.arange(1800) + dx, 0, 1799)]


over = np.full(z.shape, -9, "f4")
for s in np.unique(np.round(np.geomspace(1, 260, 90))):
    over = np.maximum(over, (shifted(round(ux * s), round(uy * s)) - e) / (s * CELL) - np.tan(alt))
sun = blur(np.clip(0.5 - over / 0.09, 0, 1), 1)
sky = np.zeros(z.shape, "f4")
for k in range(12):
    t = 2 * np.pi * k / 12
    top = np.zeros(z.shape, "f4")
    for s in (1, 2, 3, 5, 8, 13, 21, 34):
        top = np.maximum(top, (shifted(round(np.cos(t) * s), round(np.sin(t) * s)) - e) / (s * CELL))
    sky += 1 - top / np.sqrt(1 + top * top)
BASE = 850.0
np.clip((z - BASE) * 100, 0, 65535).astype("<u2").tofile(here / "public/ripples.bin")
Image.fromarray(np.dstack([sun * 255, sky / 12 * 255, sky * 0]).astype("u1")).save(here / "public/ripples.png")
json.dump({"size": 1800, "cell": CELL, "foot": FOOT, "base": BASE, "higher": HIGHER, "ground": round(float(z[FOOT[1], FOOT[0]]), 2)}, open(here / "terrain.json", "w"), indent=1)
crest = z[1008:1048, 1004]
print("crest above trough", crest.max() - z[1000:1016, 1004].min(), "at row", 1008 + int(crest.argmax()))
for x in range(960, 1080, 6):
    r = z[992:1024, x]
    print(x, "X", (x - 1004) * 3, "trough Y", (1008 - 992 - int(r.argmin())) * 3, round(float(r.min()), 1), end=" | ")
