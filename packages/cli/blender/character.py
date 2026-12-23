"""Sculpts a MotionStudio character as a 3D model, from the same design that the engine draws. Run by `ms cast`.

Sizes are the drawing units of the engine: Juno is about 740 tall, x is right, y is up, z comes towards the viewer. Every part
sits around the joint it moves on, and the engine places it: the head around its middle, the body on the hips, a hand around
its palm. Shapes are distance fields, so that they melt into each other like clay, and are turned into meshes by OpenVDB.
Colour and soft shade are stored in the vertices. The file is a hundredth of that size.
"""
import json
import math
import os
import re

import bpy
import numpy as np
import openvdb

with open(os.environ["MOTIONSTUDIO_JOB"], encoding="utf-8") as _file:
    JOB = json.load(_file)
D = JOB["design"]
P, FACE, OUTFIT = D["proportions"], D["face"], D["outfit"]
W, H = P["headWidth"], P["headHeight"]
BW, BH, LIMBS, BELLY = P["bodyWidth"], P["bodyHeight"], P["limbs"], P["belly"]
HAND = 0.4 + 0.6 * LIMBS

WHITE, GOLD, STEEL = "#FFFDF7", "#E9A92C", "#8E95A3"
FAR = 1e3


# --- Colours ---------------------------------------------------------------------------------------------------------

def rgb(value):
    return np.array([int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def tint(a, b, amount):
    a, b = (rgb(c) if isinstance(c, str) else c for c in (a, b))
    return a + (b - a) * amount


def linear(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


C = {name: rgb(value) for name, value in D["colors"].items()}
SKIN, HAIR, TOP, TRIM, BOTTOM, SHOES, HAT, INK = (C[k] for k in ("skin", "hair", "top", "trim", "bottom", "shoes", "hat", "ink"))
DARK_TOP = tint(TOP, INK, 0.28)


# --- Distance fields -------------------------------------------------------------------------------------------------

def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def ball(p, centre, radii):
    q = [(p[i] - centre[i]) for i in range(3)]
    near = np.sqrt(sum((q[i] / radii[i]) ** 2 for i in range(3)))
    steep = np.sqrt(sum((q[i] / radii[i] ** 2) ** 2 for i in range(3)))
    return near * (near - 1) / np.maximum(steep, 1e-6)


def stick(p, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float)
    along = b - a
    t = np.clip(sum((p[i] - a[i]) * along[i] for i in range(3)) / max(1e-6, along @ along), 0, 1)
    return np.sqrt(sum((p[i] - a[i] - along[i] * t) ** 2 for i in range(3))) - (ra + (rb - ra) * t)


def polygon(x, y, points):
    """Signed distance to a polygon in the plane, negative inside."""
    best, sign = np.full(np.broadcast(x, y).shape, 1e18), np.ones(np.broadcast(x, y).shape)
    for i, (ax, ay) in enumerate(points):
        bx, by = points[i - 1]
        ex, ey, wx, wy = bx - ax, by - ay, x - ax, y - ay
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
        best = np.minimum(best, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        c1, c2, c3 = y >= ay, y < by, ex * wy > ey * wx
        sign = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -sign, sign)
    return sign * np.sqrt(best)


def curve(points, count=14):
    """A soft line through points, each with its thickness as the last number."""
    points = np.array(points, float)
    if len(points) == 2:
        return points
    padded = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
    out = []
    for i in range(1, len(padded) - 2):
        a, b, c, d = padded[i - 1:i + 3]
        for t in np.linspace(0, 1, max(2, count // (len(points) - 1)), endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array([*out, points[-1]])


class Clay:
    """A field on a grid. Things are added where they are, so many small ones cost little."""

    def __init__(self, low, high, step):
        self.low, self.step = np.array(low, float), step
        self.axes = [np.arange(low[i], high[i] + step, step, dtype=np.float32) for i in range(3)]
        self.field = np.full([len(axis) for axis in self.axes], FAR, dtype=np.float32)

    @property
    def p(self):
        return self.axes[0][:, None, None], self.axes[1][None, :, None], self.axes[2][None, None, :]

    def _near(self, low, high):
        cut = tuple(slice(max(0, int((low[i] - self.low[i]) // self.step)), max(0, int((high[i] - self.low[i]) // self.step) + 2)) for i in range(3))
        x, y, z = (axis[s] for axis, s in zip(self.axes, cut))
        return cut, (x[:, None, None], y[None, :, None], z[None, None, :])

    def add(self, made, k=0.0):
        self.field = smin(self.field, made, k).astype(np.float32)
        return self

    def cut(self, made, k=0.0):
        self.field = smax(self.field, -made, k).astype(np.float32)
        return self

    def keep(self, made, k=0.0):
        self.field = smax(self.field, made, k).astype(np.float32)
        return self

    def blob(self, centre, radii, k=0.0):
        radii = (radii,) * 3 if np.isscalar(radii) else radii
        room = k + 3 * self.step
        cut, p = self._near([centre[i] - radii[i] - room for i in range(3)], [centre[i] + radii[i] + room for i in range(3)])
        self.field[cut] = smin(self.field[cut], ball(p, centre, radii), k)
        return self

    def rope(self, points, k=0.0, count=14, ribs=0.0, every=12.0):
        """A tube along a soft line. `ribs` makes it bumpy, as a twisted lock is."""
        line = curve(points, count)
        own = np.full(self.field.shape, FAR, dtype=np.float32) if k > 0 else self.field
        length = 0.0
        for a, b in zip(line[:-1], line[1:]):
            gone, length = length, length + float(np.linalg.norm(b[:3] - a[:3]))
            ra, rb = (r + ribs * math.sin(at / every * 2 * math.pi) for r, at in ((a[3], gone), (b[3], length)))
            room = max(ra, rb) + k + 3 * self.step
            cut, p = self._near(np.minimum(a[:3], b[:3]) - room, np.maximum(a[:3], b[:3]) + room)
            own[cut] = np.minimum(own[cut], stick(p, a[:3], b[:3], ra, rb))
        if k > 0:
            self.field = smin(self.field, own, k)
        return self

    def at(self, points):
        q = (points - self.low) / self.step
        size = np.array(self.field.shape)
        outside = ((q < 0) | (q > size - 1)).any(axis=1)
        q = np.clip(q, 0, size - 1.001)
        i = q.astype(int)
        f = q - i
        total = 0
        for corner in range(8):
            o = np.array([(corner >> n) & 1 for n in range(3)])
            weight = np.prod(np.where(o, f, 1 - f), axis=1)
            total = total + weight * self.field[i[:, 0] + o[0], i[:, 1] + o[1], i[:, 2] + o[2]]
        return np.where(outside, FAR, total)


# --- Meshes ----------------------------------------------------------------------------------------------------------

MADE = []
_materials = {}


def material(kind, image=None):
    name = kind if image is None else f"{kind}_{image.name}"
    if name not in _materials:
        made = bpy.data.materials.new(name)
        made.use_nodes = True
        nodes = made.node_tree
        surface = next(node for node in nodes.nodes if node.type == "BSDF_PRINCIPLED")
        colour = nodes.nodes.new("ShaderNodeVertexColor")
        colour.layer_name = "Color"
        if image is None:
            nodes.links.new(colour.outputs["Color"], surface.inputs["Base Color"])
        else:
            picture = nodes.nodes.new("ShaderNodeTexImage")
            picture.image = image
            nodes.links.new(picture.outputs["Color"], surface.inputs["Base Color"])
        _materials[name] = made
    return _materials[name]


def give(name, points, faces, kind, colour, shade=None, uv=None, image=None, flat=False):
    """Makes an object. `colour` is one colour, or a function of points and normals that gives one for each."""
    mesh = bpy.data.meshes.new(name)
    # Blender: z is up and the front is -y. The exporter turns it back.
    turned = np.column_stack([points[:, 0], -points[:, 2], points[:, 1]]) * 0.01
    mesh.from_pydata(turned.tolist(), [], [list(map(int, face)) for face in faces])
    mesh.validate()
    mesh.update()
    if not flat:
        mesh.shade_smooth()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    count = len(mesh.vertices)
    where = np.empty(count * 3)
    mesh.vertices.foreach_get("co", where)
    where = where.reshape(-1, 3)
    where = np.column_stack([where[:, 0], where[:, 2], -where[:, 1]]) * 100
    normals = np.empty(count * 3)
    mesh.vertices.foreach_get("normal", normals)
    normals = normals.reshape(-1, 3)
    normals = np.column_stack([normals[:, 0], normals[:, 2], -normals[:, 1]])
    paint = colour(where, normals) if callable(colour) else np.tile(rgb(colour) if isinstance(colour, str) else colour, (count, 1))
    paint = linear(paint)
    if shade is not None:
        dark = shade(where, normals)[:, None]
        # Shade on skin and cloth is never grey: it keeps some of the colour.
        paint = paint * (dark + (1 - dark) * 0.35 * paint / np.maximum(paint.max(axis=1, keepdims=True), 1e-4))
    layer = mesh.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    layer.data.foreach_set("color", np.column_stack([paint, np.ones(count)]).astype(np.float32).ravel())
    mesh.color_attributes.active_color = layer
    mesh.color_attributes.render_color_index = 0
    if uv is not None:
        spread = uv(where)
        loops = np.empty(len(mesh.loops), dtype=int)
        mesh.loops.foreach_get("vertex_index", loops)
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", spread[loops].astype(np.float32).ravel())
    mesh.materials.append(material(kind, image))
    MADE.append(thing)
    return thing


def shade_of(*clays, reach=26.0, strength=0.75):
    """Darkens what lies in a fold: the nearer other surfaces are along the normal, the less light comes in."""
    def shade(where, normals):
        dark = np.zeros(len(where))
        for part, weight in ((0.25, 0.3), (0.55, 0.35), (1.0, 0.35)):
            far = reach * part
            free = np.min([clay.at(where + normals * far) for clay in clays], axis=0)
            dark += weight * np.clip(1 - free / far, 0, 1)
        return 1 - strength * np.clip(dark, 0, 1)
    return shade


def sculpt(name, clay, kind, colour, most=6000, shade=None, uv=None, image=None, calm=2):
    """Turns clay into a mesh with at most so many triangles."""
    # A closed border, or a shape that touches the edge of its grid would have a hole.
    solid = np.pad(clay.field, 1, constant_values=FAR)
    grid = openvdb.FloatGrid(FAR)
    grid.copyFromArray(np.clip(solid, -20 * clay.step, 20 * clay.step))
    points, triangles, quads = grid.convertToPolygons(0.0, 0.0)
    if len(points) == 0:
        raise ValueError(f"{name} is empty")
    mesh = bpy.data.meshes.new("raw")
    mesh.from_pydata(((points - 1) * clay.step + clay.low).tolist(), [], [*map(list, triangles.tolist()), *map(list, quads.tolist())])
    raw = bpy.data.objects.new("raw", mesh)
    bpy.context.scene.collection.objects.link(raw)
    if calm:
        soft = raw.modifiers.new("Soft", "SMOOTH")
        soft.factor, soft.iterations = 0.5, calm
    size = len(triangles) + 2 * len(quads)
    if size > most:
        less = raw.modifiers.new("Less", "DECIMATE")
        less.ratio = most / size
    ready = bpy.data.meshes.new_from_object(raw.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    where = np.array([v.co[:] for v in ready.vertices])
    faces = [list(face.vertices) for face in ready.polygons]
    # Outwards, whichever way the library wound them.
    centre = np.array([where[f].mean(axis=0) for f in faces])
    cross = np.array([np.cross(where[f[1]] - where[f[0]], where[f[2]] - where[f[0]]) for f in faces])
    unit = cross / np.maximum(np.linalg.norm(cross, axis=1, keepdims=True), 1e-9)
    if np.mean(clay.at(centre + unit * clay.step) - clay.at(centre - unit * clay.step)) < 0:
        faces = [face[::-1] for face in faces]
    bpy.data.objects.remove(raw)
    return give(name, where, faces, kind, colour, shade or shade_of(clay), uv, image)


def tube(name, points, radius, kind, colour, sides=10, closed=False, shade=None):
    """A thin round line. Points are places, or places with their own thickness."""
    line = np.array(points, float)
    radii = line[:, 3] if line.shape[1] == 4 else np.full(len(line), radius)
    line = line[:, :3]
    count = len(line)
    verts, faces = [], []
    up = np.array([0.0, 0.0, 1.0])
    for i in range(count):
        before, after = line[(i - 1) % count if closed else max(0, i - 1)], line[(i + 1) % count if closed else min(count - 1, i + 1)]
        ahead = (after - before) / max(1e-9, np.linalg.norm(after - before))
        side = np.cross(ahead, up)
        side = np.cross(ahead, (0, 1, 0)) if np.linalg.norm(side) < 0.05 else side
        side /= np.linalg.norm(side)
        over = np.cross(side, ahead)
        verts += [line[i] + radii[i] * (math.cos(a) * side + math.sin(a) * over) for a in np.linspace(0, 2 * math.pi, sides, endpoint=False)]
    for i in range(count if closed else count - 1):
        for s in range(sides):
            a, b = i * sides, ((i + 1) % count) * sides
            faces.append([a + s, a + (s + 1) % sides, b + (s + 1) % sides, b + s])
    if not closed:
        faces += [list(range(sides))[::-1], [(count - 1) * sides + s for s in range(sides)]]
    faces = [face[::-1] for face in faces]
    return give(name, np.array(verts), faces, kind, colour, shade)


# --- Head ------------------------------------------------------------------------------------------------------------

CRANIUM, CRANIUM_R = np.array([0, 12 * H, -6.0]), np.array([139 * W, 123 * H, 128.0])
FRONT = 120.0


def scalp(turn, height, off=0.0):
    """A place on the skull. `turn` 0 is the front, 90 the right of the picture. `height` 90 is the crown."""
    a, e = math.radians(turn), math.radians(height)
    way = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
    return CRANIUM + (CRANIUM_R + off) * way


def skull_field(p, off=0.0):
    made = ball(p, CRANIUM, CRANIUM_R + off)
    return smin(made, ball(p, (0, -46 * H, 12), (122 * W + off, 80 * H + off, 106 + off)), 40)


LIP = -((88 if FACE["facialHair"] in {"moustache", "boxed", "goatee"} else 76) + (H - 1) * 40)


def beard_mask(where):
    """0 to 1: how much of a trimmed beard grows at each place of the face."""
    x, y, z = np.abs(where[:, 0]) / W, where[:, 1], where[:, 2]
    kind = FACE["facialHair"]
    if kind not in {"boxed", "goatee"}:
        return np.zeros(len(where))
    lip = LIP + 23 * H
    line = np.interp(x, [0, 26, 52, 70], [lip - 1, lip + 3, lip - 9, lip - 24])
    upper = smooth((8.5 - np.abs(y - line)) / 5) * smooth((62 - x) / 14) * (z > 20)
    if kind == "goatee":
        round_chin = np.sqrt((x / 31) ** 2 + ((y + 126 * H) / 21) ** 2)
        # From under the lip down to the chin in one piece, or it would look like a second mouth.
        strip = smooth((np.interp(y, [-128 * H, -112 * H, LIP - 18], [26, 15, 11]) - x) / 5) * smooth((LIP - 17 - y) / 5) * (z > 20)
        return np.maximum.reduce([smooth((1.08 - round_chin) / 0.16) * (z > 20), strip, upper * 0.8])
    around = np.sqrt((x / 111) ** 2 + ((y + 8) / (95 * H)) ** 2)
    jaw = smooth((around - 1) / 0.09 + 0.5) * smooth((2 - y) / 22) * smooth((z + 22) / 14) * smooth((139 - x) / 6)
    beside = smooth((x - 48) / 12) * smooth((74 - x) / 14) * smooth((lip - 8 - y) / 8) * smooth((z - 20) / 10)
    soul = smooth((15 - x) / 7) * smooth((LIP - 22 - y) / 6) * (z > 20)
    return np.maximum.reduce([jaw, upper, beside * 0.9, soul])


def make_head():
    clay = Clay((-190 * W, -150 * H, -150), (190 * W, 150 * H, 175), 2.5)
    p = clay.p
    clay.add(skull_field(p))
    for side in (-1, 1):
        clay.blob((side * 74 * W, -52 * H, 78), (36, 30, 32), 30)
        clay.blob((side * 145 * W, -18, -4), (15, 32, 25), 7)
    # Where the eyes lie, the face goes in a little.
    eye = FACE["eyes"]
    for side in (-1, 1):
        clay.cut(ball(p, (side * 50 * FACE["spacing"], -4, FRONT + 14), (44 * eye, 50 * eye, 26)), 16)
    nose = FACE["nose"]
    if nose == "button":
        clay.blob((0, -43, FRONT + 3), (16, 13, 17), 11)
    elif nose == "round":
        clay.blob((0, -43, FRONT + 6), (24, 19, 24), 8)
    elif nose == "broad":
        clay.rope([(0, 2, FRONT - 8, 8), (0, -38, FRONT + 8, 13)], 12)
        clay.blob((0, -45, FRONT + 8), (18, 14, 17), 7)
        for side in (-1, 1):
            clay.blob((side * 18, -48, FRONT), (11, 9.5, 13), 7)
    else:
        clay.rope([(0, 6, FRONT - 8, 8), (0, -26, FRONT + 11, 10), (0, -43, FRONT + 17, 13)], 11)
        for side in (-1, 1):
            clay.blob((side * 12, -46, FRONT + 6), (8, 8, 11), 7)
    for side in (-1, 1):
        clay.cut(ball(p, (side * 156 * W, -17, 8), (11, 20, 15)), 5)
    full = np.stack(np.broadcast_arrays(*p), axis=-1).reshape(-1, 3)
    if FACE["facialHair"] in {"boxed", "goatee"}:
        thick = 6.5 if FACE["facialHair"] == "goatee" else 2.4
        clay.field -= (thick * beard_mask(full)).reshape(clay.field.shape).astype(np.float32)

    def colour(where, _):
        x, y, z = where.T
        paint = np.tile(SKIN, (len(where), 1))
        warm = tint(SKIN, "#D8432F", 0.42)

        def lay(amount, on):
            amount = np.clip(amount, 0, 1)[:, None]
            return paint * (1 - amount) + on * amount
        for side in (-1, 1):
            paint = lay(0.30 * np.exp(-(((x - side * 80 * W) / 27) ** 2 + ((y + 50) / 20) ** 2)) * (z > 0), warm)
        paint = lay(0.26 * np.exp(-((x / 21) ** 2 + ((y + 46) / 15) ** 2)) * (z > FRONT - 4), warm)
        paint = lay(0.2 * smooth((np.abs(x) - 139 * W) / 14), warm)
        # The lids and the skin around the eyes are a little darker.
        for side in (-1, 1):
            paint = lay(0.16 * np.exp(-(((x - side * 50 * FACE["spacing"]) / (42 * eye)) ** 4 + ((y + 2) / (50 * eye)) ** 4)) * (z > 0), tint(SKIN, INK, 0.6))
        if FACE["freckles"]:
            dots = [(-92, 40, 4), (-78, 54, 4.6), (-99, 60, 3.6), (-64, 46, 3.4), (-84, 68, 3.6), (84, 42, 4.4), (70, 55, 3.8), (90, 60, 4.2), (62, 44, 3.3), (77, 68, 3.5), (-10, 34, 3), (12, 36, 3.2)]
            for dx, dy, size in dots:
                paint = lay(0.5 * smooth((size + 1.0 - np.hypot(x - dx, y + dy)) / 2.4) * (z > 0), tint(SKIN, "#8A3F22", 0.75))
        mask = beard_mask(where)
        grain = 0.9 + 0.1 * np.sin(x * 1.9 + y * 0.7) * np.sin(y * 2.3 - x * 0.5)
        return lay(mask if FACE["facialHair"] == "goatee" else mask * grain * 0.88, HAIR)
    return clay, colour


# How far down the hair grows, by the turn away from the face in degrees.
SHORT = ([0, 38, 56, 68, 75, 87, 92, 108, 120, 180], [101, 94, 72, 34, -8, -8, 20, 20, -46, -66])
TIGHT = ([0, 38, 56, 68, 78, 88, 100, 116, 180], [104, 97, 76, 48, 14, 14, 18, -30, -52])


def base_hair(clay, off, line, k=7.0):
    x, y, z = clay.p
    turn = np.degrees(np.arctan2(np.abs(x) / W, z + 6))
    edge = np.interp(turn, *line) * H
    clay.add(smax(skull_field(clay.p, off), (edge - y) * 0.7, k))


def hair_swept(clay):
    """Short at the sides, longer on top and swept up to one side."""
    base_hair(clay, 8, SHORT)
    for row, (depth, thick, count) in enumerate([(70, 27, 6), (44, 29, 6), (8, 29, 5), (-34, 28, 5)]):
        for i in range(count):
            u = i / (count - 1) * 2 - 1
            x = (u * 92 - 8 - row * 3) * W
            y = (100 + 34 * (1 - math.exp(-row * 0.8)) - 15 * u * u) * H
            z = depth + 20 * (1 - u * u)
            # Every lock leans on the next one, and they rise towards the right.
            rise = (26 + 13 * u + 5 * math.sin(i * 2.3 + row)) * (1 - 0.12 * row)
            clay.rope([(x, y - 6, z, thick * 0.86), (x + 16, y + rise, z + 9 - row * 4, thick), (x + 54, y + rise * 1.62, z - 12, thick * 0.8), (x + 88 - 14 * u, y + rise * 1.7 + 4, z - 36, 6)], 11, 18)


def hang(turn, end, start, off=15.0, thick=22.0, wave=0.0, tip=10.0, inwards=1.0):
    """A lock from the parting over the skull, and then straight down."""
    high, low = scalp(turn, 40, off), scalp(turn, 2, off + 3)
    way = 1 if turn >= 0 else -1
    return [(*start, thick * 0.8), (*high, thick), (*low, thick),
            (low[0] * 1.03 + wave, (low[1] + end) / 2, low[2] * 1.0, thick), (low[0] * inwards - wave * 0.6, end + 18, low[2] * inwards + way * 0, thick * 0.8), (low[0] * inwards * 0.93, end, low[2] * inwards, tip)]


def hair_waves(clay):
    """A side parting and soft waves down to the collar."""
    base_hair(clay, 10, ([0, 30, 50, 62, 70, 180], [110, 100, 72, 20, -60, -80]))
    part = scalp(22, 72, 13)
    for i, turn in enumerate([64, 76, 90, 105, 121, 138, 156, 175, -64, -76, -90, -105, -121, -138, -156]):
        clay.rope(hang(turn, -146 + (i % 3) * 9, part, 15, 24, 9 * (-1) ** i, 9, 0.97), 6, 20)
    for i, (y0, y1, x1, r) in enumerate([(118, 62, -112, 25), (128, 84, -120, 25), (136, 104, -122, 24)]):
        clay.rope([(*part, 17), (10 - i * 6, y0 + 18, 112 - i * 14, r), (-62 * W, (y0 + y1) / 2 + 12, 106 - i * 14, r), (x1 * W, y1 - 14, 66 - i * 10, r * 0.94), (-146 * W, -8, 30 - i * 8, r * 0.8)], 6, 18)
    for i, r in enumerate((24, 23)):
        clay.rope([(*part, 17), (84 * W, 116 + i * 14, 92 - i * 16, r), (126 * W, 58 + i * 12, 58 - i * 12, r), (147 * W, -6, 28 - i * 10, r * 0.8)], 6, 16)


def hair_parted(clay):
    """Combed flat from a sharp side parting."""
    base_hair(clay, 9, SHORT)
    x0 = -62 * W
    for i in range(8):
        z = 92 - i * 24
        root = np.array([x0, (133 - 0.0034 * (z - 10) ** 2) * H, z * 0.92])
        rise = (26 + 8 * math.sin(i * 1.3)) * (1 if i else 0.72)
        clay.rope([(*root, 15), (x0 + 58 * W, root[1] + rise, root[2] + (12 if i == 0 else 2), 23), (52 * W, root[1] + rise * 0.72, root[2] + (6 if i == 0 else -2), 24),
                   (112 * W, root[1] - 34, root[2] * 0.86, 21), (140 * W, root[1] - 92, root[2] * 0.62 - 4, 12)], 7, 20)
        clay.rope([(x0 - 8, root[1] - 4, root[2], 12), (-106 * W, root[1] - 32, root[2] * 0.86, 17), (-138 * W, root[1] - 88, root[2] * 0.62 - 4, 11)], 7, 14)


def hair_puff(clay):
    """Pulled back smoothly into a big round puff."""
    x, y, z = clay.p
    base_hair(clay, 8, TIGHT)
    angle = np.arctan2(x, z + 26)
    clay.field += (1.5 * np.cos(angle * 30) * smooth((y - 40) / 50)).astype(np.float32)
    centre = np.array([0, 214 * H, -16.0])
    clay.blob(centre, 80, 6)
    count = 96
    for i in range(count):
        v = 1 - 2 * (i + 0.5) / count
        a = i * math.pi * (3 - math.sqrt(5))
        way = np.array([math.sqrt(1 - v * v) * math.cos(a), v, math.sqrt(1 - v * v) * math.sin(a)])
        clay.blob(centre + way * (84 + 5 * math.sin(i * 7.7)) * np.array([1.12, 0.95, 1]), 19 + 4 * math.sin(i * 3.1), 4)


def hair_locs(clay):
    """Shoulder-long locs from a soft parting in the middle."""
    base_hair(clay, 9, ([0, 34, 52, 64, 72, 180], [108, 96, 64, 10, -30, -60]))
    for ring, (turns, off, thick) in enumerate([((58, 72, 87, 103, 120, 138, 158, 178), 13, 13.5), ((64, 80, 96, 114, 134), 27, 12.5)]):
        for i, turn in enumerate(turns):
            for way in (-1, 1):
                if turn > 170 and way < 0:
                    continue
                start = (way * (10 + 5 * ring), 143 * H + ring * 8, 34 - turn * 0.42)
                end = -168 + 13 * math.sin(i * 2.4 + way + ring)
                points = hang(way * turn, end, start, off, thick, way * (4 + 3 * math.sin(i * 3.3)), 8, 1.04)
                clay.rope(points, 0, 44, ribs=1.3, every=13)
    for way in (-1, 1):
        clay.rope([(way * 9, 142 * H, 62, 12), (way * 58 * W, 134 * H, 84, 13.5), (way * 112 * W, 84 * H, 72, 13.5), (way * 146 * W, 6, 48, 13.5), (way * 150 * W, -78, 44, 13), (way * 146 * W, -148, 44, 8)], 0, 44, ribs=1.3, every=13)


def hair_quiff(clay):
    base_hair(clay, 12, SHORT)
    for row in range(4):
        for i in range(6):
            u = i / 5 * 2 - 1
            x, z = u * 100 * W, 82 - row * 34
            y = (104 + row * 16 - 26 * u * u) * H
            clay.rope([(x, y, z, 30), (x + 14, y + 58 - row * 6, z + 14, 32), (x + 54, y + 88 - row * 8, z - 10, 26), (x + 84, y + 72 - row * 8, z - 34, 10)], 7, 15)


def hair_short(clay):
    base_hair(clay, 15, SHORT, 9)
    for i in range(7):
        u = i / 6 * 2 - 1
        clay.rope([(18, 142 * H, 60, 18), (18 + u * 70 * W, 132 * H, 100 - 26 * u * u, 22), (18 + u * 108 * W, (106 - 24 * u * u) * H, 106 - 42 * u * u, 9)], 7, 12)


def hair_bun(clay):
    x, y, z = clay.p
    base_hair(clay, 9, TIGHT)
    clay.field += (1.4 * np.cos(np.arctan2(x, z + 20) * 26) * smooth((y - 40) / 50)).astype(np.float32)
    clay.blob((8, 206 * H, -20), (62, 56, 58), 8)
    for i in range(3):
        clay.rope([(8 + 52 * math.cos(a), 206 * H + 46 * math.sin(a), -20 + 34 * math.sin(a * 0.5 + i * 2.1), 17) for a in np.linspace(0, 2 * math.pi, 9)], 5, 32)


def hair_tufts(clay):
    base_hair(clay, 12, ([0, 66, 72, 80, 92, 108, 120, 180], [400, 400, 60, 10, 26, 26, -40, -50]))
    clay.keep(clay.p[1] - 62 * H, 10)
    for way in (-1, 1):
        for i in range(4):
            clay.blob((way * (150 + 6 * (i % 2)) * W, 44 - i * 26, -26 - i * 8), 25, 6)


def hair_curls(clay):
    base_hair(clay, 12, SHORT)
    for i in range(130):
        v, a = 1 - 1.45 * (i + 0.5) / 130, i * math.pi * (3 - math.sqrt(5))
        way = np.array([math.sqrt(1 - v * v) * math.sin(a), v, math.sqrt(1 - v * v) * math.cos(a)])
        if way[2] > 0.25 and way[1] < 0.62 or abs(way[0]) > 0.7 and way[1] < 0.1:
            continue
        clay.blob(CRANIUM + (CRANIUM_R + 24) * way, 24 + 5 * math.sin(i * 2.7), 4)


HAIRSTYLES = {
    "swept": hair_swept, "waves": hair_waves, "bob": hair_waves, "parted": hair_parted, "puff": hair_puff, "locs": hair_locs, "quiff": hair_quiff,
    "short": hair_short, "fade": lambda clay: base_hair(clay, 11, SHORT), "bun": hair_bun, "tufts": hair_tufts, "curls": hair_curls,
}


def make_hair():
    style = D["hair"]
    if style == "none":
        return None
    clay = Clay((-215 * W, -200, -200), (215 * W, 350 if style == "puff" else 285 * H, 165), 3.0)
    if OUTFIT["hat"] == "cap":
        base_hair(clay, 8, SHORT)
        clay.keep(clay.p[1] - 66 * H, 5)
    else:
        HAIRSTYLES[style](clay)
    # Never over the ears or into the face.
    clay.cut(skull_field(clay.p, -3), 1)
    return clay


def make_cap():
    dome = Clay((-190 * W, 20, -190), (190 * W, 260 * H, 260), 2.5)
    x, y, z = dome.p
    shape = ball(dome.p, (0, 62 * H, -10), (155 * W, 152 * H, 150))
    dome.add(np.maximum(shape, -(shape + 9)))
    tilt = 62 * H + 0.10 * z
    dome.keep(tilt - y, 3)
    # Six pieces of cloth, with a seam between them.
    turn = np.arctan2(x, z + 10)
    dome.field += (2.6 * np.exp(-((np.abs((turn / (math.pi / 3) + 0.5) % 1 - 0.5)) / 0.035) ** 2) * smooth((210 * H - y) / 20)).astype(np.float32)
    dome.blob((0, 215 * H, -10), (11, 7, 11), 2)
    brim = Clay((-150 * W, 20, 40), (150 * W, 150 * H, 260), 2.5)
    x, y, z = brim.p
    level = (103 - 0.0042 * (x / W) ** 2 - 0.0016 * np.maximum(z - 118, 0) ** 2) * H
    outline = np.sqrt((x / (128 * W)) ** 2 + ((z - 96) / 122) ** 2)
    brim.add(smax(np.abs(y - level) - 4.2, (outline - 1) * 90, 5))
    brim.keep(-(ball(brim.p, (0, 62 * H, -10), (150 * W, 147 * H, 145))), 1)
    light = tint(HAT, WHITE, 0.09)

    edge = []
    for a in np.linspace(-1.32, 1.32, 48):
        x, z = 0.95 * 128 * W * math.sin(a), 96 + 0.95 * 122 * math.cos(a)
        edge.append((x, (103 - 0.0042 * (x / W) ** 2 - 0.0016 * max(z - 118, 0) ** 2) * H + 4, z, 1.9))
    tube("head_stitch", edge, 0, "cloth", WHITE, 6)
    both = shade_of(dome, brim)
    sculpt("head_cap", dome, "cloth", HAT, 7000, both)
    sculpt("head_brim", brim, "cloth", light, 5000, both)


def sphere_part(name, kind, colour, radius, low, high, sides=40, rings=16, thick=0.0):
    """A part of a ball of size 1 between two angles from the +y pole. Used for the eye and its lids."""
    points, faces = [], []
    turns = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    shells = [(radius, np.linspace(low, high, rings))]
    if thick:
        shells.append((radius - thick, np.linspace(high, low, rings)))
    count = 0
    for size, angles in shells:
        for angle in angles:
            points += [(size * math.sin(angle) * math.sin(a), size * math.cos(angle), size * math.sin(angle) * math.cos(a)) for a in turns]
            if count:
                for s in range(sides):
                    a, b = (count - 1) * sides, count * sides
                    faces.append([a + s, b + s, b + (s + 1) % sides, a + (s + 1) % sides])
            count += 1
    return give(name, np.array(points), faces, kind, colour)


def make_face():
    """The eye is a ball of size 1, which the engine stretches, turns and covers with its lids."""
    eye = JOB["extras"].get("iris", "#4A2B1A")
    sphere_part("eye_white", "eye", "#FBF8F2", 1.0, 0, math.pi, 40, 24)
    # Looks along +z: made around +y, then turned.
    rings = [(0, "pupil"), (20.5, "pupil"), (21.5, "inner"), (29, "outer"), (33.5, "outer"), (35, "edge"), (37.5, "edge")]
    looks = {"pupil": rgb("#0E0A12"), "inner": tint(eye, WHITE, 0.24), "outer": rgb(eye), "edge": tint(eye, "#0E0A12", 0.72)}
    points, faces, paint = [], [], []
    sides = 36
    for i, (angle, look) in enumerate(rings):
        a = math.radians(angle)
        for s in range(sides):
            t = 2 * math.pi * s / sides
            points.append((1.014 * math.sin(a) * math.cos(t), 1.014 * math.sin(a) * math.sin(t), 1.014 * math.cos(a)))
            # Light comes from above, so the lower half of the iris glows.
            paint.append(looks[look] if look in {"pupil", "edge"} else np.clip(looks[look] * (1.15 - 0.55 * math.sin(t)), 0, 1))
            if i:
                faces.append([(i - 1) * sides + s, i * sides + s, i * sides + (s + 1) % sides, (i - 1) * sides + (s + 1) % sides])
    stored = np.array(paint)
    give("eye_iris", np.array(points), faces, "eye", lambda *_: stored)
    dots = []
    for x, y, size in ((0.17, 0.24, 0.135), (-0.16, -0.17, 0.06)):
        clay = [(x + size * math.cos(t), y + size * math.sin(t), 0) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)]
        dots.append([(px, py, 1.03 * math.sqrt(max(0, 1 - (px * px + py * py) / 1.0609))) for px, py, _ in clay])
    give("eye_glint", np.array(sum(dots, [])), [list(range(20)), list(range(20, 40))], "glow", WHITE, flat=True)
    lid = tint(SKIN, INK, 0.1)
    fold = tint(SKIN, INK, 0.3)

    def lid_colour(where, _):
        near = smooth((0.3 - np.abs(where[:, 1]) / 100 * 100) / 0.3)[:, None]
        return lid * (1 - near * 0.35) + fold * near * 0.35
    sphere_part("eye_lid_upper", "skin", lid_colour, 1.1, 0, math.pi / 2, 44, 14, 0.085)
    sphere_part("eye_lid_lower", "skin", lid_colour, 1.075, math.pi / 2, math.pi, 44, 14, 0.06)
    lash = [(1.085 * math.sin(a), 0.0, 1.085 * math.cos(a), 0.02 + 0.055 * math.cos(a * 0.92) ** 0.6) for a in np.linspace(-1.5, 1.5, 33)]
    tube("eye_lash", np.array(lash), 0, "hair", tint(HAIR, INK, 0.7) if FACE["eyes"] else INK, 8)

    size = FACE["brows"]
    brow = Clay((-46, -24, -26), (46, 34, 22), 1.4)
    for i, (dy, r) in enumerate(((0, 8.2), (4, 6.5), (-3.4, 6))):
        brow.rope([(-32 + i * 2, -2 + dy * size, -4, r * size * 0.94), (-10, 8 + dy * size, 1, r * size), (12, 8 + dy * size, 1, r * size * 0.9), (33 - i * 3, -4 + dy * 0.4, -5, 2.6 * size)], 2, 15)
    contrast = abs(float((HAIR - SKIN) @ (0.299, 0.587, 0.114)))
    sculpt("brow", brow, "hair", tint(HAIR, INK, 0.45) if contrast < 0.18 else HAIR, 900)

    # Inside of the mouth. The engine shows it only through the opening of the lips, and makes lips and teeth itself.
    tongue = Clay((-1.2, -0.9, -1.2), (1.2, 0.9, 1.2), 0.05)
    tongue.blob((0, 0, 0), (0.95, 0.55, 0.9), 0)
    tongue.cut(ball(tongue.p, (0, 0.72, 0.2), (0.09, 0.34, 0.9)), 0.2)
    sculpt("mouth_tongue", tongue, "wet", "#E8637A", 700, lambda where, _: np.ones(len(where)))

    if FACE["facialHair"] == "moustache":
        whisker = Clay((-112, -30, -60), (112, 40, 30), 1.7)
        bend_back = lambda x: -(x / W) ** 2 / 205
        for side in (-1, 1):
            for dy, r, reach in ((0, 13, 1), (6, 10, 0.93), (-6, 9.5, 0.86)):
                line = [(4, 4 + dy * 0.5, r * 0.8), (28, 7 + dy, r * 1.08), (56, -4 + dy, r * 0.9), (76 * reach, 0 + dy * 0.6, r * 0.55), (92 * reach, 17 + dy * 0.4, 2.6)]
                whisker.rope([(side * x, y, 7 + bend_back(x), size) for x, y, size in line], 3, 24)
        sculpt("moustache", whisker, "hair", HAIR, 3000)
    if FACE["facialHair"] == "goatee":
        # Real hair on the chin. Only painted, a dark spot below the mouth looks like a second one.
        tuft = Clay((-60 * W, -190 * H, 0), (60 * W, -80 * H, 160), 1.7)
        x, y, z = tuft.p
        tuft.add(skull_field(tuft.p, 9))
        outline = (np.sqrt((x / (33 * W)) ** 2 + ((y + 131 * H) / (25 * H)) ** 2) - 1) * 24
        tuft.keep(smax(outline, -(z - 30), 6), 12)
        tuft.field += (1.3 * np.sin(x * 0.62 + np.sin(y * 0.09) * 0.8)).astype(np.float32)
        sculpt("head_beard", tuft, "hair", tint(HAIR, SKIN, 0.16), 2600)
    if FACE["facialHair"] == "beard":
        beard = Clay((-180 * W, -190 * H, -80), (180 * W, 20, 170), 3)
        x, y, z = beard.p
        beard.add(skull_field(beard.p, 13))
        beard.keep(smax(y + 26 - 0.18 * np.abs(x), -(z + 12), 12), 12)
        beard.cut(ball(beard.p, (0, LIP + 6, FRONT), (62, 30, 50)), 10)
        beard.field += (2.2 * np.sin(np.arctan2(x, z) * 22 + y * 0.03)).astype(np.float32)
        sculpt("head_beard", beard, "hair", HAIR, 6000)


def make_glasses():
    kind = FACE["glasses"]
    if kind == "none":
        return
    e, spread = FACE["eyes"], 50 * FACE["spacing"]
    half, tall = 33 * e + (14 if kind == "aviator" else 11), 46 * e
    dark = FACE["lenses"] == "dark"
    front = FRONT + 27
    frame = "#2B2430" if kind != "round" else "#4A3A2A"

    def bowed(x, y):
        return front - 0.0011 * x * x
    for side in (-1, 1):
        cx, cy = side * spread, -4
        if kind == "round":
            rim = [(cx + half * math.cos(t), cy + half * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
        else:
            power = 0.42 if kind == "square" else 0.5
            rim = []
            for t in np.linspace(0, 2 * math.pi, 56, endpoint=False):
                x, y = (math.copysign(abs(v) ** power, v) for v in (math.cos(t), math.sin(t)))
                # An aviator is wide and straight above, and rounder towards the nose below.
                slim = 1 - (0.17 if kind == "aviator" else 0) * max(0, -y) ** 1.5
                nose = 0.10 * max(0, -y) if kind == "aviator" and x * side < 0 else 0
                rim.append((cx + half * x * (slim - nose), cy + tall * y))
        rim = np.array(rim)
        tube(f"glasses_rim_{side + 1}", np.column_stack([rim, [bowed(x, y) for x, y in rim]]), 3.9, "shiny", frame, 10, True)
        middle = np.array([[cx, cy, bowed(cx, cy) - 1]])
        lens = np.vstack([middle, np.column_stack([rim, [bowed(x, y) - 1 for x, y in rim]])])
        faces = [[0, 1 + i, 1 + (i + 1) % len(rim)] for i in range(len(rim))]

        def tone(where, _):
            t = np.clip((where[:, 1] + 50) / 96, 0, 1)[:, None]
            return rgb("#80586F") * (1 - t) + rgb("#17131F") * t
        give(f"glasses_lens_{side + 1}", lens, faces, "shades" if dark else "glass", tone if dark else "#EAF4FF")
        temple = cx + side * half
        tube(f"glasses_arm_{side + 1}", curve([(temple - side * 2, 12, bowed(temple, 0), 3.8), (temple + side * 14, 12, front - 22, 3.8), (side * 146 * W, 6, 30, 3.8), (side * 147 * W, -2, -6, 3.4)], 24), 0, "shiny", frame, 8)
    inner = spread - half
    tube("glasses_bridge", curve([(-inner - 2, 4, bowed(inner, 0), 3.7), (0, 9, front + 3, 3.7), (inner + 2, 4, bowed(inner, 0), 3.7)], 14), 0, "shiny", frame, 8)
    if kind == "aviator":
        tube("glasses_bar", curve([(-spread + half * 0.55, tall - 5, bowed(20, 0), 3.4), (0, tall + 1, front + 1, 3.4), (spread - half * 0.55, tall - 5, bowed(20, 0), 3.4)], 14), 0, "shiny", frame, 8)


# --- Body ------------------------------------------------------------------------------------------------------------

def body_width(y):
    """Half the width of the body at a height above the hips."""
    return np.interp(y / BH, [-40, 0, 40, 83, 120, 148, 170, 188, 202, 214, 226], [119, 124, 125.5, 122, 117, 110, 100, 87, 69, 50, 40]) * BW


def body_field(p, off=0.0):
    x, y, z = p
    wide = body_width(y) + off + BELLY * 34 * 0.8 * np.exp(-((y / BH - 62) / 58) ** 2)
    deep = 0.68 * (body_width(y)) + off + BELLY * 34 * (0.9 + 1.0 * (z > 0)) * np.exp(-((y / BH - 62) / 58) ** 2)
    deep = deep * (1 - 0.10 * smooth((y / BH - 130) / 70))
    near = ((np.abs(x) / wide) ** 2.35 + (np.abs(z) / deep) ** 2.35) ** (1 / 2.35)
    return (near - 1) * deep * 0.92


def folds(p, strength=1.0):
    """Cloth is never even: long soft pulls from the shoulders, and small ones above the hem."""
    x, y, z = p
    pull = np.sin(x * 0.052 + np.abs(x) * 0.02 + y * 0.034 + 0.8) * np.sin(y * 0.047 - x * 0.018 + 1.7)
    low = np.sin(y * 0.16 + np.sin(x * 0.045) * 1.9 + z * 0.03) * smooth((58 * BH - y) / 50) * smooth((y + 8) / 22)
    return strength * (1.7 * pull + 1.25 * low)


def body_clay(step=2.5):
    return Clay((-165 * BW - BELLY * 34, -48, -125 * BW - 30), (165 * BW + BELLY * 34, 268 * BH, 130 * BW + 34 + BELLY * 60), step)


def panel(points, low, high, lift=0.0, k=2.0, mirror=False):
    """Cloth laid on the front of the body: its outline, and between which two heights above the skin it lies."""
    clay = body_clay(2.2)
    x, y, z = clay.p
    level = body_field(clay.p) - folds(clay.p)
    outline = polygon(np.abs(x) if mirror else x, y, points)
    clay.add(smax(smax(np.abs(level - (low + high) / 2 - lift) - (high - low) / 2, outline, k), -z, 1))
    return clay


def front_of(x, y, off=0.0):
    """How far in front the body is at a place seen straight on."""
    deep = np.linspace(-10, 230 * BW, 900)
    field = body_field((np.full(900, x), np.full(900, y), deep), off)
    return float(deep[np.argmax(field > 0)])


def text_on_body(name, words, x, y, size, colour, off):
    data = bpy.data.curves.new(name, "FONT")
    data.body, data.size, data.align_x, data.align_y = words, size, "CENTER", "CENTER"
    data.offset, data.extrude, data.resolution_u = size * 0.024, 1.1, 3
    thing = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(thing)
    mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    where = np.array([v.co[:] for v in mesh.vertices])
    where = np.array([(px + x, py + y, pz + front_of(px + x, py + y, off)) for px, py, pz in where])
    faces = [list(face.vertices) for face in mesh.polygons]
    bpy.data.objects.remove(thing)
    give(name, where, faces, "print", colour, flat=True)


def ring_of_cloth(clay, height, wide, deep, thick, dip, k=0.0, tall=1.0):
    """A collar: a roll round the neck that comes down in front by `dip`."""
    line = []
    for a in np.linspace(0, 2 * math.pi, 41):
        line.append((wide * math.sin(a), height - dip * (0.5 + 0.5 * math.cos(a)) ** 1.6, deep * math.cos(a) - 4, thick))
    clay.rope(line, k, 41 * 2)


def pattern_image(kind):
    """The printed cloth, as a picture that repeats."""
    size = 512
    v, u = np.mgrid[0:size, 0:size] / size
    if kind == "print":
        paint = np.tile(TOP, (size, size, 1))
        far = np.abs(u - 0.5) + np.abs(v - 0.5)
        for limit, colour in ((0.44, TRIM), (0.24, tint(TOP, INK, 0.5)), (0.085, rgb(WHITE))):
            soft_edge = smooth((limit - far) * 90 + 0.5)[..., None]
            paint = paint * (1 - soft_edge) + colour * soft_edge
        corner = np.minimum(u, 1 - u) + np.minimum(v, 1 - v)
        soft_edge = smooth((0.15 - corner) * 90 + 0.5)[..., None]
        paint = paint * (1 - soft_edge) + rgb(WHITE) * soft_edge
    else:
        paint = np.tile(TOP, (size, size, 1))
        random = np.random.default_rng(7)
        for level, colour in ((0.25, tint(TOP, INK, 0.3)), (0.62, tint(TOP, WHITE, 0.24)), (1.02, tint(TOP, INK, 0.55))):
            field = np.zeros((size, size))
            for _ in range(26):
                a, b = random.integers(-3, 4, 2)
                field += np.sin(2 * math.pi * (a * u + b * v) + random.uniform(0, 6.3)) / (1 + 0.32 * math.hypot(a, b))
            edge = smooth((field / field.std() - level) * 14 + 0.5)[..., None]
            paint = paint * (1 - edge) + colour * edge
    # A fine weave keeps it from looking like plastic.
    paint = paint * (0.965 + 0.035 * np.sin(u * 2 * math.pi * 96) * np.sin(v * 2 * math.pi * 96))[..., None]
    image = bpy.data.images.new(kind, size, size)
    image.pixels.foreach_set(np.concatenate([np.clip(paint, 0, 1), np.ones((size, size, 1))], axis=2).astype(np.float32).ravel())
    image.pack()
    return image


# Width of one picture of cloth.
TILE = 168.0 if OUTFIT["pattern"] == "camo" else 104.0


def ribs(p, count=74, depth=1.5):
    return depth * np.cos(np.arctan2(p[0] / BW, p[2] / BW * 1.45) * count)


def make_body():
    pattern, long = OUTFIT["pattern"], OUTFIT["sleeves"] == "long"
    open_jacket = pattern in {"hoodie", "varsity", "suit"}
    inner = {"hoodie": TRIM, "varsity": rgb(WHITE), "suit": rgb(WHITE)}.get(pattern, TOP)
    image = pattern_image(pattern) if pattern in {"print", "camo"} else None

    body = body_clay()
    x, y, z = body.p
    body.add(body_field(body.p, -1 if open_jacket else 2) - folds(body.p, 0.7 if open_jacket else 1.15))
    body.keep(y - 212 * BH, 14)
    body.keep((-22 if not open_jacket or pattern == "hoodie" else 0) - y, 7)
    if not open_jacket:
        # Shoulders for the sleeves to grow out of.
        for side in (-1, 1):
            body.blob((side * 84 * BW, 160 * BH, 0), (30, 32, 34), 18)
    if pattern == "stripe":
        def colour(where, _):
            band = smooth((17 - np.abs(where[:, 1] / BH - 86)) / 2)[:, None]
            return TOP * (1 - band) + TRIM * band
    elif pattern == "apron":
        colour = TOP
    else:
        colour = inner
    neck = Clay((-75, 150 * BH, -75), (75, 262 * BH, 80), 3)
    neck.rope([(0, 176 * BH, -2, 46 * P["head"]), (0, 244 * BH, 0, 42 * P["head"])], 0)
    # The head shades the neck and the shoulders.
    low_head = Clay((-150, 190 * BH, -140), (150, 300 * BH, 160), 6)
    low_head.blob((0, 218 * BH + 126 * P["head"] * H, 4), (124 * P["head"] * W, 122 * P["head"] * H, 112 * P["head"]))
    layers = [body]
    jacket = hood = None
    if open_jacket:
        jacket = body_clay(2.2)
        x, y, z = jacket.p
        level = body_field(jacket.p) - folds(jacket.p, 1.25)
        jacket.add(np.abs(level - 8) - 4.4)
        for side in (-1, 1):
            jacket.blob((side * 86 * BW, 160 * BH, 0), (31, 33, 36), 16)
        jacket.keep(y - 209 * BH, 10)
        jacket.keep(-14 - y, 4)
        gap = {
            "hoodie": [(-48 * BW, 260 * BH), (-41 * BW, 150 * BH), (-49 * BW, 70 * BH), (-57 * BW, -60), (57 * BW, -60), (49 * BW, 70 * BH), (41 * BW, 150 * BH), (48 * BW, 260 * BH)],
            "varsity": [(-46 * BW, 260 * BH), (-37 * BW, 150 * BH), (-41 * BW, 70 * BH), (-49 * BW, -60), (49 * BW, -60), (41 * BW, 70 * BH), (37 * BW, 150 * BH), (46 * BW, 260 * BH)],
            "suit": [(-56 * BW, 250 * BH), (-1, 66 * BH), (-2, 20), (-9, -60), (9, -60), (2, 20), (1, 66 * BH), (56 * BW, 250 * BH)],
        }[pattern]
        jacket.cut(smax(polygon(x, y, gap), -z, 1), 3)
        layers.append(jacket)

    if pattern == "hoodie":
        hood = Clay((-140 * BW, 90 * BH, -150), (140 * BW, 290 * BH, 130 * BW), 2.6)
        ring = []
        for a in np.linspace(0.17 * math.pi, 1.83 * math.pi, 17):
            back = 0.5 - 0.5 * math.cos(a)
            ring.append((math.sin(a) * (92 - 14 * (1 - back)) * BW, (168 + 46 * smooth(back * 1.9)) * BH, math.cos(a) * 82 * BW - 6, 19 + 10 * back))
        # Open in front: from one side of the zip round the neck to the other.
        hood.rope(ring, 0, 64)
        hood.blob((0, 196 * BH, -78 * BW), (84 * BW, 46, 42), 22)
        x, y, z = hood.p
        hood.field += (1.6 * np.sin(np.arctan2(x, z) * 9 + y * 0.09)).astype(np.float32)
        layers.append(hood)
    shade = shade_of(*layers, low_head, reach=30)
    around = lambda where: np.column_stack([np.arctan2(where[:, 0] / BW, where[:, 2] / (0.7 * BW)) * 112 * BW / TILE + 0.5, (where[:, 1] - 2) / (TILE * 1.0) + 0.5])
    sculpt("torso_body", body, "cloth", colour, 9000, shade, around if image else None, image)
    sculpt("torso_neck", neck, "skin", SKIN, 700, shade_of(neck, low_head, body, reach=34))
    if jacket:
        sculpt("torso_jacket", jacket, "cloth", TOP, 13000, shade)
    if hood:
        sculpt("torso_hood", hood, "cloth", tint(TOP, INK, 0.1), 5000, shade)
        for side in (-1, 1):
            x0 = side * 45 * BW
            line = [(x0 + side * 3 * math.sin(t * 5), (164 - 52 * t) * BH, front_of(x0, (164 - 52 * t) * BH, 13) + 4 * (1 - t) + 2, 3.5) for t in np.linspace(0, 1, 12)]
            tube(f"torso_cord_{side + 1}", line, 0, "cloth", WHITE, 8)
            tube(f"torso_aglet_{side + 1}", [(*line[-1][:3], 4), (line[-1][0], line[-1][1] - 9, line[-1][2], 3.6)], 0, "metal", STEEL, 8)
    if pattern in {"hoodie", "varsity"} or (long and not open_jacket and pattern != "apron"):
        hem = body_clay(2.0)
        x, y, z = hem.p
        out = 9 if open_jacket else 4
        hem.add(np.abs(body_field(hem.p) - out) - 5 - 0.6 * ribs(hem.p))
        hem.keep(np.abs(y + 11) - 15, 5)
        if open_jacket:
            half = 55 * BW if pattern == "hoodie" else 47 * BW
            hem.cut(smax(np.abs(x) - half, -z, 1), 3)

        def hem_colour(where, _):
            if pattern != "varsity":
                return np.tile(tint(TOP, INK, 0.22), (len(where), 1))
            return np.tile(tint(TOP, INK, 0.12), (len(where), 1))
        sculpt("torso_hem", hem, "cloth", hem_colour, 8000, shade_of(hem, *layers[1:2]))
    if pattern == "varsity":
        for i, h in enumerate((-5, -17)):
            for side in (-1, 1):
                line = []
                for a in np.linspace(0.42, math.pi - 0.3, 34):
                    out = np.linspace(40, 260 * BW, 700)
                    level = body_field((side * math.sin(a) * out, np.full(700, float(h)), math.cos(a) * out)) - 15.2
                    far = out[np.argmax(level > 0)]
                    line.append((side * math.sin(a) * far, h, math.cos(a) * far, 3.0))
                tube(f"torso_stripe_{i}{side + 1}", line, 0, "cloth", TRIM, 6)
    if open_jacket and pattern != "suit":
        edge = 45 if pattern == "hoodie" else 41
        for side in (-1, 1):
            line = []
            for t in np.linspace(0, 1, 26):
                h = (150 - 158 * t) * BH
                at = np.interp(h / BH, [-20, 70, 150], [55, 49, 41] if pattern == "hoodie" else [47, 41, 37]) * BW + 2
                line.append((side * at, h, front_of(side * at, h, 8) + 2, 2.7))
            if pattern == "hoodie":
                tube(f"torso_zip_{side + 1}", line, 0, "metal", STEEL, 6)
            else:
                for i, h in enumerate((142, 104, 66, 28)):
                    at = side * (edge + 13) * BW
                    clay = Clay((at - 11, h * BH - 11, 20), (at + 11, h * BH + 11, 150 * BW), 1.3)
                    clay.blob((at, h * BH, front_of(at, h * BH, 13)), (7.5, 7.5, 3.5))
                    if side < 0:
                        sculpt(f"torso_snap_{i}", clay, "shiny", TRIM, 260)
        for side in (-1, 1):
            # Slanted pockets with a welt.
            line = [(side * (96 - 20 * t) * BW, (84 - 46 * t) * BH, 0) for t in np.linspace(0, 1, 9)]
            line = [(px, py, front_of(px, py, 12), 4.2 * math.sin(math.pi * (0.12 + 0.76 * i / 8)) + 0.6) for i, (px, py, _) in enumerate(line)]
            tube(f"torso_pocket_{side + 1}", line, 0, "cloth", TRIM if pattern == "varsity" else DARK_TOP, 8)
    if pattern == "varsity":
        collar = Clay((-110, 150 * BH, -110), (110, 260 * BH, 110), 2.4)
        ring_of_cloth(collar, 208 * BH, 62 * BW, 52 * BW, 13, 26)
        x, y, z = collar.p
        collar.cut(smax(np.abs(x) - 40 * BW, -z, 1), 4)
        collar.field += (1.1 * np.cos(np.arctan2(x, z) * 40)).astype(np.float32)
        sculpt("torso_collar", collar, "cloth", tint(TOP, INK, 0.12), 3500, shade_of(collar, low_head))
    if pattern == "suit":
        dark = tint(TOP, INK, 0.2)
        lapel = panel([(42 * BW, 226 * BH), (88 * BW, 170 * BH), (64 * BW, 151 * BH), (74 * BW, 132 * BH), (0, 60 * BH), (1, 74 * BH)], 11, 17, mirror=True)
        sculpt("torso_lapel", lapel, "cloth", dark, 6000, shade_of(lapel, jacket))
        square = panel([(70 * BW, 110 * BH), (74 * BW, 126 * BH), (81 * BW, 117 * BH), (88 * BW, 130 * BH), (99 * BW, 113 * BH), (98 * BW, 108 * BH)], 12, 16)
        sculpt("torso_square", square, "cloth", TRIM, 900)
        welt = panel([(67 * BW, 103 * BH), (68 * BW, 110 * BH), (101 * BW, 112 * BH), (101 * BW, 105 * BH)], 12, 16)
        sculpt("torso_welt", welt, "cloth", dark, 700)
        flap = panel([(62 * BW, 34 * BH), (62 * BW, 46 * BH), (104 * BW, 48 * BH), (105 * BW, 36 * BH)], 11.5, 15.5, mirror=True)
        sculpt("torso_flap", flap, "cloth", dark, 1600)
        tie = panel([(-11, 202 * BH), (11, 202 * BH), (19, 104 * BH), (0, 40 * BH), (-19, 104 * BH)], 0, 6.5)
        tie.blob((0, 196 * BH, front_of(0, 196 * BH) + 7), (15, 13, 10), 4)
        sculpt("torso_tie", tie, "silk", TRIM, 3000, shade_of(tie, jacket, low_head))
        for i, h in enumerate((52, 20)):
            clay = Clay((0, h * BH - 12, 20), (30, h * BH + 12, 160 * BW), 1.3)
            clay.blob((15, h * BH, front_of(15, h * BH, 13)), (7.5, 7.5, 3.2))
            sculpt(f"torso_button_{i}", clay, "shiny", tint(TRIM, INK, 0.35), 260)
    if OUTFIT["collar"] == "shirt":
        collar = Clay((-110, 130 * BH, -100), (110, 262 * BH, 120), 2.2)
        ring_of_cloth(collar, 214 * BH, 56 * BW, 46 * BW, 9, 10)
        x, y, z = collar.p
        for side in (-1, 1):
            wing = polygon(x * side, y, [(1, 206 * BH), (54 * BW, 222 * BH), (58 * BW, 204 * BH), (40 * BW, 164 * BH)])
            collar.add(smax(smax(np.abs(body_field(collar.p) - 13) - 3, wing, 2), 18 - z, 1), 3)
        sculpt("torso_collar", collar, "cloth", WHITE, 4500, shade_of(collar, low_head, reach=30))
    elif OUTFIT["collar"] == "turtleneck":
        collar = Clay((-110, 170 * BH, -100), (110, 262 * BH, 110), 2.4)
        ring_of_cloth(collar, 214 * BH, 52 * BW, 46 * BW, 20, 2)
        sculpt("torso_collar", collar, "cloth", DARK_TOP, 3000, shade_of(collar, low_head))
    elif pattern != "varsity":
        collar = Clay((-110, 150 * BH, -100), (110, 262 * BH, 110), 2.2)
        ring_of_cloth(collar, 207 * BH, 57 * BW, 49 * BW, 8.5, 20)
        sculpt("torso_collar", collar, "cloth", tint(inner, INK, 0.2), 2600, shade_of(collar, low_head, *([hood] if hood else [])))
    if pattern == "apron":
        bib = panel([(-62 * BW, 214 * BH), (-64 * BW, 150 * BH), (-150 * BW, 96 * BH), (-170 * BW, -20), (170 * BW, -20), (150 * BW, 96 * BH), (64 * BW, 150 * BH), (62 * BW, 214 * BH)], 3, 8)
        sculpt("torso_apron", bib, "cloth", TRIM, 6000)
        pocket = panel([(-44 * BW, 62 * BH), (44 * BW, 62 * BH), (38 * BW, 12 * BH), (-38 * BW, 12 * BH)], 8, 12)
        sculpt("torso_pouch", pocket, "cloth", tint(TRIM, WHITE, 0.25), 2000)
    if pattern in {"buttons", "tie"}:
        for i, h in enumerate((92, 56, 20)):
            clay = Clay((-14, h * BH - 14, 20), (14, h * BH + 14, 160 * BW), 1.4)
            clay.blob((0, h * BH, front_of(0, h * BH, 3)), (8, 8, 4))
            sculpt(f"torso_button_{i}", clay, "shiny", TRIM, 260)
    if OUTFIT["badge"]:
        at = (0, 108) if pattern == "hoodie" else (56, 138)
        text_on_body("torso_badge", OUTFIT["badge"], at[0] * BW, at[1] * BH, 38, WHITE, 1.2 if open_jacket else 4.5)
    if OUTFIT["chain"]:
        links = curve([(-45 * BW, 206 * BH, 0, 0), (-29 * BW, 160 * BH, 0, 0), (0, 139 * BH, 0, 0), (29 * BW, 160 * BH, 0, 0), (45 * BW, 206 * BH, 0, 0)], 60)
        line = [(px, py, front_of(px, py, 2) + 3, 3.4 + 1.1 * (i % 2)) for i, (px, py, _, _) in enumerate(links)]
        tube("torso_chain", line, 0, "metal", GOLD, 8)
        clay = Clay((-20, 104 * BH, 20), (20, 148 * BH, 150 * BW), 1.3)
        clay.blob((0, 125 * BH, front_of(0, 125 * BH, 3)), (13.5, 13.5, 4.5))
        clay.cut(ball(clay.p, (0, 125 * BH, front_of(0, 125 * BH, 3) + 7), (8.5, 8.5, 5)), 1)
        sculpt("torso_pendant", clay, "metal", GOLD, 900)

    hips = Clay((-140 * BW, -70, -100 * BW), (140 * BW, 30, 100 * BW), 3)
    if OUTFIT["bottom"] == "skirt":
        long_skirt = 0.4 + 0.6 * P["legs"]
        x, y, z = hips.p
        hips = Clay((-190 * BW, -80 * long_skirt, -140 * BW), (190 * BW, 30, 140 * BW), 3.4)
        x, y, z = hips.p
        flare = (118 + 32 * np.clip(-y / (56 * long_skirt), 0, 1.2)) * BW
        pleat = 5 * np.cos(np.arctan2(x, z * 1.4) * 14) * np.clip(-y / 40, 0, 1)
        hips.add((np.sqrt((x / flare) ** 2 + (z / (0.76 * flare)) ** 2) - 1) * 100 * BW + pleat)
        hips.keep(np.abs(y + 26 * long_skirt) - 34 * long_skirt, 6)
    else:
        hips.blob((0, 0, 0), (96 * BW, 31, 64 * BW))
        for side in (-1, 1):
            hips.blob((side * 42 * BW, -12, 0), 25 * LIMBS, 12)
    sculpt("torso_hips", hips, "cloth", BOTTOM, 2200, shade_of(hips, body, reach=24))


# --- Arms, legs, hands and feet ---------------------------------------------------------------------------------------

def sleeve(name, radius, colour, kind="cloth", start=0.0, end=1.0, rings=46, sides=26, cap=True, inside=False, image=None, long=200.0):
    """A straight limb, 100 long, that the engine bends. `radius` is a function of how far along it is and of the angle round it."""
    points, faces = [], []
    turns = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    along = [(t, 1.0) for t in np.linspace(start, end, rings)]
    if cap:
        # A round end that disappears in the shoulder.
        along = [(start - 0.0011 * radius(start, 0) * math.cos(a), max(0.02, math.sin(a))) for a in np.linspace(0, math.pi / 2, 7)[:-1]] + along
    if inside:
        along += [(end, 0.86), (end - 0.05, 0.8), (end - 0.12, 0.5)]
    for i, (t, much) in enumerate(along):
        points += [(t * 100, math.cos(a) * radius(max(start, t), a) * much, math.sin(a) * radius(max(start, t), a) * much) for a in turns]
        if i:
            for s in range(sides):
                a, b = (i - 1) * sides, i * sides
                faces.append([a + s, b + s, b + (s + 1) % sides, a + (s + 1) % sides][::-1])
    middle = np.mean([radius(t, a) for t in np.linspace(start, end, 12) for a in turns[::4]])

    def shade(where, _):
        away = np.hypot(where[:, 1], where[:, 2])
        smoother = np.array([np.mean([radius(max(start, min(end, t + d)), a) for d in (-0.05, 0, 0.05)]) for t, a in zip(where[:, 0] / 100, np.arctan2(where[:, 2], where[:, 1]))])
        return np.clip(1 + (away - smoother) / middle * 4.5, 0.55, 1) * np.where(away < middle * 0.7, 0.6, 1)
    around = lambda where: np.column_stack([where[:, 0] / 100 * long / TILE, np.arctan2(where[:, 2], where[:, 1]) / (2 * math.pi) * 2])
    return give(name, np.array(points), faces, kind, colour, shade, around if image else None, image)


def bunch(t, a, at, wide, strength, rings_of=3.0, phase=0.0):
    """Folds where a limb bends."""
    near = math.exp(-((t - at) / wide) ** 2)
    return strength * near * math.sin((t - at) / wide * rings_of * 2 + math.cos(a + phase) * 1.4 + phase)


def make_limbs():
    pattern = OUTFIT["pattern"]
    short = OUTFIT["sleeves"] == "short"
    cloth = TRIM if pattern == "varsity" else TOP
    r = 22 * LIMBS
    sleeve("arm_skin", lambda t, a: 15.4 * HAND + (min(r, 23 * HAND) * 1.04 - 15.4 * HAND) * (1 - t) ** 0.8 + 1.6 * math.exp(-((t - 0.6) / 0.16) ** 2), SKIN, "skin")
    if short:
        image = next((m.image for name, mat in _materials.items() if name.startswith("cloth_") for m in mat.node_tree.nodes if m.type == "TEX_IMAGE"), None)
        sleeve("arm_sleeve", lambda t, a: r * (1.24 + 0.34 * t / 0.46 + 0.02 * math.sin(a * 5 + t * 9)) + bunch(t, a, 0.2, 0.16, 1.1), cloth, end=0.46, rings=26, inside=True, image=image, long=230)
    else:
        def fall(t, a):
            swell = 1.13 + 0.13 * math.exp(-((t - 0.86) / 0.08) ** 2) - 0.05 * math.exp(-((t - 0.3) / 0.2) ** 2)
            stiff = 0.45 if pattern == "suit" else 1
            return r * swell + stiff * (bunch(t, a, 0.5, 0.17, 1.7) + bunch(t, a, 0.86, 0.09, 1.5, 3, 1.3) + bunch(t, a, 0.1, 0.1, 1.0, 2, 2.4))
        sleeve("arm_sleeve", fall, cloth, end=0.985, rings=64, inside=True)
        # Sits on the wrist, 0, and points along +x to the hand.
        cuff = Clay((-24, -44, -44), (26, 44, 44), 1.7)
        x, y, z = cuff.p
        away = np.hypot(y, z)
        if pattern == "suit":
            cuff.add(smax(np.abs(away - r * 1.12) - 3.4, np.abs(x + 5) - 11, 3))
            sculpt("wrist_cuff", cuff, "cloth", tint(TOP, INK, 0.2), 1600)
            shirt = Clay((-24, -44, -44), (26, 44, 44), 1.7)
            shirt.add(smax(np.abs(away - r * 0.98) - 3, np.abs(x - 6) - 8, 2.5))
            sculpt("wrist_shirt", shirt, "cloth", WHITE, 1400)
        else:
            turn = np.arctan2(z, y)
            cuff.add(smax(away - (r + 3 + 1.2 * np.cos(turn * 22)), np.abs(x - 2) - 12, 5))
            cuff.cut(smax(away - r * 0.86, 4 - x, 2), 2)
            sculpt("wrist_cuff", cuff, "cloth", tint(TOP, INK, 0.24), 2600)

    if OUTFIT["bottom"] == "trousers":
        q = 21 * LIMBS
        flat = 0.4 if pattern == "suit" else 1

        # The shaft of a high shoe swallows the end of the leg.
        shaft = 1 - (102 - 44) / (122 * P["legs"] - 52) if OUTFIT["shoes"] == "high-tops" else 2

        def leg(t, a):
            crease = 1.6 * math.exp(-((math.cos(a - math.pi / 2) - 1) / 0.03) ** 2) if pattern == "suit" else 0
            return q * (1.14 - 0.10 * t + 0.10 * math.exp(-((t - 0.95) / 0.07) ** 2)) + crease + flat * (bunch(t, a, 0.52, 0.13, 1.3) + bunch(t, a, min(0.92, shaft - 0.06), 0.08, 1.7, 3, 0.7)) - 0.3 * q * smooth((t - shaft) / 0.05)
        sleeve("leg_cloth", leg, BOTTOM, rings=56, inside=True)
    else:
        sleeve("leg_skin", lambda t, a: 18 * LIMBS * (1.05 - 0.22 * t + 0.1 * math.exp(-((t - 0.62) / 0.14) ** 2)), SKIN, "skin")
        if OUTFIT["bottom"] == "cropped":
            q = 29 * LIMBS

            def loose(t, a):
                return q * (0.96 + 0.05 * t) + bunch(t, a, 0.34, 0.2, 1.7) + (3.4 * smooth((t - 0.5) / 0.012) - 1.5 * math.exp(-((t - 0.5) / 0.012) ** 2))
            sleeve("leg_cloth", loose, lambda where, _: np.where((where[:, 0] > 50)[:, None], tint(BOTTOM, WHITE, 0.12), BOTTOM), end=0.62, rings=60, inside=True)


def make_hands():
    """Around the middle of the palm, with the fingers along +x, the thumb up and the viewer at +z."""
    s = HAND
    f = 7.7

    def start(palm, k=9):
        clay = Clay((-76 * s, -46 * s, -40 * s), (72 * s, 66 * s, 46 * s), 1.6 * s)
        clay.rope([(-48 * s, 0, 0, 14.6 * s), (-34 * s, 0, 0, 15.5 * s), (-12 * s, 0, 0, 16.5 * s)], 0)
        clay.blob((0, 0, 0), [v * s for v in palm], k)
        return clay

    def finger(clay, points, r=f, k=3.5):
        # Thicker at the joints and round at the tip.
        clay.rope([(*[v * s for v in point], r * s * (1.04 if i % 2 == 0 else 0.95)) for i, point in enumerate(points)], k * s, 12)

    def finish(name, clay):
        def colour(where, _):
            tips = smooth((where[:, 0] / s - 26) / 26)[:, None] * 0.16
            return SKIN * (1 - tips) + tint(SKIN, "#D8432F", 0.5) * tips
        sculpt(f"hand_{name}", clay, "skin", colour, 2600, shade_of(clay, reach=13 * s, strength=0.85), calm=1)

    rows = (15, 5, -5, -14.5)
    hand = start((23, 21, 14))
    for i, y in enumerate(rows):
        long = (0, 4, 2, -5)[i]
        finger(hand, [(12, y * 0.95, 0), (24 + long * 0.6, y, -2), (33 + long, y * 0.92, -10)])
    finger(hand, [(-8, 10, 8), (6, 20, 13), (19, 21, 12)], 8.4)
    finish("relaxed", hand)

    hand = start((23, 23, 12))
    for degrees, reach in ((29, 45), (10, 52), (-10, 50), (-30, 42)):
        a = math.radians(degrees)
        finger(hand, [(10, 26 * math.sin(a), 0), (30 * math.cos(a), 30 * math.sin(a), 2), (reach * math.cos(a), reach * math.sin(a), 1)])
    finger(hand, [(-9, 8, 5), (-5, 26, 8), (2, 40, 7)], 8.6)
    finish("open", hand)

    def closed(up=(), thumb=None):
        made = start((25, 24, 18))
        for i, y in enumerate((15, 5, -5.2, -14.8)):
            if i not in up:
                finger(made, [(13, y, 0), (25, y, 6), (21, y, 18), (8, y, 21)], 7.6, 2)
        if thumb is None:
            finger(made, [(-10, 14, 12), (2, 14, 25), (17, 6, 27)], 8.2, 2.5)
        else:
            finger(made, thumb, 9, 4)
        return made
    finish("fist", closed())
    finish("thumb", closed(thumb=[(-7, 12, 8), (-5, 32, 8), (-2, 47, 6)]))
    hand = closed(up=(0,))
    finger(hand, [(10, 13, 2), (30, 9, 3), (52, 6, 2)], 7.9)
    finish("point", hand)
    hand = closed(up=(0, 1))
    finger(hand, [(10, 14, 0), (30, 21, 2), (50, 27, 1)], 7.7)
    finger(hand, [(10, 4, 0), (32, 0, 2), (54, -5, 1)], 7.7)
    finish("peace", hand)

    # Hands that close round something: the engine draws the thing between the two halves.
    closing = {
        "hold": ([(-30, 14), (-30, -14)], [[(-26, -22), (-4, -30), (16, -27)], [(-29, -8), (-4, -16), (22, -13)], [(-30, 7), (-4, 0), (23, 2)]], [(-32, 18), (-16, 30), (4, 27)], True, 8),
        "grip": ([(-17, 10), (-17, -12)], [[(-10, -24), (9, -23)], [(-10, -11), (13, -10)], [(-10, 2), (14, 3)], [(-10, 15), (11, 16)]], [(-14, 20), (-4, 31), (12, 31)], False, 7.4),
        "carry": ([(-15, 10), (15, 10)], [[(21, 5), (20, -11)], [(8, 5), (7, -14)], [(-5, 5), (-6, -14)], [(-18, 5), (-18, -10)]], [(-22, 12), (-29, 0), (-22, -10)], False, 7.4),
    }
    for name, (palm, fingers, thumb, thumb_in_front, r) in closing.items():
        behind = Clay((-66 * s, -52 * s, -44 * s), (52 * s, 52 * s, 30 * s), 1.6 * s)
        behind.rope([(x * s, y * s, -14 * s, 17.5 * s) for x, y in palm], 0)
        behind.rope([(-58 * s if name == "hold" else -44 * s, 0, -8 * s, 14 * s), (palm[0][0] * s, 0, -13 * s, 15 * s)], 8 * s)
        front = Clay((-60 * s, -52 * s, -20 * s), (52 * s, 52 * s, 46 * s), 1.5 * s)
        for line in fingers:
            count = len(line) - 1
            finger(front, [(x, y, 15 + 5 * math.sin(math.pi * i / count) - (7 if i == 0 else 0)) for i, (x, y) in enumerate(line)], r, 0.6)
        finger(front if thumb_in_front else behind, [(x, y, 15 if thumb_in_front else -4) for x, y in thumb], r * 1.08, 1)
        finish(f"{name}_back", behind)
        finish(f"{name}_front", front)


def make_shoes():
    """On the ground at 0, with the toes along +x."""
    kind = OUTFIT["shoes"]
    base = Clay((-46, -4, -40), (84, 110, 40), 1.8)
    x, y, z = base.p

    def print_of(off):
        """The outline of a foot, seen from above."""
        half = np.interp(x, [-34, -20, 6, 36, 58, 72], [17, 23, 23.5, 28, 25, 12]) + off
        return smax(np.abs(z) - half, np.abs(x - 19) - 51 - off, 22)
    if kind == "sandals":
        base.add(smax(print_of(3), np.abs(y - 5) - 5.5, 3))
        sculpt("shoe_sole", base, "cloth", SHOES, 2200)
        foot = Clay((-46, -4, -40), (84, 80, 40), 1.8)
        foot.rope([(-10, 46, 0, 16 * LIMBS), (-8, 28, 0, 20), (18, 23, 0, 19), (42, 18, 0, 16)], 0)
        foot.keep(8 - foot.p[1], 4)
        for i, side in enumerate((-17, -7, 2, 10.5, 18.5)):
            foot.blob((60 - abs(side + 12) * 0.36, 16, side), (10, 7.6, 6.2 if i else 8), 3)
        sculpt("shoe_foot", foot, "skin", SKIN, 3000)
        for i, (at, high) in enumerate(((36, 37), (12, 47))):
            line = [(at + 3 * math.cos(a), 6 + (high - 6) * max(0, math.sin(a)) ** 0.8, 25 * math.cos(a), 5.4) for a in np.linspace(0, math.pi, 17)]
            tube(f"shoe_strap_{i}", line, 0, "cloth", tint(SHOES, WHITE, 0.08), 8)
        return
    high = kind == "high-tops"
    light = float(SHOES @ (0.299, 0.587, 0.114)) > 0.84
    leather = OUTFIT["pattern"] == "suit"
    rubber = tint(SHOES, INK, 0.55) if leather else tint(SHOES, INK, 0.12) if light else rgb("#F7F2E8")
    base.add(smax(print_of(2.5), np.abs(y - 6) - (5 if leather else 7), 4))
    if not leather:
        base.field += (0.9 * np.cos(x * 0.62) * (np.abs(y - 5) < 3)).astype(np.float32)
    upper = Clay((-46, 4, -40), (84, 112, 40), 1.8)
    x, y, z = upper.p
    upper.rope([(-7, 26, 0, 24), (-4, 44 if not high else 88, 0, 23.5 if not high else 25)], 0)
    upper.rope([(4, 28, 0, 22), (24, 25, 0, 20), (44, 19, 0, 19)], 14)
    upper.blob((47, 16, 0), (24, 19 if not leather else 16, 24), 10)
    upper.keep(print_of(0), 6)
    upper.keep(7 - y, 2)
    upper.keep(y - (56 if not high else 96), 4)
    upper.cut(ball(upper.p, (-4, 66 if not high else 106, 0), (18, 16, 18)), 3)
    if not leather:
        # The toe cap and the piece at the heel are sewn on.
        upper.field -= (1.7 * smooth((x - 47) / 2.5) + 1.7 * smooth((-14 - x) / 2.5) * (y < 44)).astype(np.float32)
    accent = tint(SHOES, INK, 0.13) if light else tint(SHOES, WHITE, 0.14)

    def colour(where, _):
        paint = np.tile(SHOES, (len(where), 1))
        if leather:
            return paint
        paint = np.where(((where[:, 0] < -14) & (where[:, 1] < 44))[:, None], accent, paint)
        if high:
            paint = np.where((where[:, 0] > 48)[:, None], rgb("#F7F2E8"), paint)
        return paint
    sculpt("shoe_upper", upper, "leather" if leather else "cloth", colour, 5000)
    sculpt("shoe_sole", base, "cloth", rubber, 2600)
    if high:
        band = [(-4 + 25.4 * math.cos(a), 87, 24.4 * math.sin(a), 3.4) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
        tube("shoe_band", band, 0, "cloth", TRIM, 6, True)
    lace = tint(SHOES, INK, 0.4) if leather else tint(SHOES, INK, 0.3) if light else rgb(WHITE)
    rows = [(17, 48.5), (25, 46), (33, 42.5)] if not high else [(20, 80), (20.5, 69), (21.5, 58), (27, 48), (34, 42.5)]
    for i, (at, up) in enumerate(rows):
        line = [(at - 2 * abs(t), up - 5.5 * t * t, 12 * t, 2.7) for t in np.linspace(-1, 1, 9)]
        tube(f"shoe_lace_{i}", line, 0, "cloth", lace, 7)


# --- All together ----------------------------------------------------------------------------------------------------

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    skull, skin = make_head()
    hair = make_hair()
    near = [skull, *([hair] if hair else [])]
    sculpt("head_skull", skull, "skin", skin, 17000, shade_of(*near, reach=20, strength=0.62), calm=1)
    if hair:
        crown = tint(HAIR, WHITE, 0.10)

        def strands(where, normals):
            top = smooth(normals[:, 1] * 0.8 + 0.1)[:, None]
            return HAIR * (1 - top) + crown * top
        sculpt("head_hair", hair, "hair", strands, 20000 if D["hair"] == "locs" else 15000, shade_of(hair, reach=22, strength=0.72), calm=1)
    if D["hair"] == "puff" and OUTFIT["hat"] == "none":
        line = [(63 * math.cos(a), 137 * H + 2 * math.sin(3 * a), -14 + 66 * math.sin(a), 11 + 1.3 * math.cos(a * 16)) for a in np.linspace(0, 2 * math.pi, 64, endpoint=False)]
        tube("head_tie", line, 0, "cloth", TRIM, 10, True)
    if D["hair"] == "locs" and OUTFIT["hat"] == "none":
        for i, (x, y, z) in enumerate(((-150 * W, -96, 44), (150 * W, -58, 44))):
            tube(f"head_bead_{i}", [(x, y - 7, z, 15.4), (x, y - 5, z, 16.6), (x, y + 5, z, 16.6), (x, y + 7, z, 15.4)], 0, "metal", GOLD, 18)
    if OUTFIT["hat"] == "cap":
        make_cap()
    if FACE["earrings"] == "hoops":
        for side in (-1, 1):
            hoop = [(side * 150 * W + 20 * math.cos(a) * 0.9, -66 + 20 * math.sin(a), 6 + 7 * math.cos(a) * side) for a in np.linspace(0, 2 * math.pi, 36, endpoint=False)]
            tube(f"head_hoop_{side + 1}", hoop, 4, "metal", GOLD, 10, True)
    if OUTFIT["pencil"] and OUTFIT["hat"] == "none":
        a, b = np.array([-118 * W, 118 * H, 40]), np.array([-176 * W, 196 * H, 70])
        tube("head_pencil", [(*a, 9), (*b, 9)], 0, "shiny", "#FF8C42", 6)
        tube("head_pencil_wood", [(*b, 9), (*(b + (b - a) * 0.22), 2.4)], 0, "cloth", "#FFE3C2", 12)
        tube("head_pencil_tip", [(*(b + (b - a) * 0.22), 2.6), (*(b + (b - a) * 0.27), 0.5)], 0, "cloth", INK, 8)
    make_face()
    make_glasses()
    make_body()
    make_limbs()
    make_hands()
    make_shoes()

    for thing in MADE:
        thing.select_set(True)
    os.makedirs(os.path.dirname(JOB["file"]), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=JOB["file"], export_format="GLB", use_selection=True, export_yup=True, export_animations=False, export_cameras=False, export_lights=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_image_format="WEBP", export_image_quality=88,
    )
    triangles = sum(sum(len(face.vertices) - 2 for face in thing.data.polygons) for thing in MADE)
    print(f"MOTIONSTUDIO {D['id']}: {len(MADE)} parts, {triangles} triangles, {os.path.getsize(JOB['file']) / 1e6:.1f} MB", flush=True)


if re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", D["id"]):
    main()
else:
    raise ValueError(f'Character ids are lower-case words with dashes, got "{D["id"]}"')
