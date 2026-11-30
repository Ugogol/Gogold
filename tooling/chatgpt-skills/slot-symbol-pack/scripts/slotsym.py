"""slotsym — build and validate a slot-symbol pack (static art + Spine 4.2 rig).

    python slotsym.py normalize <painted.png> --out work/<name>.png
    python slotsym.py guide     work/<name>.png
    python slotsym.py build     <spec.py> --out packs/
    python slotsym.py validate  packs/<name> [packs/<other> ...]

Needs Pillow and numpy only. A spec is a Python file (see assets/example_spec.py)
that imports the mask and motion helpers below.

Coordinates used in a spec
  pivots, masks   PIXELS of the 1024 canvas, origin top-left, Y DOWN
                  (read them on the image written by `guide`)
  poses           rotate in degrees, positive = counter-clockwise on screen;
                  x to the right, y UP (y = 10 lifts the part); sx, sy scale
"""

import argparse
import importlib.util
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CANVAS = 1024
FILL = 0.86  # largest side of the drawing / canvas
SPINE_VERSION = "4.2.120"
ROLES = ("low", "high", "wild", "scatter", "special")

# name: (min s, max s, loop, required for these roles)
STATES = {
    "idle": (2.4, 6.0, True, ROLES),
    "land": (0.3, 0.5, False, ROLES),
    "win": (0.5, 2.0, False, ROLES),
    "clear": (0.3, 0.45, False, ROLES),
    "anticipation": (1.2, 2.4, True, ("scatter",)),
    "trigger": (0.8, 1.6, False, ("scatter",)),
}
EVENTS = {"land": "contact", "win": "win_peak", "clear": "cleared", "trigger": "trigger_peak"}


# ── Mask helpers (pixel coordinates, Y down) ─────────────────────────────────
def smoothstep(edge0, edge1, x):
    if edge0 == edge1:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)


def ellipse(cx, cy, rx, ry, soft=0.3):
    """1 inside the ellipse, 0 outside, soft edge (`soft` = fraction of the radius)."""
    return lambda x, y: smoothstep(1 + soft, 1 - soft, math.hypot((x - cx) / rx, (y - cy) / ry))


def halfplane(nx, ny, offset, soft=40):
    """1 where nx*x + ny*y > offset (e.g. halfplane(0, 1, 600) = everything below y 600)."""
    return lambda x, y: smoothstep(offset - soft, offset + soft, nx * x + ny * y)


def sector(cx, cy, direction_deg, width_deg=50, r_min=40, r_soft=50):
    """Wedge around a direction seen from (cx, cy): petals, rays, points of a star.
    direction: 0 = right, 90 = up, 180 = left, 270 = down."""
    d0 = math.radians(direction_deg)

    def mask(x, y):
        dx, dy = x - cx, cy - y
        r = math.hypot(dx, dy)
        if r < 1e-6:
            return 0.0
        diff = abs((math.atan2(dy, dx) - d0 + math.pi) % (2 * math.pi) - math.pi)
        return smoothstep(math.radians(width_deg), math.radians(width_deg * 0.45), diff) * smoothstep(r_min, r_min + r_soft, r)

    return mask


def both(*masks):
    def mask(x, y):
        value = 1.0
        for m in masks:
            value *= m(x, y)
        return value

    return mask


def either(*masks):
    return lambda x, y: max(m(x, y) for m in masks)


def outside(mask):
    return lambda x, y: 1.0 - mask(x, y)


# ── Motion helpers ───────────────────────────────────────────────────────────
def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def keys(t, points):
    """Eased interpolation between (time, value) keys; held before and after."""
    if t <= points[0][0]:
        return points[0][1]
    for (t0, v0), (t1, v1) in zip(points, points[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0))
    return points[-1][1]


def spring(t, t0, amp, freq, damping):
    """Damped overshoot starting at t0 (0 before): follow-through of leaves, ears, tails."""
    if t < t0:
        return 0.0
    u = t - t0
    return amp * math.exp(-damping * u) * math.sin(2 * math.pi * freq * u)


def settle(t, duration, tail=0.12):
    """Multiply a pose by this so the animation ends EXACTLY on the rest pose."""
    return 1.0 - smoothstep(duration - tail, duration, t)


def wave(t, period, phase=0.0):
    """Sine that loops exactly on `period`: the only safe building block of an idle."""
    return math.sin(2 * math.pi * (t / period + phase))


def sway(t, period, phase=0.0):
    """`wave` shifted to start at 0: an idle built on it begins ON the rest pose,
    loops exactly, and `phase` (0..1) still makes a part lag behind another."""
    return wave(t, period, phase) - math.sin(2 * math.pi * phase)


def scaled(pose_table, s):
    """Pull a {bone: pose} table toward rest by factor s (1 = full pose, 0 = rest)."""
    out = {}
    for bone, pose in pose_table.items():
        if not isinstance(pose, dict):
            out[bone] = pose
            continue
        out[bone] = {k: (1 + (v - 1) * s if k in ("sx", "sy") else v * s) for k, v in pose.items()}
    return out


def land_body(t):
    """Common impact on the `symbol` bone: squash, rebound, rest (0.26 s)."""
    return {
        "sx": keys(t, [(0, 1), (0.06, 1.08), (0.16, 0.97), (0.26, 1)]),
        "sy": keys(t, [(0, 1), (0.06, 0.9), (0.16, 1.03), (0.26, 1)]),
        "y": keys(t, [(0, 0), (0.06, -16), (0.16, 10), (0.26, 0)]),
    }


def shrink_fade(t, duration, start=0.12, spin=0.0, rise=0.0):
    """Common exit on the `symbol` bone: tiny swell, then shrink. Pair with `alpha`."""
    k = keys(t, [(0, 1), (start, 1.04), (duration, 0.08)])
    return {"sx": k, "sy": k, "rotate": keys(t, [(start, 0), (duration, spin)]), "y": keys(t, [(start, 0), (duration, rise)])}


def fade_out(t, duration, start=0.16):
    return keys(t, [(start, 1), (duration, 0)])


# ── Image tools ──────────────────────────────────────────────────────────────
def fail(message):
    print("ERROR: " + message)
    sys.exit(1)


def load_rgba(path):
    return Image.open(path).convert("RGBA")


def alpha_of(image):
    return np.asarray(image.getchannel("A"), dtype=np.uint8)


def bbox_of(alpha, threshold=8):
    ys, xs = np.where(alpha > threshold)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def resize_rgba(image, size):
    """Resize in premultiplied alpha: no dark or white fringe on the outline."""
    return image.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


def cmd_normalize(args):
    image = load_rgba(args.image)
    alpha = alpha_of(image)
    if alpha.min() == 255:
        fail("the image has no transparency. Regenerate it with a transparent background; do not key out a painted background.")
    corners = [alpha[0, 0], alpha[0, -1], alpha[-1, 0], alpha[-1, -1]]
    if max(corners) > 8:
        fail("the corners are not transparent: the drawing is cropped or sits on a backdrop.")

    # Cut-out residue: faint pixels away from the body leave ghost outlines in game.
    small = image.getchannel("A").resize((256, 256), Image.BILINEAR)
    core = small.point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.MaxFilter(9))
    keep = np.asarray(core.resize(image.size, Image.BILINEAR)) > 0
    data = np.array(image)
    dust = (~keep) & (data[..., 3] > 0)
    data[dust, 3] = 0
    data[data[..., 3] < 6, 3] = 0
    removed = int(dust.sum())
    image = Image.fromarray(data, "RGBA")

    box = bbox_of(data[..., 3])
    if box is None:
        fail("nothing left after cleaning: the drawing is almost transparent.")
    x0, y0, x1, y1 = box
    if x0 == 0 or y0 == 0 or x1 == image.width or y1 == image.height:
        fail("the drawing touches the edge of the image: it is cropped. Regenerate with margin all around.")
    width, height = x1 - x0, y1 - y0
    target = FILL * CANVAS
    scale = target / max(width, height)
    if scale > 1.15:
        fail(f"the drawing is only {max(width, height)} px: it would be enlarged x{scale:.2f}. Paint it at least {int(target)} px large; a master is never upscaled.")
    crop = image.crop(box)
    new_size = (max(1, round(width * scale)), max(1, round(height * scale)))
    crop = resize_rgba(crop, new_size)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.alpha_composite(crop, ((CANVAS - new_size[0]) // 2, (CANVAS - new_size[1]) // 2))
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    canvas.save(args.out)
    note = " (slightly enlarged: prefer a larger painting)" if scale > 1 else ""
    print(f"{args.out}: {CANVAS}x{CANVAS}, drawing {new_size[0]}x{new_size[1]}, scale x{scale:.2f}{note}, {removed} residue pixels removed")


def checker(size, a=(74, 68, 92), b=(88, 82, 108), cell=32):
    image = Image.new("RGB", (size, size), a)
    draw = ImageDraw.Draw(image)
    for y in range(0, size, cell):
        for x in range(0, size, cell):
            if (x // cell + y // cell) % 2:
                draw.rectangle([x, y, x + cell - 1, y + cell - 1], fill=b)
    return image


def cmd_guide(args):
    image = load_rgba(args.image)
    if image.size != (CANVAS, CANVAS):
        fail("run `normalize` first: the guide is drawn on the 1024 canvas.")
    base = checker(CANVAS).convert("RGBA")
    base.alpha_composite(image)
    draw = ImageDraw.Draw(base)
    for v in range(0, CANVAS + 1, 64):
        major = v % 128 == 0
        color = (255, 255, 255, 150) if major else (255, 255, 255, 60)
        draw.line([(v, 0), (v, CANVAS)], fill=color, width=1)
        draw.line([(0, v), (CANVAS, v)], fill=color, width=1)
        if major:
            draw.text((v + 3, 3), str(v), fill=(255, 240, 120, 255))
            draw.text((3, v + 3), str(v), fill=(255, 240, 120, 255))
    out = args.out or os.path.splitext(args.image)[0] + "_guide.png"
    base.convert("RGB").save(out)
    print(f"{out}: grid every 64 px, labels every 128 px (x to the right, y down)")


# ── Rig ──────────────────────────────────────────────────────────────────────
def load_spec(path):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    spec = importlib.util.spec_from_file_location("symbol_spec", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def grid_mesh(box, grid):
    """Grid over the drawing box. Spine order: hull first (clockwise from top-left)."""
    x0, y0, x1, y1 = box
    hull = [(c, 0) for c in range(grid)]
    hull += [(grid - 1, r) for r in range(1, grid)]
    hull += [(c, grid - 1) for c in range(grid - 2, -1, -1)]
    hull += [(0, r) for r in range(grid - 2, 0, -1)]
    interior = [(c, r) for r in range(1, grid - 1) for c in range(1, grid - 1)]
    order = hull + interior
    index = {cell: i for i, cell in enumerate(order)}
    pixels = [(x0 + (x1 - x0) * c / (grid - 1), y0 + (y1 - y0) * r / (grid - 1)) for c, r in order]
    triangles = []
    for r in range(grid - 1):
        for c in range(grid - 1):
            a, b = index[(c, r)], index[(c + 1, r)]
            cc, d = index[(c, r + 1)], index[(c + 1, r + 1)]
            triangles += [a, cc, b, b, cc, d]
    return pixels, triangles, len(hull)


def to_skeleton(px, py):
    return px - CANVAS / 2, CANVAS / 2 - py


def simplify(times, values, tolerance):
    """Drop keys that linear interpolation of their neighbours restores within tolerance."""
    keep = [0]
    i = 0
    n = len(times)
    while i < n - 1:
        j = n - 1
        while j > i + 1:
            ok = True
            for k in range(i + 1, j):
                u = (times[k] - times[i]) / (times[j] - times[i])
                for a, b, c in zip(values[i], values[j], values[k]):
                    if abs(a + (b - a) * u - c) > tolerance:
                        ok = False
                        break
                if not ok:
                    break
            if ok:
                break
            j -= 1
        keep.append(j)
        i = j
    return keep


def bake(motion, duration, fps, bones):
    steps = max(2, round(duration * fps))
    times = [round(duration * i / steps, 4) for i in range(steps + 1)]
    samples = [motion(t) or {} for t in times]
    timelines = {}
    for bone in bones:
        poses = [s.get(bone, {}) for s in samples]
        rotate = [(p.get("rotate", 0.0),) for p in poses]
        translate = [(p.get("x", 0.0), p.get("y", 0.0)) for p in poses]
        scale = [(p.get("sx", 1.0), p.get("sy", 1.0)) for p in poses]
        channels = {}
        if any(abs(v[0]) > 1e-4 for v in rotate):
            channels["rotate"] = [{"time": times[i], "value": round(rotate[i][0], 3)} for i in simplify(times, rotate, 0.02)]
        if any(abs(v[0]) > 1e-3 or abs(v[1]) > 1e-3 for v in translate):
            channels["translate"] = [{"time": times[i], "x": round(translate[i][0], 2), "y": round(translate[i][1], 2)} for i in simplify(times, translate, 0.05)]
        if any(abs(v[0] - 1) > 1e-5 or abs(v[1] - 1) > 1e-5 for v in scale):
            channels["scale"] = [{"time": times[i], "x": round(scale[i][0], 4), "y": round(scale[i][1], 4)} for i in simplify(times, scale, 0.0004)]
        if channels:
            timelines[bone] = channels
    alpha = None
    if any("alpha" in s for s in samples):
        values = [(max(0.0, min(1.0, s.get("alpha", 1.0))),) for s in samples]
        alpha = [{"time": times[i], "color": "ffffff%02x" % round(values[i][0] * 255)} for i in simplify(times, values, 0.004)]
    return timelines, alpha


def read_layers(spec, here, image):
    """Back-to-front list of {name (atlas region), layer, image}."""
    folder = getattr(spec, "LAYERS", None)
    if not folder:
        return [{"name": spec.NAME, "layer": None, "image": image}]
    folder = folder if os.path.isabs(folder) else os.path.join(here, folder)
    info = json.load(open(os.path.join(folder, "layers.json"), encoding="utf-8"))
    if not info.get("passed"):
        fail("these layers did not pass `layers.py check`: fix them first.")
    out = []
    for entry in info["layers"]:
        layer = load_rgba(os.path.join(folder, entry["file"]))
        if layer.size != (CANVAS, CANVAS):
            fail("layers must be cut from the normalized 1024 still.")
        out.append({"name": f"{spec.NAME}_{entry['name']}", "layer": entry["name"], "image": layer})
    return out


def pack_page(layers):
    """One atlas page. A single image keeps the full canvas; layers are trimmed and shelved."""
    if layers[0]["layer"] is None:
        layers[0]["region"] = (0, 0, CANVAS, CANVAS)
        x0, y0, x1, y1 = bbox_of(alpha_of(layers[0]["image"]))
        pad = 24
        layers[0]["box"] = (max(0, x0 - pad), max(0, y0 - pad), min(CANVAS, x1 + pad), min(CANVAS, y1 + pad))
        return layers[0]["image"].copy()
    for layer in layers:
        box = bbox_of(alpha_of(layer["image"]), threshold=0)
        if box is None:
            fail(f"layer `{layer['layer']}` is empty.")
        x0, y0, x1, y1 = box
        layer["box"] = (max(0, x0 - 2), max(0, y0 - 2), min(CANVAS, x1 + 2), min(CANVAS, y1 + 2))
    x = y = row = width = 0
    gap = 4
    for layer in sorted(layers, key=lambda l: -(l["box"][3] - l["box"][1])):
        w, h = layer["box"][2] - layer["box"][0], layer["box"][3] - layer["box"][1]
        if x + w > 2048:
            x, y, row = 0, y + row + gap, 0
        layer["region"] = (x, y, w, h)
        x += w + gap
        row = max(row, h)
        width = max(width, x - gap)
    height = y + row
    if height > 2048:
        fail("the layers do not fit a 2048 page: fewer or smaller layers.")
    page = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    for layer in layers:
        page.paste(layer["image"].crop(layer["box"]), layer["region"][:2])
    return page


def build_skeleton(spec, layers):
    grid = getattr(spec, "GRID", 21)
    bones = [{"name": "root"}, {"name": "symbol", "parent": "root"}]
    world = {"root": (0.0, 0.0), "symbol": (0.0, 0.0)}
    # PARTS lists children first (mask priority); bones are written parents first.
    pending = list(spec.PARTS)
    while pending:
        progressed = False
        for part in list(pending):
            parent = part.get("parent", "symbol")
            if parent in world:
                wx, wy = to_skeleton(*part["pivot"])
                px, py = world[parent]
                bones.append({"name": part["bone"], "parent": parent, "x": round(wx - px, 2), "y": round(wy - py, 2)})
                world[part["bone"]] = (wx, wy)
                pending.remove(part)
                progressed = True
        if not progressed:
            fail("PARTS: a `parent` names a bone that does not exist: " + ", ".join(p["bone"] for p in pending))
    bone_index = {b["name"]: i for i, b in enumerate(bones)}

    layered = layers[0]["layer"] is not None
    layer_names = [l["layer"] for l in layers]
    base_layer = next((n for n in layer_names if n not in world), layer_names[0])
    for part in spec.PARTS:
        if part["bone"] not in layer_names and "mask" not in part:
            fail(f"part `{part['bone']}` has no layer of its own, so it needs a `mask`.")
        if layered and part["bone"] not in layer_names and part.get("layer", base_layer) not in layer_names:
            fail(f"part `{part['bone']}`: layer `{part.get('layer')}` does not exist ({', '.join(layer_names)}).")
    if layered:
        for name in layer_names:
            if name != base_layer and name not in world:
                fail(f"layer `{name}` has no bone: add a part named `{name}` to PARTS (its pivot is printed by `layers.py check`).")

    slots, attachments = [], {}
    for layer in layers:
        # A layer named like a bone rides that bone; the base layer rides `symbol`.
        home = layer["layer"] if layered and layer["layer"] in world else "symbol"
        if layered:
            bending = [p for p in spec.PARTS if p["bone"] not in layer_names and p.get("layer", base_layer) == layer["layer"]]
        else:
            bending = list(spec.PARTS)
        pixels, triangles, hull = grid_mesh(layer["box"], grid if home == "symbol" else max(9, grid // 2 + 1))
        if layered:
            rx, ry, rw, rh = layer["box"][0], layer["box"][1], layer["region"][2], layer["region"][3]
        else:
            rx, ry, rw, rh = 0, 0, CANVAS, CANVAS
        vertices, uvs = [], []
        for px, py in pixels:
            uvs += [round((px - rx) / rw, 6), round((py - ry) / rh, 6)]
            sx, sy = to_skeleton(px, py)
            weights, remaining = [], 1.0
            for part in bending:  # children first: a jaw takes its vertices before the head
                w = max(0.0, min(1.0, part["mask"](px, py))) * remaining
                if w > 0.004:
                    weights.append((part["bone"], w))
                    remaining -= w
            weights.append((home, max(0.0, remaining)))
            weights = sorted(weights, key=lambda item: -item[1])[:4]
            total = sum(w for _, w in weights) or 1.0
            vertices.append(len(weights))
            for bone, w in weights:
                bx, by = world[bone]
                vertices += [bone_index[bone], round(sx - bx, 2), round(sy - by, 2), round(w / total, 4)]
        slot = layer["layer"] if layered else "symbol"
        slots.append({"name": slot, "bone": "symbol", "attachment": layer["name"]})
        attachments[slot] = {layer["name"]: {"type": "mesh", "uvs": uvs, "triangles": triangles, "vertices": vertices, "hull": hull,
                                             "width": layer["region"][2], "height": layer["region"][3]}}

    animations, events = {}, {}
    own = [b["name"] for b in bones if b["name"] != "root"]
    fps = getattr(spec, "FPS", 30)
    for state, entry in spec.ANIMATIONS.items():
        duration, motion = entry[0], entry[1]
        timelines, alpha_keys = bake(motion, duration, fps, own)
        animation = {"bones": timelines}
        if alpha_keys:
            animation["slots"] = {slot["name"]: {"rgba": alpha_keys} for slot in slots}
        for event_name, event_time in entry[2:]:
            animation.setdefault("events", []).append({"time": round(event_time, 3), "name": event_name})
            events[event_name] = {}
        animations[state] = animation

    return {
        "skeleton": {"spine": SPINE_VERSION, "x": -CANVAS / 2, "y": -CANVAS / 2, "width": CANVAS, "height": CANVAS, "fps": fps, "images": "./"},
        "bones": bones,
        "slots": slots,
        "skins": [{"name": "default", "attachments": attachments}],
        "events": events,
        "animations": animations,
    }


def write_atlas(path, page_name, page, layers):
    lines = [page_name, f"size: {page.width}, {page.height}", "format: RGBA8888", "filter: Linear, Linear", "repeat: none", "pma: false"]
    for layer in layers:
        x, y, w, h = layer["region"]
        lines += [layer["name"], "  rotate: false", f"  xy: {x}, {y}", f"  size: {w}, {h}", f"  orig: {w}, {h}", "  offset: 0, 0", "  index: -1"]
    open(path, "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")


def read_atlas(path):
    """({region name: (x, y, w, h)}, page file name, page size, raw text)."""
    lines = [line.rstrip("\n") for line in open(path, encoding="utf-8")]
    regions, size, current = {}, (0, 0), None
    for line in lines[1:]:
        if not line.strip():
            continue
        if not line.startswith(" ") and ":" not in line:
            current = line.strip()
            regions[current] = [0, 0, 0, 0]
        elif line.strip().startswith("size:") and current is None:
            size = tuple(int(v) for v in line.split(":")[1].split(","))
        elif current and line.strip().startswith("xy:"):
            regions[current][:2] = [int(v) for v in line.split(":")[1].split(",")]
        elif current and line.strip().startswith("size:"):
            regions[current][2:] = [int(v) for v in line.split(":")[1].split(",")]
    return {k: tuple(v) for k, v in regions.items()}, (lines[0].strip() if lines else ""), size, "\n".join(lines)


# ── Reading a skeleton back: the validator and the previews use THE FILE ─────
class Rig:
    def __init__(self, data, regions=None):
        self.data = data
        self.bones = data["bones"]
        self.index = {b["name"]: i for i, b in enumerate(self.bones)}
        self.meshes = []  # back to front: {slot, uvs, triangles, influences, region}
        skin = data["skins"][0]["attachments"]
        for slot in data["slots"]:
            attachment = skin[slot["name"]][slot["attachment"]]
            raw, count, influences, i = attachment["vertices"], len(attachment["uvs"]) // 2, [], 0
            for _ in range(count):
                n = int(raw[i])
                i += 1
                influences.append([(int(raw[i + 4 * k]), raw[i + 4 * k + 1], raw[i + 4 * k + 2], raw[i + 4 * k + 3]) for k in range(n)])
                i += 4 * n
            region = (regions or {}).get(slot["attachment"], (0, 0, CANVAS, CANVAS))
            self.meshes.append({"slot": slot["name"], "uvs": attachment["uvs"], "triangles": attachment["triangles"], "influences": influences, "region": region})

    @staticmethod
    def sample(keys_, t, fields, default):
        if not keys_:
            return default
        if t <= keys_[0].get("time", 0):
            return tuple(keys_[0].get(f, d) for f, d in zip(fields, default))
        for a, b in zip(keys_, keys_[1:]):
            ta, tb = a.get("time", 0), b.get("time", 0)
            if t <= tb:
                u = (t - ta) / (tb - ta) if tb > ta else 1.0
                return tuple(a.get(f, d) + (b.get(f, d) - a.get(f, d)) * u for f, d in zip(fields, default))
        return tuple(keys_[-1].get(f, d) for f, d in zip(fields, default))

    def duration(self, animation):
        end = 0.0
        for channels in animation.get("bones", {}).values():
            for keys_ in channels.values():
                end = max(end, keys_[-1].get("time", 0))
        for slot in animation.get("slots", {}).values():
            for keys_ in slot.values():
                end = max(end, keys_[-1].get("time", 0))
        for event in animation.get("events", []):
            end = max(end, event.get("time", 0))
        return end

    def alpha(self, animation, t):
        slots = animation.get("slots", {}) if animation else {}
        keys_ = next((slot["rgba"] for slot in slots.values() if "rgba" in slot), None)
        if not keys_:
            return 1.0
        values = [{"time": k.get("time", 0), "a": int(k["color"][6:8], 16) / 255} for k in keys_]
        return self.sample(values, t, ("a",), (1.0,))[0]

    def world(self, animation, t):
        """World matrix (a, b, c, d, x, y) of every bone at time t (None = setup pose)."""
        out = []
        for bone in self.bones:
            channels = animation.get("bones", {}).get(bone["name"], {}) if animation else {}
            rot = self.sample(channels.get("rotate"), t, ("value",), (0.0,))[0] + bone.get("rotation", 0)
            tx, ty = self.sample(channels.get("translate"), t, ("x", "y"), (0.0, 0.0))
            sx, sy = self.sample(channels.get("scale"), t, ("x", "y"), (1.0, 1.0))
            r = math.radians(rot)
            la, lb, lc, ld = math.cos(r) * sx, -math.sin(r) * sy, math.sin(r) * sx, math.cos(r) * sy
            lx, ly = bone.get("x", 0) + tx, bone.get("y", 0) + ty
            if "parent" not in bone:
                out.append((la, lb, lc, ld, lx, ly))
                continue
            pa, pb, pc, pd, px, py = out[self.index[bone["parent"]]]
            out.append((pa * la + pb * lc, pa * lb + pb * ld, pc * la + pd * lc, pc * lb + pd * ld, pa * lx + pb * ly + px, pc * lx + pd * ly + py))
        return out

    def mesh_vertices(self, animation, t):
        """World position of every vertex, one array per mesh (back to front)."""
        world = self.world(animation, t)
        out = []
        for mesh in self.meshes:
            points = np.zeros((len(mesh["influences"]), 2))
            for i, influences in enumerate(mesh["influences"]):
                x = y = 0.0
                for bone, vx, vy, w in influences:
                    a, b, c, d, wx, wy = world[bone]
                    x += (a * vx + b * vy + wx) * w
                    y += (c * vx + d * vy + wy) * w
                points[i] = (x, y)
            out.append(points)
        return out

    def vertices(self, animation, t):
        return np.concatenate(self.mesh_vertices(animation, t))


def render(rig, page, animation, t, size=384, zoom=0.78, background=None):
    """Software render of the deformed meshes: what the game will show, without Spine."""
    k = size / CANVAS * zoom
    out = Image.new("RGBa", (size, size), (0, 0, 0, 0))
    for mesh, points in zip(rig.meshes, rig.mesh_vertices(animation, t)):
        rx, ry, rw, rh = mesh["region"]
        dest = [(size / 2 + x * k, size / 2 - y * k) for x, y in points]
        src = [(rx + mesh["uvs"][2 * i] * rw, ry + mesh["uvs"][2 * i + 1] * rh) for i in range(len(points))]
        layer = Image.new("RGBa", (size, size), (0, 0, 0, 0))
        for i in range(0, len(mesh["triangles"]), 3):
            ia, ib, ic = mesh["triangles"][i:i + 3]
            (x0, y0), (x1, y1), (x2, y2) = dest[ia], dest[ib], dest[ic]
            (u0, v0), (u1, v1), (u2, v2) = src[ia], src[ib], src[ic]
            det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(det) < 1e-6:
                continue
            left, top = math.floor(min(x0, x1, x2)) - 1, math.floor(min(y0, y1, y2)) - 1
            right, bottom = math.ceil(max(x0, x1, x2)) + 1, math.ceil(max(y0, y1, y2)) + 1
            left, top, right, bottom = max(left, 0), max(top, 0), min(right, size), min(bottom, size)
            if right <= left or bottom <= top:
                continue
            # Affine dest -> src, then shifted so the tile's (0,0) is (left, top).
            a = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / det
            b = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / det
            d = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / det
            e = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / det
            c = u0 - a * x0 - b * y0 + a * (left + 0.5) + b * (top + 0.5) - 0.5
            f = v0 - d * x0 - e * y0 + d * (left + 0.5) + e * (top + 0.5) - 0.5
            tile = page.transform((right - left, bottom - top), Image.AFFINE, (a, b, c, d, e, f), Image.BILINEAR)
            mask = Image.new("L", tile.size, 0)
            polygon = [(x0 - left, y0 - top), (x1 - left, y1 - top), (x2 - left, y2 - top)]
            ImageDraw.Draw(mask).polygon(polygon, fill=255, outline=255)
            layer.paste(tile, (left, top), mask)
        if len(rig.meshes) == 1:
            out = layer
        else:
            merged = out.convert("RGBA")
            merged.alpha_composite(layer.convert("RGBA"))
            out = merged.convert("RGBa")
    out = out.convert("RGBA")
    alpha = rig.alpha(animation, t) if animation else 1.0
    if alpha < 0.999:
        out.putalpha(out.getchannel("A").point(lambda v: round(v * alpha)))
    if background is None:
        return out
    base = Image.new("RGBA", (size, size), background + (255,))
    base.alpha_composite(out)
    return base.convert("RGB")


def previews(rig, page, name, folder):
    page_p = page.convert("RGBa")
    for state, animation in rig.data["animations"].items():
        duration = rig.duration(animation)
        fps = 20
        frames = [render(rig, page_p, animation, min(duration, i / fps), background=(58, 51, 80)) for i in range(int(duration * fps) + 1)]
        loop = STATES.get(state, (0, 0, False))[2]
        frames[0].save(os.path.join(folder, f"{name}_{state}.gif"), save_all=True, append_images=frames[1:] + ([] if loop else [frames[-1]] * 8), duration=1000 // fps, loop=0)
        picks, cell = 8, 256
        strip = Image.new("RGB", (cell * picks, cell), (58, 51, 80))
        for i in range(picks):
            t = duration * i / (picks - 1)
            frame = render(rig, page_p, animation, t, size=cell, background=(58, 51, 80))
            ImageDraw.Draw(frame).text((4, 4), f"{t:.2f}s", fill=(255, 240, 120))
            strip.paste(frame, (cell * i, 0))
        strip.save(os.path.join(folder, f"{name}_{state}_strip.png"))


def rig_debug(spec, image, path):
    """Who moves what: one colour per bone, pivots as crosses. Look at it before trusting a rig."""
    colors = [(255, 80, 80), (80, 200, 255), (255, 210, 60), (120, 255, 140), (220, 120, 255), (255, 150, 60), (90, 255, 230), (255, 110, 190)]
    size = 512
    k = size / CANVAS
    base = checker(size, cell=16).convert("RGBA")
    base.alpha_composite(image.resize((size, size), Image.LANCZOS))
    overlay = np.zeros((size, size, 4), dtype=np.float32)
    step = 4
    for py in range(0, size, step):
        for px in range(0, size, step):
            remaining = 1.0
            color = np.zeros(3)
            for i, part in enumerate(spec.PARTS):
                if "mask" not in part:
                    continue
                w = max(0.0, min(1.0, part["mask"](px / k, py / k))) * remaining
                remaining -= w
                color += np.array(colors[i % len(colors)]) * w
            strength = 1 - remaining
            overlay[py:py + step, px:px + step] = (*color / max(strength, 1e-6), 150 * strength) if strength > 0.01 else (0, 0, 0, 0)
    tint =Image.fromarray(overlay.astype(np.uint8), "RGBA")
    base.alpha_composite(tint)
    draw = ImageDraw.Draw(base)
    for i, part in enumerate(spec.PARTS):
        x, y = part["pivot"][0] * k, part["pivot"][1] * k
        color = colors[i % len(colors)]
        draw.line([(x - 9, y), (x + 9, y)], fill=(0, 0, 0), width=5)
        draw.line([(x, y - 9), (x, y + 9)], fill=(0, 0, 0), width=5)
        draw.line([(x - 8, y), (x + 8, y)], fill=color, width=2)
        draw.line([(x, y - 8), (x, y + 8)], fill=color, width=2)
        draw.text((6, 6 + 14 * i), part["bone"], fill=color)
    base.convert("RGB").save(path)


def palette(image, count=8):
    """Dominant colours of the opaque pixels, most frequent first."""
    small = image.resize((128, 128), Image.LANCZOS)
    data = np.asarray(small).reshape(-1, 4)
    opaque = data[data[:, 3] > 200][:, :3]
    if len(opaque) < 32:
        return []
    strip = Image.fromarray(opaque.reshape(1, -1, 3), "RGB").quantize(count, method=Image.MEDIANCUT)
    colors = strip.getpalette()[: count * 3]
    counts = sorted(strip.getcolors(), reverse=True)
    return [tuple(colors[i * 3:i * 3 + 3]) for _, i in counts]


def palette_match(image, references):
    """Share of the symbol's opaque pixels close to a colour of the references (rough indicator)."""
    ref = []
    for r in references:
        ref += palette(r, 16)
    if not ref:
        return None
    ref = np.array(ref, dtype=np.float32)
    data = np.asarray(image.resize((96, 96), Image.LANCZOS)).reshape(-1, 4)
    opaque = data[data[:, 3] > 200][:, :3].astype(np.float32)
    if len(opaque) == 0:
        return None
    dist = np.sqrt(((opaque[:, None, :] - ref[None, :, :]) ** 2).sum(axis=2)).min(axis=1)
    return float((dist < 48).mean())


def contact_sheet(image, references, name, path):
    """The symbol at game sizes on dark, mid and light boards, next to the references."""
    backgrounds = [(28, 24, 40), (110, 104, 128), (226, 220, 206)]
    sizes = [384, 192, 96]
    width = sum(sizes) + 16 * (len(sizes) + 1)
    rows = len(backgrounds)
    ref_h = 220 if references else 0
    sheet = Image.new("RGB", (width, rows * 400 + ref_h + 70), (20, 20, 24))
    draw = ImageDraw.Draw(sheet)
    for r, color in enumerate(backgrounds):
        draw.rectangle([0, r * 400, width, r * 400 + 399], fill=color)
        x = 16
        for s in sizes:
            thumb = resize_rgba(image, (s, s))
            sheet.paste(thumb, (x, r * 400 + (400 - s) // 2), thumb)
            x += s + 16
    y = rows * 400 + 6
    for i, color in enumerate(palette(image)):
        draw.rectangle([16 + 40 * i, y, 16 + 40 * i + 36, y + 24], fill=color)
    draw.text((16 + 40 * 8 + 8, y + 6), f"{name}: palette", fill=(230, 230, 230))
    y += 34
    if references:
        x = 16
        for ref in references[:4]:
            thumb = ref.copy()
            thumb.thumbnail((200, 200), Image.LANCZOS)
            sheet.paste(thumb, (x, y), thumb)
            for i, color in enumerate(palette(ref, 6)):
                draw.rectangle([x + 30 * i, y + 204, x + 30 * i + 27, y + 216], fill=color)
            x += 216
        draw.text((x, y + 6), "references", fill=(230, 230, 230))
    sheet.save(path)


def cmd_build(args):
    spec = load_spec(args.spec)
    name = spec.NAME
    role = getattr(spec, "ROLE", None)
    if role not in ROLES:
        fail(f"ROLE must be one of {ROLES}")
    here = os.path.dirname(os.path.abspath(args.spec))
    image_path = spec.IMAGE if os.path.isabs(spec.IMAGE) else os.path.join(here, spec.IMAGE)
    image = load_rgba(image_path)
    if image.size != (CANVAS, CANVAS):
        fail("IMAGE must be the output of `normalize` (1024x1024).")
    references = []
    for ref in getattr(spec, "REFERENCES", []):
        references.append(load_rgba(ref if os.path.isabs(ref) else os.path.join(here, ref)))

    root = os.path.join(args.out, name)
    for sub in ("static", "paytable", "spine", "preview"):
        os.makedirs(os.path.join(root, sub), exist_ok=True)

    layers = read_layers(spec, here, image)
    page = pack_page(layers)
    skeleton = build_skeleton(spec, layers)
    json.dump(skeleton, open(os.path.join(root, "spine", f"{name}.json"), "w", encoding="utf-8"), separators=(",", ":"))
    write_atlas(os.path.join(root, "spine", f"{name}.atlas"), f"{name}.png", page, layers)
    page.save(os.path.join(root, "spine", f"{name}.png"))
    image.save(os.path.join(root, "static", f"{name}.png"))
    resize_rgba(image, (256, 256)).save(os.path.join(root, "paytable", f"{name}.png"))

    rig = Rig(skeleton, {layer["name"]: layer["region"] for layer in layers})
    previews(rig, page, name, os.path.join(root, "preview"))
    rig_debug(spec, image, os.path.join(root, "preview", f"{name}_rig.png"))
    contact_sheet(image, references, name, os.path.join(root, "preview", f"{name}_sheet.png"))

    manifest = {
        "name": name,
        "role": role,
        "mathId": getattr(spec, "MATH_ID", None),
        "canvas": CANVAS,
        "layers": [layer["layer"] for layer in layers] if layers[0]["layer"] else None,
        "spine": SPINE_VERSION,
        "generator": "slot-symbol-pack 1.1",
        "animations": {
            state: {"duration": round(rig.duration(animation), 3), "loop": STATES.get(state, (0, 0, False))[2], "events": animation.get("events", [])}
            for state, animation in skeleton["animations"].items()
        },
        "files": {"static": f"static/{name}.png", "paytable": f"paytable/{name}.png", "skeleton": f"spine/{name}.json", "atlas": f"spine/{name}.atlas", "page": f"spine/{name}.png"},
        "paletteMatch": palette_match(image, references),
        "notes": getattr(spec, "NOTES", ""),
    }
    json.dump(manifest, open(os.path.join(root, "manifest.json"), "w", encoding="utf-8"), indent=2)
    print(f"{root}: {len(skeleton['bones'])} bones, {len(skeleton['animations'])} animations, skeleton {os.path.getsize(os.path.join(root, 'spine', name + '.json')) // 1024} KB")
    print("Now LOOK at preview/*_rig.png, *_strip.png and *_sheet.png, then run `validate`.")


# ── Validation ───────────────────────────────────────────────────────────────
class Report:
    def __init__(self, name):
        self.name, self.errors, self.warnings, self.info = name, [], [], []

    def error(self, text):
        self.errors.append(text)

    def warn(self, text):
        self.warnings.append(text)

    def note(self, text):
        self.info.append(text)

    def show(self):
        print(f"\n== {self.name} ==")
        for text in self.info:
            print("  info   " + text)
        for text in self.warnings:
            print("  WARN   " + text)
        for text in self.errors:
            print("  ERROR  " + text)
        print("  " + ("FAILED" if self.errors else "PASSED") + f" ({len(self.errors)} errors, {len(self.warnings)} warnings)")


def check_image(report, path):
    image = load_rgba(path)
    if image.size != (CANVAS, CANVAS):
        report.error(f"{os.path.basename(path)} is {image.size}, expected {CANVAS}x{CANVAS}")
        return None
    alpha = alpha_of(image)
    box = bbox_of(alpha)
    if box is None or alpha.min() == 255:
        report.error("static image has no usable transparency")
        return None
    x0, y0, x1, y1 = box
    fill = max(x1 - x0, y1 - y0) / CANVAS
    if not 0.82 <= fill <= 0.9:
        report.error(f"drawing fills {fill:.0%} of the canvas, expected 86 % (82-90): run `normalize`")
    cx, cy = (x0 + x1) / 2 / CANVAS, (y0 + y1) / 2 / CANVAS
    if abs(cx - 0.5) > 0.02 or abs(cy - 0.5) > 0.02:
        report.error(f"drawing is off-centre ({cx:.2f}, {cy:.2f})")
    inside = alpha[y0:y1, x0:x1]
    coverage = float((inside > 128).mean())
    if coverage < 0.3:
        report.warn(f"the silhouette covers only {coverage:.0%} of its box: thin shapes vanish at 96 px")
    haze = float(((alpha > 0) & (alpha < 40)).mean())
    if haze > 0.03:
        report.warn(f"{haze:.1%} of the canvas is faint haze (alpha < 40): a painted glow or shadow? The game adds its own")
    small = np.asarray(resize_rgba(image, (96, 96)))
    opaque = small[small[..., 3] > 128][:, :3].astype(np.float32)
    if len(opaque):
        luma = opaque @ np.array([0.299, 0.587, 0.114])
        contrast = float(np.percentile(luma, 95) - np.percentile(luma, 5))
        if contrast < 60:
            report.warn(f"low internal contrast at 96 px ({contrast:.0f}/255): the drawing reads as a flat blob")
        report.note(f"fill {fill:.0%}, silhouette {coverage:.0%}, contrast at 96 px {contrast:.0f}")
    return image


def check_json(report, data, name):
    text = json.dumps(data)
    version = data.get("skeleton", {}).get("spine", "")
    if not version.startswith("4.2"):
        report.error(f"skeleton declares Spine `{version}`: must be 4.2.x")
    if '"angle"' in text:
        report.error('rotation keys use "angle" (Spine 3.8/4.0): the 4.2 runtime reads "value" and freezes the rig silently')
    if "constraints" in data:
        report.error("a `constraints` section is Spine 4.3: the 4.2 runtime drops it silently")
    if not data.get("bones") or "parent" in data["bones"][0]:
        report.error("the first bone must be the parentless root")
    names = [b["name"] for b in data.get("bones", [])]
    for i, bone in enumerate(data.get("bones", [])[1:], 1):
        if bone.get("parent") not in names[:i]:
            report.error(f"bone `{bone['name']}` is listed before its parent")
    skin = data.get("skins", [{}])[0].get("attachments", {})
    for slot in data.get("slots", []):
        attachment = skin.get(slot["name"], {}).get(slot.get("attachment"))
        if attachment is None:
            report.error(f"slot `{slot['name']}` has no attachment `{slot.get('attachment')}` in the skin")
        elif any(u < -1e-6 or u > 1 + 1e-6 for u in attachment.get("uvs", [])):
            report.error(f"`{slot['attachment']}`: uvs outside 0..1")
    if not data.get("slots"):
        report.error("the skeleton has no slot")


def check_atlas(report, path, data, folder):
    regions, page, size, text = read_atlas(path)
    if not os.path.exists(os.path.join(folder, page)):
        report.error(f"atlas page `{page}` is missing")
    if "pma: false" not in text.replace("pma:false", "pma: false"):
        report.error("atlas must declare `pma: false` (premultiplied pages render with coloured blotches)")
    for slot in data.get("slots", []):
        if slot.get("attachment") not in regions:
            report.error(f"atlas has no region `{slot.get('attachment')}`")
    if max(size) > 2048:
        report.error(f"atlas page {size[0]}x{size[1]} is larger than 2048")
    return regions


def motion_metrics(rig, animation, duration, size):
    n = max(2, round(duration * 60))
    frames = [rig.vertices(animation, duration * i / n) for i in range(n + 1)]
    rest = rig.vertices(None, 0)
    dist = lambda a, b: float(np.sqrt(((a - b) ** 2).sum(axis=1)).max())
    steps = [dist(frames[i], frames[i - 1]) for i in range(1, n + 1)]
    pct = lambda v: v / size * 100
    return {
        "start": pct(dist(frames[0], rest)),
        "end": pct(dist(frames[-1], rest)),
        "seam": pct(dist(frames[-1], frames[0])),
        "seam_speed": pct(abs(steps[0] - steps[-1])),
        "range": pct(max(dist(f, rest) for f in frames)),
        "peak": pct(max(steps)),
        "median": pct(sorted(steps)[len(steps) // 2]),
        "reach": float(max(np.abs(f).max() for f in frames)),
    }


def check_animations(report, rig, role, size):
    animations = rig.data.get("animations", {})
    for state, (low, high, loop, roles) in STATES.items():
        if role in roles and state not in animations:
            report.error(f"missing animation `{state}` (required for a {role} symbol)")
    for state, animation in animations.items():
        if state not in STATES:
            report.note(f"`{state}`: extra animation, not checked against a standard")
        low, high, loop, _ = STATES.get(state, (0.2, 6.0, False, ()))
        duration = rig.duration(animation)
        if not low - 1e-6 <= duration <= high + 1e-6:
            report.error(f"`{state}` lasts {duration:.2f} s, expected {low}-{high} s")
        m = motion_metrics(rig, animation, duration, size)
        label = f"`{state}` {duration:.2f} s: range {m['range']:.1f} %, fastest frame {m['peak']:.2f} %"
        report.note(label)
        if m["reach"] > CANVAS * 0.5 * 1.25:
            report.warn(f"`{state}` throws the drawing {m['reach'] / (CANVAS / 2) - 1:.0%} beyond the canvas: it will overlap its neighbours")
        end_alpha = rig.alpha(animation, duration)
        if state != "clear" and m["start"] > 0.05:
            report.error(f"`{state}` does not start on the rest pose ({m['start']:.2f} %): it will pop when it begins")
        if state == "clear":
            if m["start"] > 0.05:
                report.error("`clear` does not start on the rest pose")
            if end_alpha > 0.02:
                report.error("`clear` must end fully transparent (alpha 0)")
            if rig.alpha(animation, 0) < 0.98:
                report.error("`clear` must start fully opaque")
        elif end_alpha < 0.98 or rig.alpha(animation, 0) < 0.98:
            report.error(f"`{state}` changes the opacity at its start or end: only `clear` may fade")
        if loop:
            if m["seam"] > 0.05:
                report.error(f"`{state}` does not loop: last frame is {m['seam']:.2f} % away from the first")
            if m["seam_speed"] > 0.08:
                report.error(f"`{state}` changes speed at the loop point ({m['seam_speed']:.2f} %/frame): visible hitch every loop")
        elif state != "clear" and m["end"] > 0.05:
            report.error(f"`{state}` does not end on the rest pose ({m['end']:.2f} %): it will snap back")
        if state == "idle":
            if m["range"] < 3:
                report.error(f"idle moves only {m['range']:.1f} % of the symbol: it reads as a still image (aim for 5-12 %)")
            elif m["range"] > 16:
                report.error(f"idle moves {m['range']:.1f} %: a board of these is restless (aim for 5-12 %)")
            if m["peak"] > 0.5:
                report.error(f"idle has a jerk of {m['peak']:.2f} %/frame (max 0.5): continuous motion only, no accent gesture in the loop")
            root_scale = animation.get("bones", {}).get("symbol", {}).get("scale", [])
            pulse = max([abs(k.get("x", 1) - 1) for k in root_scale] + [abs(k.get("y", 1) - 1) for k in root_scale] + [0])
            if pulse > 0.03:
                report.warn(f"idle scales the WHOLE symbol by {pulse:.0%}: breathing on every cell looks cheap; rotate or move parts instead")
        if state == "win":
            if m["range"] < 6:
                report.error(f"win moves only {m['range']:.1f} %: the player must see it at 96 px (aim for 10-25 %)")
            if m["peak"] > 9:
                report.warn(f"win has a frame jump of {m['peak']:.1f} %: add in-between keys or soften")
        if state == "land" and m["range"] < 2:
            report.error(f"land moves only {m['range']:.1f} %: no impact is felt")
        if state == "anticipation" and m["range"] < 5:
            report.error("anticipation is too discreet to build tension")
        expected = EVENTS.get(state)
        events = [e["name"] for e in animation.get("events", [])]
        if expected and expected not in events:
            report.error(f"`{state}` has no `{expected}` event: the game syncs sound and effects on it")
        moved = [b for b in animation.get("bones", {}) if b != "symbol"]
        if state in ("idle", "win") and not moved:
            report.error(f"`{state}` only moves the whole symbol: animate the PARTS of the drawing (that is what `symbols are static` means)")


def silhouette(image):
    alpha = np.asarray(image.getchannel("A").resize((64, 64), Image.BILINEAR)) > 100
    return alpha


def validate_pack(folder):
    name = os.path.basename(os.path.normpath(folder))
    report = Report(name)
    manifest_path = os.path.join(folder, "manifest.json")
    if not os.path.exists(manifest_path):
        report.error("manifest.json is missing: build the pack with `slotsym.py build`")
        return report, None
    manifest = json.load(open(manifest_path, encoding="utf-8"))
    role = manifest.get("role")
    if not (name[:1].islower() and name.isalnum() and name.isascii()):
        report.error(f"`{name}`: file names are camelCase ASCII, no space, dash or underscore")
    if any(word in name.lower() for word in ("final", "new", "test", "copy")) or name[-2:].lower() in ("v2", "v3", "v4"):
        report.error(f"`{name}` carries production history in its name")
    for key, relative in manifest.get("files", {}).items():
        if not os.path.exists(os.path.join(folder, relative)):
            report.error(f"missing file {relative}")
    if report.errors:
        return report, None
    image = check_image(report, os.path.join(folder, "static", f"{name}.png"))
    page = load_rgba(os.path.join(folder, "spine", f"{name}.png"))
    data = json.load(open(os.path.join(folder, "spine", f"{name}.json"), encoding="utf-8"))
    check_json(report, data, name)
    regions = check_atlas(report, os.path.join(folder, "spine", f"{name}.atlas"), data, os.path.join(folder, "spine"))
    if not report.errors and image is not None:
        rig = Rig(data, regions)
        if manifest.get("layers"):
            # Layered rig: at rest it must show the delivered still.
            rest = np.asarray(render(rig, page.convert("RGBa"), None, 0, size=CANVAS, zoom=1.0).convert("RGBa"), dtype=np.float32)
            still = np.asarray(image.convert("RGBa"), dtype=np.float32)
            gap = float(np.abs(rest - still).mean())
            report.note(f"{len(rig.meshes)} layers ({', '.join(manifest['layers'])}); rest pose vs the still: {gap:.2f}/255")
            if gap > 2.5:
                report.error(f"the layers at rest do not rebuild the still ({gap:.1f}/255): the rest pose must be the delivered image")
        elif (np.asarray(page) != np.asarray(image)).any():
            report.error("the Spine page differs from the static pose: the rest pose must be the delivered still")
        x0, y0, x1, y1 = bbox_of(alpha_of(image))
        check_animations(report, rig, role, max(x1 - x0, y1 - y0))
    match = manifest.get("paletteMatch")
    if match is not None:
        report.note(f"palette match with the references: {match:.0%} (rough indicator, the sheet is the judge)")
        if match < 0.55:
            report.warn(f"only {match:.0%} of the symbol's colours are close to the reference palette: check the sheet against the art direction")
    for anim in manifest.get("animations", {}):
        if not os.path.exists(os.path.join(folder, "preview", f"{name}_{anim}.gif")):
            report.warn(f"no preview for `{anim}`")
    return report, image


def cmd_validate(args):
    failed = False
    images = {}
    for folder in args.packs:
        report, image = validate_pack(folder)
        if image is not None:
            images[report.name] = image
        report.show()
        failed = failed or bool(report.errors)
    names = list(images)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            sa, sb = silhouette(images[a]), silhouette(images[b])
            iou = (sa & sb).sum() / max(1, (sa | sb).sum())
            if iou > 0.88:
                print(f"\n  WARN   `{a}` and `{b}` share {iou:.0%} of their silhouette: symbols must differ by SHAPE, not only colour")
    print("\nRESULT: " + ("FAILED - fix every ERROR and rebuild; do not deliver." if failed else "PASSED"))
    sys.exit(1 if failed else 0)


def main():
    parser = argparse.ArgumentParser(description="Slot symbol pack builder")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("normalize", help="clean, fit and centre a painted symbol on the 1024 canvas")
    p.add_argument("image")
    p.add_argument("--out", required=True)
    p.set_defaults(run=cmd_normalize)
    p = sub.add_parser("guide", help="draw a coordinate grid over a normalized symbol")
    p.add_argument("image")
    p.add_argument("--out")
    p.set_defaults(run=cmd_guide)
    p = sub.add_parser("build", help="build the pack described by a spec")
    p.add_argument("spec")
    p.add_argument("--out", default="packs")
    p.set_defaults(run=cmd_build)
    p = sub.add_parser("validate", help="check one or several packs; exit 1 on any error")
    p.add_argument("packs", nargs="+")
    p.set_defaults(run=cmd_validate)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
