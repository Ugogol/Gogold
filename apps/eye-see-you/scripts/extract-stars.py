#!/usr/bin/env python3
"""EYE SEE YOU — sépare les étoiles du fond codé livré, pour les animer.

Le fond `fond-matiere` livré (3340×1864) est une image CODÉE : ses trois
canaux sont une « matière » que le shader de la scène (`scene/material.mjs`)
traduit dans la palette du pouvoir en cours. Les étoiles y sont peintes, donc
immobiles. Ce script, en LECTURE SEULE sur la livraison, produit :

  fond-ciel.webp       le même fond, étoiles retirées (ciel reconstruit par
                       diffusion depuis les pixels voisins), WebP q90 comme
                       la livraison
  etoiles-masque.webp  les silhouettes des étoiles (masque en niveaux de gris),
                       rangées en bande, SANS PERTE
  sceneStars.json      pour chaque étoile : centre et taille dans le repère de
                       la scène (1670×932), rectangle dans le masque, et sa
                       matière (couleur codée, recolorée par la palette)

Rien n'est dessiné : chaque étoile est découpée du fond livré. Recomposées à
leur place, elles redonnent le fond d'origine (l'écart est affiché).

Lit `fond-matiere.png` (master sans perte) s'il est livré, sinon le WebP ; prend
`palettes.json` du dépôt si la livraison ne le contient pas.

    python apps/eye-see-you/scripts/extract-stars.py \\
        --source source-assets/eye-see-you/animations/EYE_SEE_YOU_Fond_Natif_3340
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parent.parent
SCENE_WIDTH = 1670
STAR_LUMA = 0.8  # étoiles : crème très clair, quelle que soit la palette
MIN_AREA = 30  # px du fond HD ; en dessous, poussière d'antialiasing
EDGE = 12  # px : bord antialiasé et léger halo autour de la silhouette
PAD = 3  # px : marge de chaque étoile dans la bande du masque


def decode(material: np.ndarray, palette: list) -> np.ndarray:
    rows = np.array(palette, dtype=np.float32)
    p = np.concatenate([material, np.ones(material.shape[:2] + (1,), np.float32)], -1)
    return np.clip(p @ rows.T, 0, 1)


def diffuse(image: np.ndarray, hole: np.ndarray, iterations: int = 600) -> np.ndarray:
    """Remplit `hole` par diffusion (Laplace) depuis ses bords : un ciel lisse."""
    out = image.copy()
    known = ~hole
    # Premier remplissage : moyenne des voisins connus, couche par couche.
    filled = known.copy()
    kernel = np.ones((3, 3), np.float32)
    while not filled.all():
        weight = ndimage.convolve(filled.astype(np.float32), kernel, mode="nearest")
        ring = (~filled) & (weight > 0)
        for c in range(out.shape[2]):
            total = ndimage.convolve(np.where(filled, out[..., c], 0), kernel, mode="nearest")
            out[..., c][ring] = total[ring] / weight[ring]
        filled |= ring
    # Puis relaxation : bords fixes, intérieur lissé.
    for _ in range(iterations):
        smooth = ndimage.uniform_filter(out, size=(3, 3, 1), mode="nearest")
        out[hole] = smooth[hole]
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, help="dossier de la livraison contenant fond-matiere.png ou .webp")
    args = parser.parse_args()
    source = Path(args.source)

    # Le master sans perte s'il est livré : un seul encodage WebP, le nôtre.
    master = source / "fond-matiere.png"
    material = np.asarray(Image.open(master if master.exists() else source / "fond-matiere.webp").convert("RGB"))
    material = material.astype(np.float32) / 255
    # Une livraison du fond seul ne redonne pas palettes.json : copie du dépôt.
    palettes_path = source / "palettes.json"
    if not palettes_path.exists():
        palettes_path = APP / "src" / "game" / "scene" / "palettes.json"
    palettes = json.loads(palettes_path.read_text(encoding="utf-8"))
    height, width = material.shape[:2]
    to_scene = SCENE_WIDTH / width

    luma = decode(material, palettes["violet"]).mean(-1)
    labels, count = ndimage.label(luma > STAR_LUMA)

    sky = material.copy()
    stars = []
    for index, box in enumerate(ndimage.find_objects(labels)):
        core = labels == index + 1
        if core.sum() < MIN_AREA:
            continue
        y0, y1 = max(box[0].start - EDGE - PAD, 0), min(box[0].stop + EDGE + PAD, height)
        x0, x1 = max(box[1].start - EDGE - PAD, 0), min(box[1].stop + EDGE + PAD, width)
        window = (slice(y0, y1), slice(x0, x1))
        hole = ndimage.binary_dilation(core[window], iterations=EDGE)
        background = diffuse(material[window], hole)
        star = np.median(material[window][core[window]], axis=0)
        # Couverture : part de l'étoile dans chaque pixel, projetée entre ciel et étoile.
        span = star - background
        alpha = ((material[window] - background) * span).sum(-1) / np.maximum((span * span).sum(-1), 1e-6)
        alpha = np.where(hole, np.clip(alpha, 0, 1), 0)
        sky[window][hole] = background[hole]
        stars.append({"window": (y0, y1, x0, x1), "alpha": alpha, "material": star})

    # Bande du masque, une étoile après l'autre.
    strip_w = sum(s["alpha"].shape[1] for s in stars)
    strip_h = max(s["alpha"].shape[0] for s in stars)
    mask = np.zeros((strip_h, strip_w), np.float32)
    entries, cursor = [], 0
    for s in sorted(stars, key=lambda s: -s["alpha"].sum()):
        y0, y1, x0, x1 = s["window"]
        h, w = s["alpha"].shape
        mask[:h, cursor : cursor + w] = s["alpha"]
        entries.append(
            {
                "x": round((x0 + x1) / 2 * to_scene, 2),
                "y": round((y0 + y1) / 2 * to_scene, 2),
                "width": round(w * to_scene, 2),
                "height": round(h * to_scene, 2),
                "rect": [cursor, 0, w, h],
                "material": [round(float(v), 5) for v in s["material"]],
                "area": int(round(float(s["alpha"].sum()))),
            }
        )
        cursor += w

    # Contrôle : ciel + étoiles recomposés = fond livré.
    rebuilt = sky.copy()
    for s in stars:
        y0, y1, x0, x1 = s["window"]
        a = s["alpha"][..., None]
        rebuilt[y0:y1, x0:x1] = rebuilt[y0:y1, x0:x1] * (1 - a) + s["material"] * a
    error = np.abs(rebuilt - material) * 255

    out = APP / "static" / "assets" / "sprites" / "scene"
    to8 = lambda x: (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)
    # Même compression que le fond livré (WebP qualité 90, sans profil ICC).
    Image.fromarray(to8(sky)).save(out / "fond-ciel.webp", quality=90, method=6)
    Image.fromarray(to8(np.repeat(mask[..., None], 3, -1))).save(
        out / "etoiles-masque.webp", lossless=True, quality=100, method=6, exact=True
    )
    (APP / "src" / "game" / "sceneStars.json").write_text(
        json.dumps({"mask": [strip_w, strip_h], "stars": entries}, indent="\t") + "\n", encoding="utf-8"
    )
    print(f"{len(entries)} étoiles · masque {strip_w}×{strip_h} · écart recomposé moyen {error.mean():.3f}, max {error.max():.1f} /255")


if __name__ == "__main__":
    main()
