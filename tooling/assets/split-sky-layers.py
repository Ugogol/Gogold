#!/usr/bin/env python3
"""Découpe un décor peint en couches animables : ciel, nuages, premier plan.

Aucun dessin n'est ajouté : chaque pixel de sortie vient du décor d'origine,
ou de la diffusion du ciel voisin là où un nuage est retiré.

    ciel        le décor, nuages mobiles effacés (ciel diffusé à leur place)
    nuages      un sprite par nuage mobile, alpha « démélangé » du ciel
    premier     tout ce qui n'est ni ciel ni nuage (relief, champignons,
                plantes), alpha net : il passe DEVANT les nuages

Superposées dans cet ordre au même cadre, les trois couches redonnent le décor
d'origine au pixel près tant que les nuages sont à leur place d'origine.

CLASSEMENT PAR COULEUR — calibré sur le ciel lavande de Bite Bloom :
    ciel     bleu >= 228 et bleu − rouge >= 18
    nuage    ni ciel, bleu >= 215 et rouge >= 215 (blanc, crème, pêche clair)
    reste    premier plan

Les nuages MOBILES sont choisis dans un fichier de description : la boîte
englobante de chaque composante à animer (en pixels du décor). Les autres
nuages — brume d'horizon, nuages collés au relief — restent dans le ciel.

    python tooling/assets/split-sky-layers.py --spec <spec.json> --out <dossier>

Spec :
    { "source": "chemin/du/decor.jpg",
      "ground_from": 0.45,   facultatif : le relief descend au moins jusque-là
      "clouds": [ { "name": "c1", "box": [x0, y0, x1, y1], "whole": true }, ... ],
      "exclude": [ [x0, y0, x1, y1], ... ] }   zones qui ne bougent jamais (lunes)

`whole` (facultatif) : le nuage emporte TOUT ce qui n'est pas du ciel dans sa
boîte — ombrages pêche, petits fragments détachés — hors lunes et premier plan.
Indispensable pour un nuage qui DÉRIVE sur toute la largeur : sans lui, ces
pixels restaient peints dans le ciel et réapparaissaient, fantômes, une fois le
nuage parti. Réservé aux boîtes en plein ciel.
"""

import argparse
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def classify(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    sky = (b >= 228) & ((b - r) >= 18)
    cloud = (~sky) & (b >= 215) & (r >= 215)
    return sky, cloud


def sky_fill(values, sky, hole):
    """Remplit `hole` avec le DÉGRADÉ DU CIEL, ligne par ligne.

    Une diffusion depuis le bord du trou y fait entrer la couleur de tout ce qui
    le borde — pêche des champignons, rose des plantes — et laisse une tache.
    Le ciel peint est un dégradé vertical presque uniforme : on prend, pour
    chaque ligne, la médiane des pixels de CIEL de cette ligne, lissée en
    hauteur, puis on fond légèrement le raccord avec le ciel voisin.
    """
    height = values.shape[0]
    rows = np.full((height, 3), np.nan, np.float32)
    for y in range(height):
        pixels = values[y][sky[y]]
        if len(pixels) > 20:
            rows[y] = np.median(pixels, axis=0)
    known = ~np.isnan(rows[:, 0])
    for channel in range(3):
        rows[:, channel] = np.interp(np.arange(height), np.nonzero(known)[0], rows[known, channel])
    rows = ndi.gaussian_filter1d(rows, 6, axis=0)
    out = values.copy()
    gradient = np.repeat(rows[:, None, :], values.shape[1], axis=1)
    out[hole] = gradient[hole]
    # Raccord : quelques passes de diffusion, sources = ciel seulement.
    for _ in range(25):
        avg = (np.roll(out, 1, 0) + np.roll(out, -1, 0) + np.roll(out, 1, 1) + np.roll(out, -1, 1)) / 4
        out[hole] = 0.5 * out[hole] + 0.5 * avg[hole]
    # Grain : le ciel peint n'est pas un aplat. Sans le même grain, la place
    # d'un nuage parti se lisait comme une tache plus lisse. Écart-type mesuré
    # sur le ciel connu, bruit fixe (graine) légèrement adouci.
    # Seul le grain FIN compte (écart à une version floutée du ciel) : l'écart
    # au dégradé mélangeait les variations lentes de la peinture et donnait un
    # grain trop fort.
    # Mesuré sur le ciel peint qui ENTOURE le trou (le même ciel, à la même
    # hauteur), et appliqué avec le même flou, pour que les deux se confondent.
    smooth = ndi.gaussian_filter(values, (2.5, 2.5, 0))
    around = sky & ~hole & ndi.binary_dilation(hole, iterations=60)
    fine = (values - smooth)[around]
    if len(fine):
        target = float(np.median(np.abs(fine).max(axis=1)))
        grain = ndi.gaussian_filter(np.random.default_rng(11).normal(0, 1, values.shape[:2]), 0.6)
        grain_rgb = np.repeat(grain[..., None], 3, axis=2)
        produced = float(np.median(np.abs(grain_rgb - ndi.gaussian_filter(grain_rgb, (2.5, 2.5, 0))).max(axis=2)))
        out[hole] += (grain * target / (produced + 1e-6))[hole][:, None]
    return out


def remove_specks(values, sky_mask, gradient_source, max_size=80, threshold=7):
    """Efface les petits restes clairs isolés dans le ciel (fragments de bouffée
    laissés par une découpe) : sinon ils restent seuls quand le nuage s'en va."""
    rows = np.median(gradient_source, axis=1, keepdims=True)
    deviation = np.abs(values - rows).max(axis=2)
    candidates = (deviation > threshold) & sky_mask
    labels, count = ndi.label(candidates)
    if not count:
        return values
    sizes = ndi.sum(candidates, labels, range(1, count + 1))
    small = np.isin(labels, [i + 1 for i, size in enumerate(sizes) if size <= max_size])
    small = ndi.binary_dilation(small, iterations=2)
    out = values.copy()
    out[small] = np.repeat(rows, values.shape[1], axis=1)[small]
    return out


def opaque_matte(raw, box, allowed, threshold=0.22, min_puff=150, closing=4):
    """Matte d'un nuage MOBILE : corps plein, seul le bord est fondu.

    L'alpha « démélangé » du ciel rendait transparentes les ombres lavande d'un
    nuage, presque de la couleur du ciel : en dérivant, le nuage laissait voir à
    travers lui la lune et les autres nuages (les « trous »). Ici :

      silhouette  alpha brut > `threshold`, dans la boîte, puis fermée
                  (`closing` px) et pleine — les ombres internes y entrent
      bouffées    les composantes de moins de `min_puff` px sont écartées
                  (poussières de la peinture, pas des nuages), comme celles qui
                  TOUCHENT le bord de la boîte : tranchées, elles montreraient
                  une arête droite en dérivant — elles restent dans le ciel
      corps       la silhouette érodée de 2 px : opaque, couleur de la peinture
      bord        l'alpha brut, jamais sous un fondu de 1,2 px de la silhouette

    Le nuage doit être ENTIER dans la peinture : coupé par le cadre, il
    montrerait une tranche droite en dérivant. Ne pas utiliser `opaque` sur un
    nuage qui touche le bord.
    """
    x0, y0, x1, y1 = box
    inside = np.zeros_like(raw, bool)
    inside[y0:y1, x0:x1] = True
    shape = (raw > threshold) & inside & allowed
    shape = ndi.binary_closing(shape, structure=np.ones((3, 3)), iterations=closing)
    shape = ndi.binary_fill_holes(shape)
    labels, count = ndi.label(shape)
    if count:
        sizes = ndi.sum(shape, labels, range(1, count + 1))
        spans = ndi.find_objects(labels)

        def whole_inside(sl):
            return sl[0].start > y0 and sl[0].stop < y1 and sl[1].start > x0 and sl[1].stop < x1

        shape = np.isin(
            labels, [i + 1 for i, size in enumerate(sizes) if size >= min_puff and whole_inside(spans[i])]
        )
    body = ndi.binary_erosion(shape, iterations=2)
    soft = ndi.gaussian_filter(shape.astype(np.float32), 1.2)
    alpha = np.where(body, 1.0, np.maximum(raw * shape, soft))
    ring = ndi.binary_dilation(shape, iterations=3)
    return alpha.clip(0, 1), ring


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--spec", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    spec = json.load(open(args.spec, encoding="utf-8"))
    base_dir = os.path.dirname(os.path.abspath(args.spec))
    source = Image.open(os.path.join(base_dir, spec["source"])).convert("RGB")
    rgb = np.asarray(source).astype(np.float32)
    height, width, _ = rgb.shape

    sky, cloud = classify(rgb.astype(int))
    labels, count = ndi.label(cloud)

    boxes = ndi.find_objects(labels)
    excluded = spec.get("exclude", [])

    def overlaps(sl, box):
        x0, y0, x1, y1 = box
        return sl[0].start < y1 and sl[0].stop > y0 and sl[1].start < x1 and sl[1].stop > x0

    def inside(i, box):
        """Composante entièrement dans la boîte, et hors des zones exclues (lunes…)."""
        sl = boxes[i - 1]
        x0, y0, x1, y1 = box
        contained = sl[0].start >= y0 and sl[0].stop <= y1 and sl[1].start >= x0 and sl[1].stop <= x1
        return contained and not any(overlaps(sl, zone) for zone in excluded)

    # Premier plan massif (relief, champignons) : jamais emporté par un nuage.
    rest = ~sky & ~cloud
    rest_labels, _ = ndi.label(rest)
    rest_sizes = ndi.sum(rest, rest_labels, range(1, rest_labels.max() + 1))
    # Le relief POUSSE du sol : une grande tache qui ne descend pas sous
    # `ground_from` (fraction de hauteur) est un nuage coloré, pas du relief —
    # ombré pêche, le cœur d'un cumulus dépassait 4 000 px et passait devant.
    ground_from = spec.get("ground_from", 0.0) * height
    rest_bottoms = [sl[0].stop if sl else 0 for sl in ndi.find_objects(rest_labels)]

    def grounded(index, size):
        return size > 4000 and rest_bottoms[index] >= ground_from

    big_front = np.isin(rest_labels, [i + 1 for i, size in enumerate(rest_sizes) if grounded(i, size)])
    fixed = np.zeros((height, width), bool)
    for x0, y0, x1, y1 in excluded:
        fixed[y0:y1, x0:x1] = True

    # Composantes mobiles : entièrement contenues dans une boîte du spec.
    moving = np.zeros((height, width), bool)
    whole = np.zeros((height, width), bool)
    sprites = []
    for entry in spec["clouds"]:
        x0, y0, x1, y1 = entry["box"]
        if entry.get("whole"):
            mask = np.zeros((height, width), bool)
            mask[y0:y1, x0:x1] = True
            mask &= ~sky & ~big_front & ~fixed
            mask = ndi.binary_closing(mask, iterations=3) & (mask | ~sky)
            # Un nuage `opaque` ne retire du ciel que SA silhouette (calculée plus
            # bas) : la boîte entière creusait aussi les nuages voisins qu'elle
            # chevauche (encoche rectangulaire, vérifié).
            if not entry.get("opaque"):
                moving |= mask
                whole |= mask
            sprites.append((entry["name"], mask, (x0, y0, x1, y1)))
            continue
        ids = np.unique(labels[y0:y1, x0:x1])
        ids = [i for i in ids if i and ndi.sum(cloud, labels, i) > 200 and inside(i, (x0, y0, x1, y1))]
        mask = np.isin(labels, ids)
        # Ne garder de chaque composante que la partie dans la boîte.
        box = np.zeros_like(mask)
        box[y0:y1, x0:x1] = True
        mask &= box
        mask = ndi.binary_closing(mask, iterations=3) & (mask | ~sky)
        moving |= mask
        sprites.append((entry["name"], mask, (x0, y0, x1, y1)))

    # Nuages `opaque` : leur silhouette se mesure sur un ciel PROVISOIRE (toute
    # la boîte comblée par le dégradé), et c'est elle — ombres lavande comprises,
    # que le classement par couleur rangeait dans le ciel — qui est retirée du
    # ciel. Sinon ces ombres y restaient, fantômes, une fois le nuage parti.
    opaque = {entry["name"] for entry in spec["clouds"] if entry.get("opaque")}
    if opaque:
        boxes_hole = np.zeros((height, width), bool)
        for name, _mask, (x0, y0, x1, y1) in sprites:
            if name in opaque:
                boxes_hole[y0:y1, x0:x1] = True
        provisional = sky_fill(rgb, sky, boxes_hole & ~big_front & ~fixed)
        raw = np.clip(
            np.linalg.norm(rgb - provisional, axis=2) / (np.linalg.norm(255 - provisional, axis=2) + 1e-3) * 1.6, 0, 1
        )
        reshaped = []
        for name, mask, box in sprites:
            if name in opaque:
                alpha_pre, _ring = opaque_matte(raw, box, ~big_front & ~fixed)
                mask = alpha_pre > 0.01
                moving |= mask
                whole |= mask
            reshaped.append((name, mask, box))
        sprites = reshaped

    # Halo de démélange : on prend une couronne autour de chaque nuage.
    halo = ndi.binary_dilation(moving, iterations=4)

    # Ciel propre : diffusion sous les nuages mobiles et leur couronne. Hors
    # nuages `whole`, les pixels ni ciel ni nuage clair restent (prudence pour le
    # relief) ; sous un nuage `whole`, tout est comblé sauf relief massif et lunes.
    whole_halo = ndi.binary_dilation(whole, iterations=4)
    clean = sky_fill(rgb, sky, halo & (~rest | whole_halo) & ~big_front & ~fixed)
    if opaque:
        area = np.zeros((height, width), bool)
        for name, _mask, (x0, y0, x1, y1) in sprites:
            if name in opaque:
                area[y0:y1, x0:x1] = True
        clean = remove_specks(clean, area & ~big_front & ~fixed, clean)

    os.makedirs(args.out, exist_ok=True)
    Image.fromarray(clean.clip(0, 255).astype(np.uint8)).save(os.path.join(args.out, "sky.png"))

    # Nuages : alpha = écart au ciel propre, rapporté à l'écart du blanc.
    distance = np.linalg.norm(rgb - clean, axis=2)
    reference = np.linalg.norm(255 - clean, axis=2) + 1e-3
    manifest = []
    opaque_names = {entry["name"] for entry in spec["clouds"] if entry.get("opaque")}
    for name, mask, (x0, y0, x1, y1) in sprites:
        ring = ndi.binary_dilation(mask, iterations=4)
        core = ndi.binary_erosion(mask, iterations=2)
        alpha = np.clip(distance / reference * 1.6, 0, 1)
        if name in opaque_names:
            alpha, ring = opaque_matte(alpha, (x0, y0, x1, y1), ~big_front & ~fixed)
        else:
            alpha[core] = 1.0
        alpha[~ring] = 0.0
        # Bord de l'image : fondu LARGE et IRRÉGULIER, pour qu'un nuage coupé par
        # le cadre ne montre jamais une tranche nette en dérivant — la largeur
        # du fondu varie d'une ligne à l'autre (bruit lissé, graine fixe).
        noise = ndi.gaussian_filter1d(np.random.default_rng(7).random(height), 9)
        noise = (noise - noise.min()) / (np.ptp(noise) + 1e-6)
        fade = (70.0 + 130.0 * noise)[:, None]
        xs = np.arange(width)[None, :]
        edge = np.minimum(np.clip(xs / fade, 0, 1), np.clip((width - 1 - xs) / fade, 0, 1))
        # Couleur démélangée AVANT le fondu : avec l'alpha atténué, l'inversion
        # du mélange teintait le bord fondu (gris-vert).
        safe = np.maximum(alpha, 1e-3)[..., None]
        color = (rgb - (1 - alpha[..., None]) * clean) / safe
        color = color.clip(0, 255)
        alpha = alpha * edge * edge
        ys, xs_ = np.nonzero(alpha > 0.01)
        top, bottom, left, right = ys.min(), ys.max() + 1, xs_.min(), xs_.max() + 1
        rgba = np.dstack([color, alpha * 255])[top:bottom, left:right]
        Image.fromarray(rgba.astype(np.uint8), "RGBA").save(os.path.join(args.out, f"cloud-{name}.png"))
        manifest.append({"name": name, "x": int(left), "y": int(top), "width": int(right - left), "height": int(bottom - top)})

    # Premier plan : ni ciel ni nuage, sans les poussières isolées du ciel.
    front = ~sky & ~cloud
    front_labels, _ = ndi.label(front)
    sizes = ndi.sum(front, front_labels, range(1, front_labels.max() + 1))
    front_bottoms = [sl[0].stop if sl else 0 for sl in ndi.find_objects(front_labels)]
    keep_ids = [i + 1 for i, size in enumerate(sizes) if size > 4000 and front_bottoms[i] >= ground_from]
    front = np.isin(front_labels, keep_ids)
    front = ndi.binary_fill_holes(front)
    alpha_front = ndi.gaussian_filter(front.astype(np.float32), 0.6)
    rgba = np.dstack([rgb, alpha_front * 255])
    ys = np.nonzero(alpha_front.max(axis=1) > 0.01)[0]
    top = int(ys.min())
    Image.fromarray(rgba[top:].clip(0, 255).astype(np.uint8), "RGBA").save(os.path.join(args.out, "front.png"))

    json.dump(
        {"width": width, "height": height, "frontTop": top, "clouds": manifest},
        open(os.path.join(args.out, "layers.json"), "w"),
        indent="\t",
    )
    print(f"{len(manifest)} nuages, premier plan à partir de y={top}")


if __name__ == "__main__":
    main()
