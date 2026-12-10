#!/usr/bin/env python3
"""EYE SEE YOU — re-détoure les pages de l'atlas Spine livré (yeux et follets).

En LECTURE SEULE sur la livraison. Produit les quatre pages `yeux-follets-0N.webp`
de `static/assets/spines/scene/`, à la même mise en page : `scene.atlas`,
`yeux.json` et `follets.json` restent ceux de la livraison, octet pour octet.

Deux défauts de la livraison :

  paupières  régions RECTANGULAIRES OPAQUES (le décor autour de l'œil y est
             peint) découpées seulement par l'enveloppe du maillage (56 points) :
             bord crénelé en WebGL, et tout ce qui passe dessous est coupé net.
             → l'enveloppe est cuite en alpha antialiasé dans la texture,
               0,6 px en retrait : le bord du maillage tombe dans le transparent.
  follets    frange semi-transparente baveuse, traces de couleur fantômes,
  flammes    poussières détachées.
             → silhouette recalculée à 4× puis réduite (bord d'un pixel),
               contour encre régulier d'épaisseur mesurée sur l'original,
               couleurs des bords prises sur l'aplat voisin (alpha droit +
               filtrage linéaire : pas de liseré sombre).

Les blancs, iris, pupilles, reflets, halos, lueurs et étoiles sont recopiés tels
quels. Pages écrites en WebP sans perte, comme la livraison.

    python apps/eye-see-you/scripts/clean-atlas.py \\
        --source source-assets/eye-see-you/animations/EYE_SEE_YOU_Runtime_HD/assets/scene
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

APP = Path(__file__).resolve().parent.parent
OUT = APP / 'static' / 'assets' / 'spines' / 'scene'
K = 4  # suréchantillonnage des silhouettes


def parse_atlas(path):
    regions, pages, page = {}, [], None
    lines = path.read_text(encoding='utf-8').splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line:
            page = None
            i += 1
            continue
        if page is None:
            page = line
            pages.append(line)
            i += 1
            while i < len(lines) and ':' in lines[i]:
                i += 1
            continue
        name, info = line, {}
        i += 1
        while i < len(lines) and ':' in lines[i]:
            key, value = lines[i].split(':', 1)
            info[key.strip()] = value.strip()
            i += 1
        if 'rotate' in info or 'offsets' in info:
            raise SystemExit(f'{name} : région tournée ou rognée, non gérée par ce script')
        x, y, w, h = map(int, info['bounds'].split(','))
        regions[name] = (page, x, y, w, h)
    return pages, regions


def bleed_rgb(rgba, solid):
    """Chaque pixel non plein prend la couleur du pixel plein le plus proche."""
    if not solid.any():
        return
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    rgba[..., :3] = np.where(solid[..., None], rgba[..., :3], rgba[iy, ix, :3])


def clean_sprite(r):
    """Follet ou flamme : corps coloré + contour encre uniforme, antialiasés."""
    h, w = r.shape[:2]
    a, rgb = r[..., 3], r[..., :3]
    lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    solid = (a > 0.85) & (lum > 0.35)
    med = np.median(rgb[solid], 0) if solid.sum() > 50 else rgb[a > 0.5].mean(0)
    on_hue = (np.linalg.norm(rgb - med, axis=-1) < 0.42) | (lum > 0.86)

    def body(mask):
        src = ndimage.gaussian_filter(np.where(mask, lum, 0), 0.7)
        b = ndimage.binary_opening(ndimage.zoom(src, K, order=1) > 0.30, iterations=K)
        lab, n = ndimage.label(b)
        if n:
            sizes = ndimage.sum(b, lab, range(1, n + 1))
            b = np.isin(lab, 1 + np.flatnonzero(sizes >= 0.03 * sizes.max()))
        return ndimage.binary_fill_holes(b)

    big_all = body(a > 0.5)  # toute la matière claire, traces fantômes comprises
    big = body((a > 0.5) & on_hue)  # la couleur de la flamme seulement
    # rendre au corps son bord ombré (contigu), jamais les traces détachées
    big = ndimage.binary_fill_holes((ndimage.binary_dilation(big, iterations=2 * K) & big_all) | big)

    def down(m):
        return m.reshape(h, K, w, K).mean((1, 3))

    inside = down(big.astype(np.float32))
    dist = ndimage.distance_transform_edt(~(inside > 0.5))
    dark = (a > 0.6) & (lum < 0.25) & (dist > 0)
    ring = float(np.percentile(dist[dark], 55)) if dark.any() else 3.0
    ring = min(max(ring, 2.5), 6.5)
    ink = np.median(rgb[dark], 0) if dark.sum() > 20 else np.array([0.04, 0.05, 0.14], np.float32)

    d_out = ndimage.distance_transform_edt(~big) / K
    sil = down((d_out <= ring).astype(np.float32))
    col = r.copy()
    bleed_rgb(col, (inside > 0.999) & (a > 0.9))
    out_rgb = col[..., :3] * inside[..., None] + ink * (1 - inside[..., None])
    rgba = np.concatenate([out_rgb, sil[..., None]], -1)
    rgba[sil < 1 / 255, 3] = 0
    bleed_rgb(rgba, rgba[..., 3] > 0.99)
    r[...] = rgba
    return ring


def bake_hull_alpha(r, uv_hull, inset_px=0.6):
    """Paupière : l'enveloppe du maillage (UV) devient un alpha antialiasé."""
    h, w = r.shape[:2]
    m = Image.new('L', (w * K, h * K), 0)
    ImageDraw.Draw(m).polygon([(u * w * K, v * h * K) for u, v in uv_hull], fill=255)
    m = np.array(m, np.float32) / 255
    m = ndimage.grey_erosion(m, size=int(round(inset_px * 2 * K)) | 1)
    m = m.reshape(h, K, w, K).mean((1, 3))
    rgba = r.copy()
    bleed_rgb(rgba, m > 0.99)
    rgba[..., 3] = np.minimum(r[..., 3], m)
    r[...] = rgba


def lid_hulls(skeleton):
    hulls = {}
    for slot_attachments in skeleton['skins'][0]['attachments'].values():
        for a in slot_attachments.values():
            if a.get('type') == 'mesh' and 'paupiere' in a.get('path', ''):
                hulls[a['path']] = np.array(a['uvs'], float).reshape(-1, 2)[: a['hull']]
    return hulls


def is_wisp(name):
    return name.startswith('feu_') or (
        name.startswith('follet_') and name.rsplit('_', 1)[-1] in ('violet', 'menthe', 'corail', 'or')
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--source', type=Path, required=True, help='dossier assets/scene de la livraison')
    args = parser.parse_args()

    pages_names, regions = parse_atlas(args.source / 'scene.atlas')
    pages = {
        p: np.array(Image.open(args.source / p).convert('RGBA'), np.float32) / 255 for p in pages_names
    }

    def region(name):
        p, x, y, w, h = regions[name]
        return pages[p][y : y + h, x : x + w]

    rings = {n: round(clean_sprite(region(n)), 2) for n in regions if is_wisp(n)}
    hulls = lid_hulls(json.loads((args.source / 'yeux.json').read_text(encoding='utf-8')))
    for path, uv in hulls.items():
        bake_hull_alpha(region(path), uv)

    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for p, a in pages.items():
        target = OUT / p
        Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(target, lossless=True, method=6)
        total += target.stat().st_size
        print(f'{target.relative_to(APP)}  {target.stat().st_size / 1024:.0f} Kio')
    print(f'{len(rings)} follets/flammes recoupés (contour px : {min(rings.values())}–{max(rings.values())}),'
          f' {len(hulls)} paupières détourées, {total / 1048576:.2f} Mio au total')


if __name__ == '__main__':
    main()
