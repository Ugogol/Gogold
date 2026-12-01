"""Repack d'un atlas Spine (.atlas) ou d'une police bitmap (.fnt) — optimisation du poids.

Les atlas livrés par le pack étaient des pages 2048 × 2048 remplies à 25 % :
de la mémoire GPU décodée pour rien (16,8 Mo par page). Ce script découpe
chaque région, peut la réduire (`--scale`), les range serrées (étagères, du
plus haut au plus bas) dans une page aussi petite que possible et réécrit les
coordonnées.

La TAILLE AFFICHÉE ne change pas : elle vient du squelette Spine (largeur /
hauteur des attachments) ou de la taille de police, pas de la texture. Seule la
définition baisse quand `--scale` < 1 ; `--scale 1` (défaut) est sans perte.

    python tooling/assets/repack-atlas.py --atlas <fichier.atlas> [--scale 0.85]
    python tooling/assets/repack-atlas.py --fnt <fichier.fnt>

Le fichier image et le fichier de description sont réécrits sur place :
conserver les originaux dans `source-assets/` avant de lancer.
"""

import argparse
import os
import re

from PIL import Image

PAD = 4


def pack(sizes, max_width):
    """Étagères : renvoie {index: (x, y)} et la taille de page."""
    order = sorted(range(len(sizes)), key=lambda i: -sizes[i][1])
    x = y = PAD
    shelf = 0
    placed = {}
    width = 0
    for i in order:
        w, h = sizes[i]
        if x + w + PAD > max_width:
            x = PAD
            y += shelf + PAD
            shelf = 0
        placed[i] = (x, y)
        x += w + PAD
        shelf = max(shelf, h)
        width = max(width, x)
    height = y + shelf + PAD
    # Multiples de 4 : compatibles avec la compression GPU éventuelle.
    return placed, ((width + 3) // 4 * 4, (height + 3) // 4 * 4)


def best_pack(sizes):
    """Essaie plusieurs largeurs et garde la page de plus petite surface."""
    widest = max(w for w, _ in sizes) + 2 * PAD
    best = None
    for max_width in range(widest, 4097, 64):
        placed, page = pack(sizes, max_width)
        if page[1] > 4096:
            continue
        if best is None or page[0] * page[1] < best[1][0] * best[1][1]:
            best = (placed, page)
    return best


def repack_atlas(path, scale):
    folder = os.path.dirname(path)
    lines = open(path, encoding="utf-8").read().splitlines()
    image_name = lines[0].strip()
    header, regions, current = [], [], None
    for line in lines[1:]:
        if not line.strip():
            continue
        if not line.startswith(" ") and ":" not in line:
            current = {"name": line.strip(), "props": []}
            regions.append(current)
        elif current is None:
            header.append(line)
        else:
            key, value = [part.strip() for part in line.split(":", 1)]
            current["props"].append([key, value])

    page = Image.open(os.path.join(folder, image_name)).convert("RGBA")
    crops, sizes = [], []
    for region in regions:
        props = dict(region["props"])
        assert props.get("rotate", "false") == "false", "régions tournées non gérées"
        x, y = (int(v) for v in props["xy"].split(","))
        w, h = (int(v) for v in props["size"].split(","))
        crop = page.crop((x, y, x + w, y + h))
        if scale != 1:
            crop = crop.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
        crops.append(crop)
        sizes.append(crop.size)

    placed, (pw, ph) = best_pack(sizes)
    out = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    for i, crop in enumerate(crops):
        out.paste(crop, placed[i])
    out.save(os.path.join(folder, image_name), "WEBP", quality=88, method=6)

    text = [image_name]
    for line in header:
        text.append(f"size: {pw}, {ph}" if line.startswith("size:") else line)
    for i, region in enumerate(regions):
        text.append(region["name"])
        w, h = sizes[i]
        for key, value in region["props"]:
            if key == "xy":
                value = f"{placed[i][0]}, {placed[i][1]}"
            elif key in ("size", "orig"):
                value = f"{w}, {h}"
            elif key == "offset" and scale != 1:
                ox, oy = (float(v) for v in value.split(","))
                value = f"{round(ox * scale)}, {round(oy * scale)}"
            text.append(f"  {key}: {value}")
    open(path, "w", encoding="utf-8", newline="\n").write("\n".join(text) + "\n")
    return pw, ph


def repack_fnt(path):
    folder = os.path.dirname(path)
    source = open(path, encoding="utf-8").read()
    image_name = re.search(r'<page id="0" file="([^"]+)"', source).group(1)
    page = Image.open(os.path.join(folder, image_name)).convert("RGBA")
    chars = list(re.finditer(r'<char id="(\d+)" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"', source))
    crops, sizes = [], []
    for match in chars:
        x, y, w, h = (int(match.group(k)) for k in (2, 3, 4, 5))
        crops.append(page.crop((x, y, x + w, y + h)))
        sizes.append((max(w, 1), max(h, 1)))
    placed, (pw, ph) = best_pack(sizes)
    out = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    for i, crop in enumerate(crops):
        out.paste(crop, placed[i])
    out.save(os.path.join(folder, image_name), "WEBP", quality=88, method=6)

    def relocate(match, counter=iter(range(len(chars)))):
        i = next(counter)
        x, y = placed[i]
        return f'<char id="{match.group(1)}" x="{x}" y="{y}" width="{match.group(4)}" height="{match.group(5)}"'

    source = re.sub(r'<char id="(\d+)" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"', relocate, source)
    source = re.sub(r'scaleW="\d+"', f'scaleW="{pw}"', source)
    source = re.sub(r'scaleH="\d+"', f'scaleH="{ph}"', source)
    open(path, "w", encoding="utf-8").write(source)
    return pw, ph


def main():
    parser = argparse.ArgumentParser(description="Repack d'atlas Spine / police bitmap")
    parser.add_argument("--atlas")
    parser.add_argument("--fnt")
    parser.add_argument("--scale", type=float, default=1.0)
    args = parser.parse_args()
    if args.atlas:
        print(args.atlas, repack_atlas(args.atlas, args.scale))
    if args.fnt:
        print(args.fnt, repack_fnt(args.fnt))


if __name__ == "__main__":
    main()
