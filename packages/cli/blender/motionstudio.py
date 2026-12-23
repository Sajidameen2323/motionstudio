"""What a Blender script of a MotionStudio project needs. `import motionstudio as ms` inside a script that
`motionstudio.mjs blender <project> <script>` runs. Works with Blender 4.2 and later.

Everything here uses Blender's own directions: one unit is a metre, +z is up, and the front looks towards -y.
Models are turned for the engine (+y up, front towards +z) when they are exported. Times are seconds.
"""
import hashlib
import json
import math
import os
import re
import shutil

import bpy
from mathutils import Vector

with open(os.environ["MOTIONSTUDIO_JOB"], encoding="utf-8") as _file:
    _job = json.load(_file)

WIDTH, HEIGHT, FPS = _job["width"], _job["height"], _job["fps"]
_used, _made = set(), []
_EASES = {"smooth": "BEZIER", "linear": "LINEAR", "hold": "CONSTANT", "overshoot": "BACK", "bounce": "BOUNCE"}


def _plain(text):
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]|_", "", text.lower())).strip()


class Scene:
    """Times of one scene of the video. `seconds` is its length, `cue` the moment a word is spoken in it."""

    def __init__(self, data):
        self.id, self.seconds, self.words = data["id"], data["seconds"], data["words"]

    def cue(self, phrase, occurrence=1):
        wanted, spoken, seen = _plain(phrase).split(" "), [_plain(word["text"]) for word in self.words], 0
        for index in range(len(spoken) - len(wanted) + 1):
            if spoken[index:index + len(wanted)] == wanted:
                seen += 1
                if seen == occurrence:
                    return self.words[index]["start"]
        raise ValueError(f'"{phrase}" is not spoken in scene "{self.id}": "{" ".join(word["text"] for word in self.words)}"')


def scene(name):
    """The times of a scene in `video.ts`, so that the movement lands on the words."""
    for data in _job["scenes"]:
        if data["id"] == name:
            _used.add(name)
            return Scene(data)
    raise ValueError(f'No scene "{name}". There are: {", ".join(data["id"] for data in _job["scenes"])}')


def reset(look="film"):
    """An empty file with the size and speed of the video. look: "film" is soft in the highlights, "flat" keeps colours exact."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _settings(look)


def open_file(path, look=None):
    """Opens a .blend file of the user, given relative to the script. Never saves it."""
    bpy.ops.wm.open_mainfile(filepath=os.path.join(_job["scripts"], path), load_ui=False, use_scripts=False)
    _settings(look)


def _settings(look):
    s = bpy.context.scene
    s.render.fps, s.render.fps_base = FPS, 1
    s.render.resolution_x, s.render.resolution_y = WIDTH, HEIGHT
    s.frame_start = 0
    if s.world is None:
        s.world = bpy.data.worlds.new("World")
    if look:
        s.view_settings.view_transform = "AgX" if look == "film" else "Standard"


def color(value):
    """"#RRGGBB" as Blender wants it: linear, with alpha."""
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
        raise ValueError(f'Write colours as "#RRGGBB", got "{value}"')
    parts = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts], 1)


def material(name, base="#CCCCCC", rough=0.5, metal=0.0, glow=0.0, glass=0.0):
    """A material that survives the export to the engine, except glass."""
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    surface = next(node for node in made.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    values = {"Base Color": color(base), "Roughness": rough, "Metallic": metal, "Transmission Weight": glass}
    if glow:
        values |= {"Emission Color": color(base), "Emission Strength": glow}
    for key_name, value in values.items():
        surface.inputs[key_name].default_value = value
    return made


def give(thing, *materials, smooth=False, bevel=0.0):
    """Puts materials on an object. A small bevel catches light on edges and makes it look real."""
    thing.data.materials.clear()
    for made in materials:
        thing.data.materials.append(made)
    if smooth:
        thing.data.shade_smooth()
    if bevel:
        edge = thing.modifiers.new("Bevel", "BEVEL")
        edge.width, edge.segments, edge.limit_method = bevel, 3, "ANGLE"
    return thing


def key(thing, path, moments, ease="smooth"):
    """Moves something: key(ball, "location", {0: (0, 0, 3), 1.2: (0, 0, 0)}). Seconds to values.
    ease: "smooth", "linear", "hold", "overshoot" or "bounce". Works for objects, lights, cameras and shape keys."""
    if ease not in _EASES:
        raise ValueError(f'Unknown ease "{ease}". Valid: {", ".join(_EASES)}')
    for second, value in sorted(moments.items()):
        setattr(thing, path, value)
        thing.keyframe_insert(data_path=path, frame=second * FPS)
    full = thing.path_from_id(path)
    for curve in _curves(thing.id_data):
        if curve.data_path == full:
            for point in curve.keyframe_points:
                point.interpolation = _EASES[ease]
                if ease in {"overshoot", "bounce"}:
                    point.easing = "EASE_OUT"
            curve.update()


def _curves(owner):
    """The movement curves of an object, light or other data. From Blender 4.4 an object and its shape keys share one action."""
    data = owner.animation_data
    if not hasattr(data, "action_slot"):
        return list(data.action.fcurves)
    return [curve for layer in data.action.layers for strip in layer.strips for curve in strip.channelbag(data.action_slot).fcurves]


def camera(eye, look, lens=50, focus=None, fstop=2.8):
    """A camera at `eye` that always looks at `look`. Returns both objects: move either with `key(..., "location", ...)`.
    lens: 24 wide, 50 natural, 85 close. focus: an object or "look" to keep sharp while the rest blurs."""
    target = bpy.data.objects.new("Look", None)
    made = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    for thing, place in ((target, look), (made, eye)):
        thing.location = place
        bpy.context.scene.collection.objects.link(thing)
    follow = made.constraints.new("TRACK_TO")
    follow.target, follow.track_axis, follow.up_axis = target, "TRACK_NEGATIVE_Z", "UP_Y"
    made.data.lens, made.data.sensor_fit = lens, "AUTO"
    if focus is not None:
        made.data.dof.use_dof = True
        made.data.dof.focus_object = target if focus == "look" else focus
        made.data.dof.aperture_fstop = fstop
    bpy.context.scene.camera = made
    return made, target


def light(place, towards=(0, 0, 0), power=500, size=2.0, tint="#FFFFFF"):
    """A soft rectangular lamp. Larger is softer. Power in watts: 500 is strong at 4 metres."""
    made = bpy.data.objects.new("Light", bpy.data.lights.new("Light", "AREA"))
    made.data.energy, made.data.size, made.data.color = power, size, color(tint)[:3]
    made.location = place
    made.rotation_euler = (Vector(towards) - Vector(place)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(made)
    return made


def world(tint="#FFFFFF", strength=0.3):
    """Even light from everywhere. It is also the background, unless the shot is transparent."""
    w = bpy.context.scene.world
    w.use_nodes = True
    back = next(node for node in w.node_tree.nodes if node.type == "BACKGROUND")
    back.inputs["Color"].default_value, back.inputs["Strength"].default_value = color(tint), strength


def studio(towards=(0, 0, 0.5), scale=1.0, power=1.0):
    """Three lamps for a thing about `scale` metres large: warm in front, soft at the side, cool behind."""
    at = Vector(towards)
    for place, watts, size, tint in (((-3, -4, 4), 420, 2.5, "#FFF1DE"), ((4, -3, 1.5), 130, 4, "#FFFFFF"), ((1.5, 4, 3.5), 520, 1.5, "#CFE2FF")):
        light(at + Vector(place) * scale, at, watts * power * scale ** 2, size * scale, tint)
    world("#FFFFFF", 0.15)


def _name(name):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name):
        raise ValueError(f'Names are lower-case words with dashes, got "{name}"')
    if any(entry["name"] == name for entry in _made):
        raise ValueError(f'"{name}" is made twice in this script')
    return name


def _note(**entry):
    _made.append({**entry, "scenes": sorted(_used)})
    with open(_job["results"], "w", encoding="utf-8") as file:
        json.dump(_made, file)


def model(name, things=None, seconds=0, clips=False):
    """Writes public/blender/<name>.glb for `Model3D`. All objects, or only `things`, without cameras and lights.
    seconds: length of the movement to take along. clips: one clip for each action, for a rigged character."""
    _name(name)
    if _job["at"]:
        return
    bpy.ops.object.select_all(action="DESELECT")
    chosen = [thing for thing in (things or bpy.context.scene.objects) if thing.type in {"MESH", "CURVE", "FONT", "SURFACE", "META", "ARMATURE", "EMPTY"}]
    if not any(thing.type != "EMPTY" for thing in chosen):
        raise ValueError("There is nothing to export")
    for thing in chosen:
        thing.select_set(True)
    if seconds:
        bpy.context.scene.frame_end = math.ceil(seconds * FPS)
    os.makedirs(_job["public"], exist_ok=True)
    file = os.path.join(_job["public"], f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=file, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_cameras=False, export_lights=False,
        export_animations=bool(seconds or clips), export_animation_mode="ACTIONS" if clips else "SCENE", export_force_sampling=True,
    )
    _note(kind="model", name=name, file=file)


def _device():
    """The fastest graphics card Cycles can use, or the processor."""
    settings = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            settings.compute_device_type = kind
        except TypeError:
            continue  # Not on this system.
        settings.get_devices()
        cards = [device for device in settings.devices if device.type == kind]
        if cards:
            for device in settings.devices:
                device.use = device.type == kind
            return kind
    return None


def film(name, seconds, transparent=False, engine="cycles", samples=128, blur=True):
    """Renders public/blender/<name>.webm for `Footage`, starting at second 0.
    engine: "cycles" is real light and slow, "eevee" is several times faster and good for simple materials.
    transparent: only the things, to lay over the engine's own picture. blur: motion blur."""
    _name(name)
    s = bpy.context.scene
    if s.camera is None:
        raise ValueError("There is no camera. Make one with ms.camera(eye, look)")
    device = None
    if engine == "cycles":
        s.render.engine = "CYCLES"
        device = _device()
        s.cycles.device = "GPU" if device else "CPU"
        s.cycles.samples = min(samples, 16) if _job["draft"] else samples
        s.cycles.use_adaptive_sampling = s.cycles.use_denoising = True
        s.cycles.denoising_use_gpu = device is not None
        s.render.use_persistent_data = True
    elif engine == "eevee":
        known = {item.identifier for item in s.render.bl_rna.properties["engine"].enum_items} | {"BLENDER_EEVEE_NEXT"}
        for candidate in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
            try:
                s.render.engine = candidate
                break
            except TypeError:
                continue
        else:
            raise ValueError(f"No Eevee in this Blender: {known}")
        s.eevee.taa_render_samples = min(samples, 16) if _job["draft"] else min(samples, 64)
    else:
        raise ValueError(f'engine is "cycles" or "eevee", got "{engine}"')
    s.render.use_motion_blur, s.render.motion_blur_shutter = blur, 0.5
    s.render.film_transparent = transparent
    s.render.resolution_percentage = 50 if _job["draft"] else 100
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.render.use_file_extension = True
    where = f" on {device or 'the processor, which is slow'}" if engine == "cycles" else ""
    print(f"MOTIONSTUDIO {name}: {engine}{where}", flush=True)

    if _job["at"]:
        for second in _job["at"]:
            if second > seconds:
                continue
            file = os.path.join(_job["stills"], f"{name}-{second:.2f}s.png")
            s.render.filepath = file
            s.frame_set(round(second * FPS))
            bpy.ops.render.render(write_still=True)
            _note(kind="still", name=f"{name}-{second}", file=file, at=second)
        return

    count = max(1, math.ceil(seconds * FPS))
    state = json.dumps([_job["state"], name, count, transparent, engine, samples, blur])
    folder = os.path.join(_job["frames"], f"{name}-{hashlib.sha256(state.encode()).hexdigest()[:12]}")
    entry = {"kind": "film", "name": name, "folder": folder, "count": count, "transparent": transparent}
    if os.path.exists(os.path.join(folder, "done")) and os.path.exists(os.path.join(_job["public"], f"{name}.webm")):
        _note(**entry, ready=True)
        return
    # Frames of an older version of this shot would only fill the disk.
    if os.path.isdir(_job["frames"]):
        for old in os.listdir(_job["frames"]):
            if re.fullmatch(re.escape(name) + r"-[0-9a-f]{12}", old) and old != os.path.basename(folder):
                shutil.rmtree(os.path.join(_job["frames"], old), ignore_errors=True)
    os.makedirs(folder, exist_ok=True)
    # Continues an interrupted run. The newest picture may be only half written.
    ready = sorted((os.path.join(folder, file) for file in os.listdir(folder) if file.endswith(".png")), key=os.path.getmtime)
    if ready:
        os.remove(ready[-1])
    s.frame_start, s.frame_end, s.frame_step = 0, count - 1, 1
    s.render.use_overwrite, s.render.use_placeholder = False, False
    s.render.filepath = os.path.join(folder, "#####")
    bpy.ops.render.render(animation=True)
    _note(**entry, ready=False)
