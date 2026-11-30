"""Prépare le cadre BIOLUMINESCENT du plateau pour le jeu.

    python -I apps/bite-bloom/rig/board_bioluminescent.py

Source : livraison « Bite_Bloom_Board_Bioluminescent » copiée telle quelle dans
`source-assets/bite-bloom/board/frame-bioluminescent-v1/delivered/` (cadre
éteint, atlas des huit capsules, halo, liseré, `board.json`, courbes
`board-lights.mjs`, aperçu HTML).

AMINCI ×`THIN` (demande du 2026-11-27 : « 2× moins épais »). Rien n'est
redessiné : tout ce qui est HORS de l'ouverture de la grille est ramené vers
elle d'un facteur `THIN`, séparément en x et en y —
  - les bandes latérales ne sont comprimées que dans leur épaisseur ;
  - les coins (feuilles et capsules d'angle) sont réduits uniformément ;
  - les capsules du MILIEU des côtés, qu'une compression dans un seul sens
    aplatirait, sont recollées réduites uniformément, avec la portion de bande
    qui les entoure (raccord fondu sur `SEAM` px).
L'ouverture garde 898 px : la toile passe de 1254 à 898 + (1254 − 898) × THIN.
Le liseré subit la même transformation ; les capsules et les halos sont
réduits de `THIN` (voir `BOARD_LIGHTS`).

Écrit dans `static/assets/sprites/board/` :
  board-frame.webp        cadre éteint aminci
  board-rim.webp          liseré aminci
  board-halo.webp         halo doux (256², WebP sans perte)
  board-lamps.{json,webp} atlas des huit capsules, feuille PixiJS `lamp-<id>`
et affiche les positions à recopier dans `BOARD_LIGHTS` (constants.ts).
"""

import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
SOURCE = os.path.join(REPO, "source-assets", "bite-bloom", "board", "frame-bioluminescent-v1", "delivered")
OUT = os.path.join(HERE, "..", "static", "assets", "sprites", "board")

THIN = 0.5
# Demi-largeur (px source, le long du côté) de la portion recollée autour d'une capsule de milieu.
SIDE_WINDOW = 150
SEAM = 14


def premult(image):
    a = np.asarray(image.convert("RGBA"), dtype=np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    return a


def unpremult(a):
    out = a.copy()
    alpha = np.clip(out[..., 3:4], 1e-6, 1)
    out[..., :3] = np.where(out[..., 3:4] > 1e-4, out[..., :3] / alpha, 0)
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")


def sample(src, xs, ys):
    """Échantillonnage bilinéaire (prémultiplié) de `src` aux coordonnées xs, ys."""
    h, w = src.shape[:2]
    xs = np.clip(xs, 0, w - 1.001)
    ys = np.clip(ys, 0, h - 1.001)
    x0 = np.floor(xs).astype(int)
    y0 = np.floor(ys).astype(int)
    fx = (xs - x0)[..., None]
    fy = (ys - y0)[..., None]
    a = src[y0, x0] * (1 - fx) + src[y0, x0 + 1] * fx
    b = src[y0 + 1, x0] * (1 - fx) + src[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


def make_map(canvas, g0, g1, thin):
    """Coordonnée source d'une coordonnée cible, sur un axe : ouverture intacte, bords comprimés."""
    border = g0 * thin
    size = round((g1 - g0) + 2 * border)

    def to_source(t):
        t = np.asarray(t, dtype=np.float64)
        inner = t - border  # position dans l'ouverture
        return np.where(inner < 0, g0 + inner / thin, np.where(inner > g1 - g0, g1 + (inner - (g1 - g0)) / thin, g0 + inner))

    def to_target(s):
        s = np.asarray(s, dtype=np.float64)
        return np.where(s < g0, border - (g0 - s) * thin, np.where(s > g1, border + (g1 - g0) + (s - g1) * thin, border + s - g0))

    return size, to_source, to_target


def thin_image(image, grid, lamps, fix_lamps):
    src = premult(image)
    g0, g1 = grid["x"], grid["x"] + grid["width"]
    size, to_source, to_target = make_map(src.shape[1], g0, g1, THIN)
    ty, tx = np.mgrid[0:size, 0:size].astype(np.float64) + 0.5
    out = sample(src, to_source(tx) - 0.5, to_source(ty) - 0.5)
    if fix_lamps:
        for lamp in lamps:
            lx, ly = lamp["x"], lamp["y"]
            horizontal = g0 <= lx <= g1  # capsule du haut ou du bas
            vertical = g0 <= ly <= g1
            if horizontal == vertical:
                continue  # coin : déjà réduit uniformément
            cx, cy = float(to_target(lx)), float(to_target(ly))
            half = SIDE_WINDOW * THIN
            # Fenêtre cible : ± half le long du côté, toute l'épaisseur du bord.
            if horizontal:
                x0, x1 = int(cx - half), int(cx + half)
                y0, y1 = (0, int(to_target(g0)) + 2) if ly < g0 else (int(to_target(g1)) - 2, size)
            else:
                y0, y1 = int(cy - half), int(cy + half)
                x0, x1 = (0, int(to_target(g0)) + 2) if lx < g0 else (int(to_target(g1)) - 2, size)
            wy, wx = np.mgrid[y0:y1, x0:x1].astype(np.float64) + 0.5
            # Réduction UNIFORME autour de la capsule : même facteur dans les deux sens.
            sx = lx + (wx - cx) / THIN
            sy = ly + (wy - cy) / THIN
            patch = sample(src, sx - 0.5, sy - 0.5)
            along = np.abs((wx - cx) if horizontal else (wy - cy))
            blend = np.clip((half - along) / SEAM, 0, 1)[..., None]
            out[y0:y1, x0:x1] = patch * blend + out[y0:y1, x0:x1] * (1 - blend)
    return unpremult(out), to_target, size


def main():
    board = json.load(open(os.path.join(SOURCE, "board.json"), encoding="utf-8"))
    assets = os.path.join(SOURCE, "assets")
    os.makedirs(OUT, exist_ok=True)
    grid = board["grid"]
    lamps = board["lamps"]

    frame, to_target, size = thin_image(Image.open(os.path.join(assets, "frame-base.webp")), grid, lamps, True)
    frame.save(os.path.join(OUT, "board-frame.webp"), quality=92, method=6)
    rim, _, _ = thin_image(Image.open(os.path.join(assets, "rim-light.webp")), grid, lamps, False)
    rim.save(os.path.join(OUT, "board-rim.webp"), quality=92, method=6)
    Image.open(os.path.join(assets, "halo-soft.png")).convert("RGBA").save(os.path.join(OUT, "board-halo.webp"), lossless=True)

    atlas = Image.open(os.path.join(assets, "lamps-emissive.png")).convert("RGBA")
    atlas.save(os.path.join(OUT, "board-lamps.webp"), lossless=True)
    frames = {}
    for lamp in lamps:
        s = lamp["sprite"]
        frames[f"lamp-{lamp['id']}"] = {
            "frame": {"x": s["x"], "y": s["y"], "w": s["width"], "h": s["height"]},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": s["width"], "h": s["height"]},
            "sourceSize": {"w": s["width"], "h": s["height"]},
        }
    sheet = {"frames": frames, "meta": {"image": "board-lamps.webp", "format": "RGBA8888", "size": {"w": atlas.width, "h": atlas.height}, "scale": "1"}}
    json.dump(sheet, open(os.path.join(OUT, "board-lamps.json"), "w", encoding="utf-8"), indent=1)

    alpha = np.asarray(frame.getchannel("A"))
    ys, xs = np.where(alpha > 8)
    print(f"canvas {size}, grid {grid['width']}, visible {(xs.max() - xs.min() + 1) / size:.3f}")
    for lamp in lamps:
        print(f"\t\t{{ id: '{lamp['id']}', x: {float(to_target(lamp['x'])):.1f}, y: {float(to_target(lamp['y'])):.1f}, halo: {lamp['haloDiameter'] * THIN:.1f} }},")
    for name in ("board-frame.webp", "board-rim.webp"):
        print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, "Ko")


if __name__ == "__main__":
    main()
