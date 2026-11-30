"""layers — cut a slot symbol into animation layers and paint what they hide.

    python layers.py guide   <symbol.png>
    python layers.py cut     <symbol.png> --out layers/<name> --name lid --pivot 880,500 \
                             --polygon "120,470 300,520 ... " [--over body | --behind body]
    python layers.py request <symbol.png> --out layers/<name> --target body
    python layers.py merge   <symbol.png> --out layers/<name> --target body --generated <gen.png>
    python layers.py check   <symbol.png> --out layers/<name>

Needs Pillow and numpy only. Coordinates are PIXELS of the symbol image, origin
top-left, Y down — read them on the image written by `guide`.

The rule the whole tool enforces: a pixel the player could already see is never
replaced by a generated one. Generated paint is only kept where the original
shows nothing of that layer.
"""

import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

BASE = "body"


def fail(message):
    print("ERROR: " + message)
    sys.exit(1)


# ── Small image toolbox (everything composited in premultiplied alpha) ───────
def load(path, size=None):
    image = Image.open(path).convert("RGBA")
    if size and image.size != size:
        image = image.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
    return image


def premult(image):
    data = np.asarray(image, dtype=np.float32) / 255
    data[..., :3] *= data[..., 3:4]
    return data


def unpremult(data):
    out = data.copy()
    alpha = np.clip(out[..., 3:4], 1e-6, 1)
    out[..., :3] = np.where(out[..., 3:4] > 1e-4, out[..., :3] / alpha, 0)
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")


def to_l(mask):
    return Image.fromarray((np.clip(mask, 0, 1) * 255 + 0.5).astype(np.uint8), "L")


def from_l(image):
    return np.asarray(image, dtype=np.float32) / 255


def odd(value):
    value = max(1, int(round(value)))
    return value if value % 2 else value + 1


def _rank(mask, radius, kind):
    if radius < 1:
        return mask
    image = to_l(mask)
    factor = max(1, math.ceil(radius / 6))  # large radii on a reduced copy: same shape, far faster
    if factor > 1:
        small = image.resize((image.width // factor, image.height // factor), Image.BILINEAR)
        small = small.filter(kind(odd(2 * radius / factor + 1)))
        return from_l(small.resize(image.size, Image.BILINEAR))
    return from_l(image.filter(kind(odd(2 * radius + 1))))


def dilate(mask, radius):
    return _rank(mask, radius, ImageFilter.MaxFilter)


def erode(mask, radius):
    return _rank(mask, radius, ImageFilter.MinFilter)


def blur(mask, radius):
    return from_l(to_l(mask).filter(ImageFilter.GaussianBlur(radius))) if radius > 0 else mask


def over(bottom, top):
    """Premultiplied `top` over `bottom`."""
    return top + bottom * (1 - top[..., 3:4])


def checker(size, cell=32):
    image = Image.new("RGB", (size, size), (74, 68, 92))
    draw = ImageDraw.Draw(image)
    for y in range(0, size, cell):
        for x in range(0, size, cell):
            if (x // cell + y // cell) % 2:
                draw.rectangle([x, y, x + cell - 1, y + cell - 1], fill=(88, 82, 108))
    return image


def on_checker(data, cell=32):
    size = data.shape[0]
    base = checker(size, cell).convert("RGBA")
    base.alpha_composite(unpremult(data))
    return base.convert("RGB")


# ── Project state ────────────────────────────────────────────────────────────
class Project:
    def __init__(self, symbol_path, folder):
        self.folder = folder
        self.symbol = load(symbol_path)
        if self.symbol.width != self.symbol.height:
            fail("the symbol must be square (use the normalized 1024 still).")
        self.size = self.symbol.width
        self.unit = self.size / 1024
        self.orig = premult(self.symbol)
        self.alpha = self.orig[..., 3]
        self.path = os.path.join(folder, "layers.json")
        self.state = json.load(open(self.path, encoding="utf-8")) if os.path.exists(self.path) else {"canvas": self.size, "parts": [], "fills": {}}
        for sub in ("masks", "requests", "fills", "preview"):
            os.makedirs(os.path.join(folder, sub), exist_ok=True)

    def save(self):
        json.dump(self.state, open(self.path, "w", encoding="utf-8"), indent=2)

    def part(self, name):
        for part in self.state["parts"]:
            if part["name"] == name:
                return part
        return None

    def raw_mask(self, name):
        return from_l(Image.open(os.path.join(self.folder, "masks", name + ".png")).convert("L"))

    def children(self, name):
        return [p["name"] for p in self.state["parts"] if p["mode"] == "over" and p["anchor"] == name]

    def subtree(self, name):
        out = [name]
        for child in self.children(name):
            out += self.subtree(child)
        return out

    def owners(self):
        """Exclusive ownership of every original pixel: {layer: mask 0..1}."""
        taken = np.zeros((self.size, self.size), dtype=np.float32)
        out = {}
        # Deepest parts first: a jaw takes its pixels before the head it sits on.
        depth = lambda n: 0 if n == BASE or self.part(n)["mode"] == "behind" else 1 + depth(self.part(n)["anchor"])
        for part in sorted(self.state["parts"], key=lambda p: -depth(p["name"])):
            raw = self.raw_mask(part["name"])
            if part["mode"] == "behind":
                # A part behind keeps the whole pixel along the cut, and what is in
                # front keeps its own edge: together they rebuild the still exactly,
                # and the front layer shows a clean edge when the part swings away.
                t = np.clip((raw - 0.5) / 0.48, 0, 1)
                out[part["name"]] = (raw > 0.02).astype(np.float32)
                taken = np.clip(taken + (t * t * (3 - 2 * t)) * (1 - taken), 0, 1)
                continue
            mask = raw * (1 - taken)
            out[part["name"]] = mask
            taken = np.clip(taken + mask, 0, 1)
        out[BASE] = 1 - taken
        return out

    def order(self):
        """Draw order, back to front."""
        names = [p["name"] for p in self.state["parts"] if p["mode"] == "behind"] + [BASE]

        def walk(name):
            for child in self.children(name):
                names.append(child)
                walk(child)

        walk(BASE)
        for behind in [p["name"] for p in self.state["parts"] if p["mode"] == "behind"]:
            walk(behind)
        return names

    def hidden_region(self, target):
        """Where `target` must be painted although the original shows another layer."""
        owners = self.owners()
        part = self.part(target)
        if part and part["mode"] == "behind":
            # A part behind: its root continues under whatever sits in front of it.
            raw = self.raw_mask(target)
            front = self.alpha * (1 - raw)
            reach = dilate((raw > 0.5).astype(np.float32), 90 * self.unit)
            region = reach * (front > 0.8) * (raw < 0.02)
            return region, "extend"
        cover = self.cover(target, owners)
        if cover.max() < 0.5:
            return None, None
        # Weight of the generated paint: 0 where the cover starts, 1 once the
        # cover owns most of the pixel. Outside the cover the layer keeps its
        # true paint untouched, so the still is rebuilt exactly.
        t = np.clip((cover - 0.02) / 0.58, 0, 1)
        return t * t * (3 - 2 * t), "under"

    def cover(self, target, owners=None):
        """Share of each pixel owned by what sits in front of `target`."""
        owners = owners or self.owners()
        cover = np.zeros_like(self.alpha)
        for child in self.children(target):
            for name in self.subtree(child):
                cover = cover + owners[name]
        return np.clip(cover, 0, 1)

    def targets(self):
        out = []
        for name in [BASE] + [p["name"] for p in self.state["parts"]]:
            region, mode = self.hidden_region(name)
            if region is not None and region.max() > 0.5:
                out.append(name)
        return out


# ── guide ────────────────────────────────────────────────────────────────────
def cmd_guide(args):
    image = load(args.symbol)
    size = image.width
    base = checker(size).convert("RGBA")
    base.alpha_composite(image)
    draw = ImageDraw.Draw(base)
    step = size // 16
    for i in range(17):
        v = i * step
        major = i % 2 == 0
        color = (255, 255, 255, 150) if major else (255, 255, 255, 60)
        draw.line([(v, 0), (v, size)], fill=color)
        draw.line([(0, v), (size, v)], fill=color)
        if major:
            draw.text((v + 3, 3), str(v), fill=(255, 240, 120, 255))
            draw.text((3, v + 3), str(v), fill=(255, 240, 120, 255))
    out = os.path.splitext(args.symbol)[0] + "_guide.png"
    base.convert("RGB").save(out)
    print(f"{out}: read polygon points and pivots on this grid (x right, y down)")


# ── cut ──────────────────────────────────────────────────────────────────────
def snap_mask(project, hard, radius):
    """Pull the cut line onto the painted edge: band pixels go to the side they look like."""
    rgb = np.asarray(project.symbol.convert("RGB"), dtype=np.float32)
    opaque = project.alpha > 0.5
    inner = erode(hard, radius) * opaque
    outer = (1 - dilate(hard, radius)) * opaque
    band = (dilate(hard, radius) - erode(hard, radius)) > 0.5

    def local_mean(region):
        weight = blur(region, radius * 2)
        channels = []
        for c in range(3):
            channels.append(blur(rgb[..., c] / 255 * region, radius * 2) / np.maximum(weight, 1e-4))
        return np.stack(channels, axis=-1) * 255, weight

    mean_in, w_in = local_mean(inner)
    mean_out, w_out = local_mean(outer)
    d_in = np.sqrt(((rgb - mean_in) ** 2).sum(axis=-1))
    d_out = np.sqrt(((rgb - mean_out) ** 2).sum(axis=-1))
    ratio = d_out / np.maximum(d_in + d_out, 1e-3)
    decided = np.clip((ratio - 0.35) / 0.3, 0, 1)
    # No reliable neighbour on one side, or both sides alike: keep the drawn polygon.
    reliable = (w_in > 0.05) & (w_out > 0.05) & (np.sqrt(((mean_in - mean_out) ** 2).sum(axis=-1)) > 24)
    out = hard.copy()
    use = band & reliable
    out[use] = decided[use]
    return out


def cmd_cut(args):
    project = Project(args.symbol, args.out)
    if args.name == BASE or not args.name.isalnum():
        fail("part names are camelCase words; `body` is reserved for the base layer.")
    points = [tuple(float(v) for v in pair.split(",")) for pair in args.polygon.split()]
    if len(points) < 3:
        fail("a polygon needs at least 3 points: \"x,y x,y x,y ...\"")
    mode, anchor = ("behind", args.behind) if args.behind else ("over", args.over or BASE)
    if anchor != BASE and not project.part(anchor):
        fail(f"`{anchor}` is not a part yet: cut the part it sits on first.")
    scale = 4
    big = Image.new("L", (project.size * scale // 2, project.size * scale // 2), 0)
    ImageDraw.Draw(big).polygon([(x * scale / 2, y * scale / 2) for x, y in points], fill=255)
    hard = from_l(big.resize((project.size, project.size), Image.LANCZOS))
    mask = snap_mask(project, hard, max(2, args.snap * project.unit)) if args.snap > 0 else hard
    mask = blur(mask, args.feather * project.unit)
    mask = mask * (project.alpha > 0.004)
    area = float((mask * project.alpha).sum() / max(1.0, project.alpha.sum()))
    if area < 0.004:
        fail("the polygon covers almost nothing of the drawing: check the coordinates on the guide.")
    to_l(mask).save(os.path.join(args.out, "masks", args.name + ".png"))
    pivot = [float(v) for v in args.pivot.split(",")]
    project.state["parts"] = [p for p in project.state["parts"] if p["name"] != args.name]
    project.state["parts"].append({"name": args.name, "mode": mode, "anchor": anchor, "pivot": pivot, "polygon": points})
    project.state["fills"] = {k: v for k, v in project.state["fills"].items() if k in project.targets()}
    project.save()
    write_cut_preview(project)
    print(f"{args.name}: {area:.1%} of the drawing, {mode} `{anchor}`, pivot {pivot}")
    print(f"LOOK at {os.path.join(args.out, 'preview', 'cut.png')}: the tint must stop exactly on the painted edge of the part.")
    print("Paint needed for: " + ", ".join(project.targets()))


def write_cut_preview(project):
    colors = [(255, 80, 80), (80, 200, 255), (255, 210, 60), (120, 255, 140), (220, 120, 255), (255, 150, 60)]
    base = on_checker(project.orig).convert("RGBA")
    owners = project.owners()
    tint = np.zeros((project.size, project.size, 4), dtype=np.float32)
    for i, part in enumerate(project.state["parts"]):
        mask = owners[part["name"]] * project.alpha
        color = np.array(colors[i % len(colors)], dtype=np.float32)
        tint[..., :3] += color * mask[..., None]
        tint[..., 3] += mask * 140
    tint[..., :3] /= np.maximum(tint[..., 3:4] / 140, 1e-6)
    base.alpha_composite(Image.fromarray(np.clip(tint, 0, 255).astype(np.uint8), "RGBA"))
    draw = ImageDraw.Draw(base)
    for i, part in enumerate(project.state["parts"]):
        x, y = part["pivot"]
        color = colors[i % len(colors)]
        r = 12 * project.unit
        draw.line([(x - r, y), (x + r, y)], fill=(0, 0, 0), width=7)
        draw.line([(x, y - r), (x, y + r)], fill=(0, 0, 0), width=7)
        draw.line([(x - r, y), (x + r, y)], fill=color, width=3)
        draw.line([(x, y - r), (x, y + r)], fill=color, width=3)
        draw.text((8, 8 + 16 * i), f"{part['name']} ({part['mode']} {part['anchor']})", fill=color)
    base.convert("RGB").save(os.path.join(project.folder, "preview", "cut.png"))


# ── request ──────────────────────────────────────────────────────────────────
def cmd_request(args):
    project = Project(args.symbol, args.out)
    region, mode = project.hidden_region(args.target)
    if region is None or region.max() < 0.5:
        fail(f"`{args.target}` hides nothing and is hidden by nothing: no paint needed. Targets: " + ", ".join(project.targets()))
    owners = project.owners()
    if mode == "under":
        # Erase what the cover owns. Its soft rim stays as context: the generated
        # image is aligned and checked against every pixel that was not erased.
        keep = 1 - (region > 0.35)
        request = project.orig * keep[..., None]
        covering = ", ".join(n for c in project.children(args.target) for n in project.subtree(c))
        prompt = (
            f"This is a slot-game symbol with one area erased (transparent): the place where `{covering}` was. "
            f"Paint what is BEHIND it - the part of the {args.target} that was hidden - so that it looks right when "
            f"`{covering}` moves away. Continue the existing materials, shading, outline weight and light direction "
            f"from the edges of the erased area inward. Keep every other pixel of the image exactly as it is: same "
            f"position, same size, same colours. Do not redraw `{covering}`. Where nothing would be behind it (open "
            f"air outside the body), leave it transparent. Transparent background, no shadow, no glow, no text."
        )
    else:
        request = project.orig * project.raw_mask(args.target)[..., None]
        prompt = (
            f"This is one part (`{args.target}`) cut out of a slot-game symbol; the second image is the whole symbol "
            f"for context. The part is cut off where it went behind the rest of the symbol. Complete it: extend its "
            f"missing end (where it attaches) by a short, plausible length in exactly the same paint, shading and "
            f"outline. Keep the existing pixels of the part exactly as they are: same position, same size, same "
            f"colours. Show the part alone. Transparent background, no shadow, no glow, no text."
        )
    stem = os.path.join(args.out, "requests", args.target)
    unpremult(request).save(stem + "_request.png")
    to_l(region).save(stem + "_area.png")
    marked = on_checker(request).convert("RGBA")
    edge = dilate((region > 0.5).astype(np.float32), 2) - erode((region > 0.5).astype(np.float32), 1)
    overlay = np.zeros((project.size, project.size, 4), dtype=np.uint8)
    overlay[edge > 0.5] = (255, 240, 120, 255)
    marked.alpha_composite(Image.fromarray(overlay, "RGBA"))
    marked.convert("RGB").save(stem + "_marked.png")
    open(stem + "_prompt.txt", "w", encoding="utf-8").write(prompt + "\n")
    print(f"Image to edit : {stem}_request.png" + (f"  (+ the whole symbol as context)" if mode == "extend" else ""))
    print(f"Area to paint : {stem}_marked.png (yellow outline) - for you to look at, do not send it")
    print("Prompt        : " + prompt)
    print(f"Then: python layers.py merge {args.symbol} --out {args.out} --target {args.target} --generated <result.png>")


# ── merge ────────────────────────────────────────────────────────────────────
def luminance(data):
    return data[..., 0] * 0.299 + data[..., 1] * 0.587 + data[..., 2] * 0.114


def transform(image, scale, dx, dy):
    """Scale about the centre, then shift by (dx, dy) pixels."""
    size = image.width
    c = size / 2
    inv = 1 / scale
    return image.transform((size, size), Image.AFFINE, (inv, 0, c - inv * (c + dx), 0, inv, c - inv * (c + dy)), Image.BICUBIC)


def align(project, generated, known):
    """Find the scale and shift that put the generated image back on the original."""
    small = 256
    k = small / project.size
    ref = luminance(premult(project.symbol.convert("RGBa").resize((small, small), Image.LANCZOS).convert("RGBA")))
    known_s = from_l(to_l(known).resize((small, small), Image.BILINEAR)) > 0.9
    if known_s.sum() < 200:
        fail("almost nothing of the original is left to align on.")
    gen_small = generated.convert("RGBa").resize((small, small), Image.LANCZOS)
    best = None
    ref_masked = (ref - ref[known_s].mean()) * known_s
    f_ref = np.fft.rfft2(ref_masked)
    for scale in np.linspace(0.94, 1.06, 25):
        candidate = luminance(premult(transform(gen_small, scale, 0, 0).convert("RGBA")))
        cand_masked = (candidate - candidate[known_s].mean()) * known_s
        corr = np.fft.irfft2(f_ref * np.conj(np.fft.rfft2(cand_masked)), s=ref.shape)
        limit = 20
        corr[limit + 1:-limit, :] = -np.inf
        corr[:, limit + 1:-limit] = -np.inf
        iy, ix = np.unravel_index(np.argmax(corr), corr.shape)
        dy = iy if iy <= limit else iy - small
        dx = ix if ix <= limit else ix - small
        for ddx in (-1, 0, 1):
            for ddy in (-1, 0, 1):
                moved = luminance(premult(transform(gen_small, scale, dx + ddx, dy + ddy).convert("RGBA")))
                score = float(np.abs(moved - ref)[known_s].mean())
                if best is None or score < best[0]:
                    best = (score, scale, (dx + ddx) / k, (dy + ddy) / k)
    _, scale, dx, dy = best
    # Refine scale and shift at 512 px, then the shift alone at full size (half pixels).
    def refine(size, scales, shifts, scale, dx, dy):
        k2 = size / project.size
        ref2 = luminance(premult(project.symbol.convert("RGBa").resize((size, size), Image.LANCZOS).convert("RGBA")))
        known2 = from_l(to_l(known).resize((size, size), Image.BILINEAR)) > 0.9
        gen2 = generated.convert("RGBa").resize((size, size), Image.LANCZOS)
        found = None
        for s2 in scales:
            for ox in shifts:
                for oy in shifts:
                    moved = luminance(premult(transform(gen2, scale + s2, (dx + ox) * k2, (dy + oy) * k2).convert("RGBA")))
                    value = float(np.abs(moved - ref2)[known2].mean())
                    if found is None or value < found[0]:
                        found = (value, scale + s2, dx + ox, dy + oy)
        return found

    _, scale, dx, dy = refine(512, np.arange(-0.004, 0.0041, 0.001), np.arange(-4, 4.1, 2) * project.unit, scale, dx, dy)
    score, scale, dx, dy = refine(project.size, [0.0], np.arange(-2, 2.1, 0.5) * project.unit, scale, dx, dy)
    gen_p = generated.convert("RGBa")
    return transform(gen_p, scale, dx, dy).convert("RGBA"), scale, dx, dy, score * 255


def colour_match(gen, orig, ring):
    """Per-channel gain and offset so the generated paint meets the original around the area."""
    sel = ring & (gen[..., 3] > 0.98) & (orig[..., 3] > 0.98)
    if sel.sum() < 300:
        return gen, None
    out = gen.copy()
    gains = []
    for c in range(3):
        x, y = gen[..., c][sel], orig[..., c][sel]
        var = x.var()
        gain = float(np.clip(((x - x.mean()) * (y - y.mean())).mean() / var, 0.75, 1.3)) if var > 1e-5 else 1.0
        offset = float(y.mean() - gain * x.mean())
        out[..., c] = np.clip(gen[..., c] * gain + offset * gen[..., 3], 0, 1)
        gains.append((round(gain, 3), round(offset * 255, 1)))
    out[..., :3] = np.minimum(out[..., :3], out[..., 3:4])
    return out, gains


def cmd_merge(args):
    project = Project(args.symbol, args.out)
    region, mode = project.hidden_region(args.target)
    if region is None:
        fail(f"`{args.target}` needs no paint. Targets: " + ", ".join(project.targets()))
    owners = project.owners()
    generated = load(args.generated, (project.size, project.size))
    if np.asarray(generated.getchannel("A")).min() == 255:
        fail("the generated image has an opaque background. Regenerate with a transparent background: the tool will not key it out.")
    if mode == "under":
        known = (project.alpha > 0.9) & (region < 0.01)
    else:
        known = (project.raw_mask(args.target) * project.alpha) > 0.9
    aligned, scale, dx, dy, residual = align(project, generated, known.astype(np.float32))
    if residual > 40:
        fail(f"the generated image does not match the original where it should be identical (difference {residual:.0f}/255 after alignment). "
             "It was redrawn. Regenerate, insisting that everything outside the erased area stays exactly as it is.")
    gen = premult(aligned)
    ring = known & (dilate((region > 0.5).astype(np.float32), 28 * project.unit) > 0.5)
    gen, gains = colour_match(gen, project.orig, ring if mode == "under" else known)
    matched = known & (gen[..., 3] > 0.98)
    if matched.any():
        residual = float(np.abs(gen[..., :3] - project.orig[..., :3]).mean(axis=-1)[matched].mean() * 255)
    if residual > 26:
        fail(f"after alignment and colour matching the generated image still differs from the original by {residual:.0f}/255 where it should be identical: "
             "it was repainted. Regenerate, insisting that everything outside the erased area stays exactly as it is.")
    inside = region > 0.5
    painted = float((gen[..., 3][inside] > 0.9).mean()) if inside.any() else 0.0
    if painted < 0.12:
        fail(f"only {painted:.0%} of the area was painted: the generation left it empty. Regenerate.")
    unpremult(gen).save(os.path.join(args.out, "fills", args.target + ".png"))
    project.state["fills"][args.target] = {"mode": mode, "scale": round(float(scale), 4), "shift": [round(float(dx), 1), round(float(dy), 1)],
                                            "residual": round(residual, 1), "painted": round(painted, 3), "colour": gains}
    project.save()
    print(f"{args.target}: aligned (scale x{scale:.3f}, shift {dx:+.0f},{dy:+.0f} px), difference on untouched paint {residual:.1f}/255, area painted {painted:.0%}")
    if residual > 14:
        print("WARN: the generation drifted from the original; the join may show. Look closely at the stress sheets, or regenerate.")
    print("Next: `request` the remaining targets, then `check`.")


# ── assemble + check ─────────────────────────────────────────────────────────
def assemble(project):
    owners = project.owners()
    layers = {}
    bands = np.zeros_like(project.alpha)
    for name in project.order():
        layer = project.orig * owners[name][..., None]
        fill = project.state["fills"].get(name)
        region, mode = project.hidden_region(name)
        if fill and region is not None:
            gen = premult(load(os.path.join(project.folder, "fills", name + ".png")))
            if mode == "under":
                # Under the soft rim of the cover the layer takes back its full
                # share of the original, then gives way to the generated paint
                # as the cover takes over. Where nothing was generated (open air
                # behind the cover) the layer simply ends.
                w = region[..., None]
                cover = project.cover(name, owners)[..., None]
                own = project.orig * np.clip(owners[name][..., None] + cover * (1 - w), 0, 1)
                layer = own * (1 - w * gen[..., 3:4]) + gen * w
                bands = np.maximum(bands, ((cover[..., 0] > 0.02) & (cover[..., 0] < 0.98)).astype(np.float32))
            else:
                w = blur(region, 2 * project.unit)[..., None]
                layer = layer + gen * w * (1 - layer[..., 3:4])
        layers[name] = layer
    return layers, bands


def composite(project, layers, moves=None):
    out = np.zeros_like(project.orig)
    for name in project.order():
        layer = layers[name]
        move = (moves or {}).get(name)
        if move:
            angle, dx, dy, pivot = move
            image = unpremult(layer).convert("RGBa").rotate(angle, resample=Image.BICUBIC, center=tuple(pivot), translate=(dx, dy))
            layer = premult(image.convert("RGBA"))
        out = over(out, layer)
    return out


def interior_holes(alpha):
    """Transparent pixels enclosed by paint (not connected to the outside)."""
    size = 256  # reduced: the flood fill is slow and holes that matter are not one pixel wide
    small = to_l((alpha > 0.5).astype(np.float32)).resize((size, size), Image.BILINEAR).point(lambda v: 255 if v > 127 else 0)
    canvas = Image.new("L", (size + 2, size + 2), 0)
    canvas.paste(small, (1, 1))
    ImageDraw.floodfill(canvas, (0, 0), 128)
    return np.asarray(canvas)[1:-1, 1:-1] == 0


def pieces(alpha):
    """Sizes (in pixels of a 256 copy) of the separate opaque pieces of a layer, largest first."""
    size = 256
    small = to_l((alpha > 0.5).astype(np.float32)).resize((size, size), Image.BILINEAR).point(lambda v: 255 if v > 127 else 0)
    sizes = []
    for _ in range(40):
        data = np.asarray(small)
        left = np.argwhere(data == 255)
        if len(left) == 0:
            break
        y, x = left[0]
        ImageDraw.floodfill(small, (int(x), int(y)), 100)
        after = np.asarray(small)
        sizes.append(int((after == 100).sum()))
        small = small.point(lambda v: 0 if v == 100 else v)
    return sorted(sizes, reverse=True)


def cmd_check(args):
    project = Project(args.symbol, args.out)
    errors, warnings, info = [], [], []
    if not project.state["parts"]:
        fail("no part was cut.")
    for target in project.targets():
        if target not in project.state["fills"]:
            errors.append(f"no paint merged for `{target}`: moving what covers it will open a hole. Run `request --target {target}`.")
    layers, bands = assemble(project)
    owners = project.owners()
    silhouette = float((project.alpha > 0.5).sum())

    for part in project.state["parts"]:
        share = float((owners[part["name"]] * project.alpha).sum()) / max(1.0, project.alpha.sum())
        if share < 0.015:
            warnings.append(f"`{part['name']}` is {share:.1%} of the drawing: too small to read when it moves at 96 px.")
        if share > 0.7:
            warnings.append(f"`{part['name']}` is {share:.0%} of the drawing: that is the body, not a part.")
        px, py = part["pivot"]
        if not (0 <= px < project.size and 0 <= py < project.size) or dilate((owners[part["name"]] > 0.3).astype(np.float32), 40 * project.unit)[int(py), int(px)] < 0.5:
            errors.append(f"the pivot of `{part['name']}` is not on or next to the part: it must sit on the drawn joint.")

    for name, layer in layers.items():
        sizes = pieces(layer[..., 3])
        stray = [v for v in sizes[1:] if v > 12]
        if stray:
            errors.append(f"layer `{name}` is in {len(stray) + 1} separate pieces ({sum(stray) * (project.size // 256) ** 2} px of fragments): a polygon cuts through a part or misses a bit of it. Look at preview/exploded.png and redo the cut.")

    # 1. At rest the layers must rebuild the still.
    rest = composite(project, layers)
    diff = np.abs(rest - project.orig).max(axis=-1) * 255
    outside = bands < 0.5
    join = bands > 0.5
    out_mean, out_peak = float(diff[outside].mean()), float(np.percentile(diff[outside], 99.9))
    band_mean = float(diff[join].mean()) if join.any() else 0.0
    info.append(f"rest pose vs the still: {out_mean:.2f}/255 outside the joins (peak {out_peak:.0f}), {band_mean:.1f}/255 on the joins")
    if out_mean > 0.6 or out_peak > 12:
        errors.append("the layers at rest do not rebuild the original still: original pixels were altered.")
    if band_mean > 24:
        warnings.append(f"along the cut lines the layers blend into a visible line at rest ({band_mean:.0f}/255): open preview/rest_difference_x8.png; if the line is wider than a hair, lower --feather or regenerate the paint in closer colours.")
    Image.fromarray(np.clip(diff * 8, 0, 255).astype(np.uint8), "L").save(os.path.join(project.folder, "preview", "rest_difference_x8.png"))

    # 2. Quality of each fill.
    lum = luminance(project.orig) * 255
    for name, fill in project.state["fills"].items():
        region, mode = project.hidden_region(name)
        if region is None:
            continue
        inside = (region > 0.9) & (layers[name][..., 3] > 0.9)
        ring = (dilate((region > 0.5).astype(np.float32), 22 * project.unit) > 0.5) & (region < 0.001) & (project.alpha > 0.9)
        if mode == "under":
            ring &= owners[name] > 0.9
        if inside.sum() > 200 and ring.sum() > 200:
            fill_lum = luminance(layers[name])[inside] * 255
            detail_in = float(np.abs(np.diff(luminance(layers[name]) * 255, axis=1))[inside[:, 1:]].mean())
            detail_out = float(np.abs(np.diff(lum, axis=1))[ring[:, 1:]].mean())
            info.append(f"`{name}` fill: {fill['painted']:.0%} painted, detail {detail_in:.1f} vs {detail_out:.1f} around it, alignment difference {fill['residual']}/255")
            if detail_out > 1.0 and detail_in < 0.3 * detail_out:
                warnings.append(f"the paint behind `{name}`'s cover is much flatter than its surroundings: it will read as a patch. Ask for the material (grain, fur, shading) to continue.")
            if abs(float(fill_lum.mean()) - float(lum[ring].mean())) > 70:
                warnings.append(f"the paint added to `{name}` is far lighter or darker than the paint around it: intended (a dark interior) or a mismatch?")
        if fill["residual"] > 14:
            warnings.append(f"`{name}`: the generation drifted from the original ({fill['residual']}/255).")

    # 3. Stress: move every part the way an animation will and look for holes.
    baseline = interior_holes(rest[..., 3])
    reach = 0.05 * project.size
    for part in project.state["parts"]:
        names = project.subtree(part["name"]) if part["mode"] == "over" else [part["name"]]
        poses = [("-14", -14, 0, 0), ("+14", 14, 0, 0), ("up", 0, 0, -reach), ("down", 0, 0, reach), ("left", 0, -reach, 0), ("right", 0, reach, 0)]
        sheet = Image.new("RGB", (384 * len(poses), 384), (58, 51, 80))
        worst = 0
        for i, (label, angle, dx, dy) in enumerate(poses):
            moved = composite(project, layers, {n: (angle, dx, dy, part["pivot"]) for n in names})
            holes = interior_holes(moved[..., 3]) & ~dilate(baseline.astype(np.float32), 3).astype(bool)
            worst = max(worst, int(holes.sum()))
            frame = on_checker(moved).resize((384, 384), Image.LANCZOS)
            ImageDraw.Draw(frame).text((6, 6), f"{part['name']} {label}", fill=(255, 240, 120))
            sheet.paste(frame, (384 * i, 0))
        sheet.save(os.path.join(project.folder, "preview", f"stress_{part['name']}.png"))
        worst *= (project.size // 256) ** 2
        if worst > 0.0006 * silhouette and part["name"] not in (args.see_through or []):
            errors.append(f"moving `{part['name']}` opens a see-through gap of {worst} px inside the symbol: the paint behind it is incomplete. "
                          f"If the board SHOULD show through there (a ring, a handle), rerun with --see-through {part['name']}.")

    # 4. Write the layers.
    order = project.order()
    exploded = Image.new("RGB", (384 * len(order), 384), (58, 51, 80))
    for i, name in enumerate(order):
        unpremult(layers[name]).save(os.path.join(project.folder, name + ".png"))
        frame = on_checker(layers[name]).resize((384, 384), Image.LANCZOS)
        ImageDraw.Draw(frame).text((6, 6), f"{i + 1}. {name}", fill=(255, 240, 120))
        exploded.paste(frame, (384 * i, 0))
    exploded.save(os.path.join(project.folder, "preview", "exploded.png"))
    project.state["layers"] = [{"name": name, "file": name + ".png"} for name in order]
    project.state["passed"] = not errors
    project.save()

    print(f"\n== {os.path.basename(os.path.normpath(project.folder))}: {len(order)} layers, back to front: {', '.join(order)} ==")
    for text in info:
        print("  info   " + text)
    for text in warnings:
        print("  WARN   " + text)
    for text in errors:
        print("  ERROR  " + text)
    print("  pivots for the animation spec: " + ", ".join(f"{p['name']} {tuple(p['pivot'])}" for p in project.state["parts"]))
    print("\nRESULT: " + ("FAILED - fix every ERROR; do not deliver." if errors else "PASSED - now LOOK at preview/stress_*.png and preview/exploded.png at full size."))
    sys.exit(1 if errors else 0)


def main():
    parser = argparse.ArgumentParser(description="Cut a slot symbol into layers and paint what they hide")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("guide")
    p.add_argument("symbol")
    p.set_defaults(run=cmd_guide)
    p = sub.add_parser("cut")
    p.add_argument("symbol")
    p.add_argument("--out", required=True)
    p.add_argument("--name", required=True)
    p.add_argument("--polygon", required=True, help='"x,y x,y x,y ..." around the part')
    p.add_argument("--pivot", required=True, help="x,y of the drawn joint")
    p.add_argument("--over", help="the layer this part sits in front of (default: body)")
    p.add_argument("--behind", help="the layer this part goes behind")
    p.add_argument("--snap", type=float, default=5, help="pull the cut onto the painted edge within this many px (0 = off)")
    p.add_argument("--feather", type=float, default=1.2)
    p.set_defaults(run=cmd_cut)
    for name, run in (("request", cmd_request), ("merge", cmd_merge)):
        p = sub.add_parser(name)
        p.add_argument("symbol")
        p.add_argument("--out", required=True)
        p.add_argument("--target", required=True)
        if name == "merge":
            p.add_argument("--generated", required=True)
        p.set_defaults(run=run)
    p = sub.add_parser("check")
    p.add_argument("symbol")
    p.add_argument("--out", required=True)
    p.add_argument("--see-through", nargs="*", help="parts allowed to leave a see-through gap when they move")
    p.set_defaults(run=cmd_check)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
