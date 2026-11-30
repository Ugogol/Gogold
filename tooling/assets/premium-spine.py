"""Prépare un Spine 4.2 de symbole PREMIUM livré seul (une animation `hit`) pour le jeu.

Le pack livre chaque premium comme un squelette à part (`premium-<nom>.json`,
`.atlas`, `.png`, canevas 1254 × 1254) avec UNE animation : `hit`. Le jeu a
besoin, pour tout symbole, d'un repos qui boucle, d'un atterrissage et d'un
effacement qui se TERMINENT (la cascade attend leur `complete`). Ce script :

1. ajoute `idle` — boucle lente dérivée du `hit` lui-même : chaque os animé
   par le `hit` oscille sur une sinusoïde à `IDLE_AMPLITUDE` de son
   amplitude maximale. Les changements d'image (expressions, poses dessinées)
   ne sont PAS repris : au repos, le dessin reste celui de la pose de base ;
2. ajoute `land` (tassement / rebond de tout le symbole, 0,4 s) et `clear`
   (le symbole se resserre et s'efface, 0,36 s), sur l'os racine ;
3. réduit la page de texture (`--scale`, défaut 0,5) et l'écrit en WebP ; les
   tailles d'affichage restent celles du squelette (seuls les UV changent).

    python tooling/assets/premium-spine.py --src <dossier premium-nom> --out <dossier runtime> [--scale 0.5]

Ne crée aucun dessin : il n'utilise que les images et les mouvements livrés.
"""

import argparse
import json
import math
import os
import re
import runpy

from PIL import Image

IDLE_PERIOD = 3.6
# 0,12 → 0,3 : retour d'évaluation Stake (« symbols are static ») — à 12 % du
# `hit`, la respiration ne se voyait pas à la taille d'une case.
# 0,3 → 0,42 : à la taille d'une case, les premiums restaient presque fixes.
IDLE_AMPLITUDE = 0.42
FPS = 30


def bake(duration, fn):
    steps = round(duration * FPS)
    return [(round(duration * i / steps, 4), fn(duration * i / steps)) for i in range(steps + 1)]


def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def keys(t, points):
    if t <= points[0][0]:
        return points[0][1]
    for (t0, v0), (t1, v1) in zip(points, points[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0))
    return points[-1][1]


def idle_animation(hit):
    """Respiration : chaque canal os du `hit` oscille à faible amplitude, phases décalées."""
    bones = {}
    for i, (bone, channels) in enumerate(hit.get("bones", {}).items()):
        phase = i * 0.37
        out = {}
        for kind, frames in channels.items():
            if kind == "rotate":
                amp = max(abs(f.get("value", 0)) for f in frames) * IDLE_AMPLITUDE
                if amp < 0.05:
                    continue
                out["rotate"] = [
                    {"time": t, "value": round(v, 3)}
                    for t, v in bake(IDLE_PERIOD, lambda t: amp * math.sin(2 * math.pi * (t / IDLE_PERIOD + phase)))
                ]
            elif kind == "translate":
                ax = max(abs(f.get("x", 0)) for f in frames) * IDLE_AMPLITUDE
                ay = max(abs(f.get("y", 0)) for f in frames) * IDLE_AMPLITUDE
                if ax < 0.1 and ay < 0.1:
                    continue
                out["translate"] = [
                    {
                        "time": t,
                        "x": round(ax * math.sin(2 * math.pi * (t / IDLE_PERIOD + phase)), 3),
                        "y": round(ay * math.sin(2 * math.pi * (t / IDLE_PERIOD + phase + 0.25)), 3),
                    }
                    for t, _ in bake(IDLE_PERIOD, lambda t: 0)
                ]
        if out:
            bones[bone] = out
    return {"bones": bones}


def land_animation():
    def scale(t):
        sx = keys(t, [(0, 1), (0.06, 1.08), (0.16, 0.97), (0.26, 1), (0.4, 1)])
        sy = keys(t, [(0, 1), (0.06, 0.9), (0.16, 1.03), (0.26, 1), (0.4, 1)])
        return sx, sy

    def translate(t):
        return keys(t, [(0, 0), (0.06, -18), (0.16, 12), (0.26, 0), (0.4, 0)])

    return {
        "bones": {
            "root": {
                "scale": [{"time": t, "x": round(v[0], 4), "y": round(v[1], 4)} for t, v in bake(0.4, scale)],
                "translate": [{"time": t, "x": 0, "y": round(v, 3)} for t, v in bake(0.4, translate)],
            }
        }
    }


def clear_animation(slots):
    d = 0.36

    def scale(t):
        k = keys(t, [(0, 1), (0.12, 1.04), (d, 0.08)])
        return k, k

    alpha = lambda t: keys(t, [(0, 1), (0.16, 1), (d, 0)])
    rgba = {}
    for slot in slots:
        base = slot.get("color", "ffffffff")
        rgb, a0 = base[:6], int(base[6:8], 16) / 255
        rgba[slot["name"]] = {
            "rgba": [{"time": t, "color": f"{rgb}{round(a0 * v * 255):02x}"} for t, v in bake(d, alpha)]
        }
    return {
        "bones": {
            "root": {
                "scale": [{"time": t, "x": round(v[0], 4), "y": round(v[1], 4)} for t, v in bake(d, scale)],
                "rotate": [{"time": t, "value": round(v, 3)} for t, v in bake(d, lambda t: keys(t, [(0.12, 0), (d, -14)]))],
            }
        },
        "slots": rgba,
    }


def scale_atlas(text, factor):
    """Réécrit `size` et `bounds` (format 4.x) d'un atlas libGDX pour une page réduite."""

    def nums(m, key):
        values = [str(round(int(v) * factor)) for v in m.group(2).split(",")]
        return f"{m.group(1)}{key}: {', '.join(values)}"

    text = re.sub(r"^(\s*)bounds: ([\d, ]+)$", lambda m: nums(m, "bounds"), text, flags=re.M)
    text = re.sub(r"^(\s*)offsets: ([\d, ]+)$", lambda m: nums(m, "offsets"), text, flags=re.M)
    text = re.sub(r"^()size: ([\d, ]+)$", lambda m: nums(m, "size"), text, flags=re.M)
    return text


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--scale", type=float, default=0.5)
    args = parser.parse_args()

    name = os.path.basename(os.path.normpath(args.src))
    data = json.load(open(os.path.join(args.src, f"{name}.json"), encoding="utf-8"))
    hit = data["animations"]["hit"]
    data["animations"]["idle"] = idle_animation(hit)
    data["animations"]["land"] = land_animation()
    data["animations"]["clear"] = clear_animation(data["slots"])
    data["skeleton"].pop("images", None)

    # Arrondi des Spine du projet (3 décimales, 6 pour `time` / `uvs`) : le
    # pack livrait jusqu'à 18 décimales — 4 fois le poids, aucune différence.
    rounder = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "merge-spine-packs.py"), run_name="lib")["rounder"]
    data = rounder(3)(data)

    os.makedirs(args.out, exist_ok=True)
    json.dump(data, open(os.path.join(args.out, f"{name}.json"), "w", encoding="utf-8"), separators=(",", ":"))

    atlas = open(os.path.join(args.src, f"{name}.atlas"), encoding="utf-8").read().replace("\r\n", "\n")
    page = atlas.strip().split("\n")[0].strip()
    image = Image.open(os.path.join(args.src, page)).convert("RGBA")
    size = (round(image.width * args.scale), round(image.height * args.scale))
    webp = page.rsplit(".", 1)[0] + ".webp"
    image.resize(size, Image.LANCZOS).save(os.path.join(args.out, webp), "WEBP", quality=90, method=6, alpha_quality=100)
    atlas = scale_atlas(atlas.replace(page, webp, 1), args.scale)
    open(os.path.join(args.out, f"{name}.atlas"), "w", encoding="utf-8", newline="\n").write(atlas)
    print(f"{name}: idle/land/clear ajoutés, texture {image.size} -> {size}, {os.path.getsize(os.path.join(args.out, webp)) // 1024} Ko")


if __name__ == "__main__":
    main()
