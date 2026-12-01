"""Repack d'animations image par image (atlas PixiJS / TexturePacker) pour le runtime.

Les packs d'animation livrés (idle, réactions…) exportent chaque image sur son
canevas COMPLET (384 × 384) avec une marge transparente, dans des pages 1536²
ou 2048² : beaucoup de mémoire graphique pour du vide.

Pour chaque clip, le script :
  1. lit son manifeste `*.animation.json` (ordre des images, cadence, ancrage) ;
  2. rogne toutes ses images à leur ENVELOPPE COMMUNE (union des zones non
     transparentes) — une même découpe pour tout le clip, donc aucune image ne
     bouge par rapport aux autres et l'ancrage reste un point fixe ;
  3. range les images de TOUS les clips en grille dans des pages d'au plus
     `--max` px, la dernière page coupée à la hauteur utile ;
  4. écrit chaque page en WebP + son JSON de spritesheet PixiJS, et un
     manifeste `<prefix>.frames.json` (clips → noms d'images, cadence, ancrage
     recalculé dans la découpe, boucle).

Les noms d'images sont `<prefix>-<clip>-<NNN>` : le type d'asset Stake `sprites`
les expose un par un dans `loadedAssets`.

    python tooling/assets/pack-frame-animation.py --out <dossier> --prefix vorax \
        --clip idle=<.../384/idle.animation.json>@2 --clip win_small=<...> [--quality 85]

`@N` (facultatif) ne garde qu'une image sur N, à cadence divisée par N : un
mouvement lent (idle) « en deux » à 12 i/s se lit aussi bien et coûte moitié
moins de mémoire. À réserver aux clips lents.

Masters à conserver dans `source-assets/` : le script ne modifie pas l'entrée.
"""

import argparse
import json
import math
import os

import numpy as np
from PIL import Image


def load_clip(manifest_path):
    folder = os.path.dirname(manifest_path)
    manifest = json.load(open(manifest_path, encoding="utf-8"))
    pages = []
    for atlas in manifest["atlases"]:
        data = json.load(open(os.path.join(folder, atlas["json"]), encoding="utf-8"))
        image = Image.open(os.path.join(folder, atlas["image"])).convert("RGBA")
        pages.append((data["frames"], image))
    frames = []
    for entry in manifest["frames"]:
        rects, image = pages[entry["atlas"]]
        r = rects[entry["texture"]]["frame"]
        frames.append(image.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"])))
    return manifest, frames


def common_box(frames, threshold=2):
    left = top = math.inf
    right = bottom = 0
    for frame in frames:
        alpha = np.asarray(frame)[..., 3] > threshold
        ys, xs = np.nonzero(alpha)
        left, top = min(left, xs.min()), min(top, ys.min())
        right, bottom = max(right, xs.max() + 1), max(bottom, ys.max() + 1)
    # Une marge d'un pixel : le filtrage linéaire ne mord jamais sur le voisin.
    width, height = frames[0].size
    return int(max(0, left - 1)), int(max(0, top - 1)), int(min(width, right + 1)), int(min(height, bottom + 1))


def main():
    parser = argparse.ArgumentParser(description="Repack d'animations image par image")
    parser.add_argument("--clip", action="append", required=True, help="nom=chemin/du/clip.animation.json")
    parser.add_argument("--out", required=True)
    parser.add_argument("--prefix", required=True)
    parser.add_argument("--max", type=int, default=2048)
    parser.add_argument("--gap", type=int, default=2)
    parser.add_argument("--quality", type=int, default=85)
    args = parser.parse_args()

    os.makedirs(args.out, exist_ok=True)
    items = []
    clips = {}
    for spec in args.clip:
        name, path = spec.split("=", 1)
        path, _, step = path.partition("@")
        step = int(step or 1)
        manifest, frames = load_clip(path)
        frames = frames[::step]
        box = common_box(frames)
        cw, ch = box[2] - box[0], box[3] - box[1]
        source_w, source_h = manifest["frameSize"]["w"], manifest["frameSize"]["h"]
        anchor = manifest["anchor"]
        keys = []
        for index, frame in enumerate(frames):
            key = f"{args.prefix}-{name}-{index:03d}"
            keys.append(key)
            items.append((key, frame.crop(box)))
        clips[name] = {
            "frames": keys,
            "fps": manifest["fps"] / step,
            "loop": bool(manifest.get("loop", False)),
            # Ancrage d'origine (sur le canevas complet) ramené dans la découpe.
            "anchor": {
                "x": round((anchor["x"] * source_w - box[0]) / cw, 5),
                "y": round((anchor["y"] * source_h - box[1]) / ch, 5),
            },
            "size": {"w": cw, "h": ch},
        }

    # Grille : toutes les images d'un clip ont la même taille ; on range par
    # rangées de la taille la plus grande, ce qui suffit à des clips voisins.
    cell_w = max(img.width for _, img in items) + args.gap
    cell_h = max(img.height for _, img in items) + args.gap
    columns = max(1, args.max // cell_w)
    rows = max(1, args.max // cell_h)
    per_page = columns * rows
    page_count = math.ceil(len(items) / per_page)
    page_files = []
    for page in range(page_count):
        chunk = items[page * per_page : (page + 1) * per_page]
        used_rows = math.ceil(len(chunk) / columns)
        width = min(len(chunk), columns) * cell_w
        height = used_rows * cell_h
        # Multiples de 4 : compatibles avec une compression GPU éventuelle.
        width, height = (width + 3) // 4 * 4, (height + 3) // 4 * 4
        sheet = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        frames_json = {}
        for i, (key, img) in enumerate(chunk):
            x, y = (i % columns) * cell_w, (i // columns) * cell_h
            sheet.paste(img, (x, y))
            frames_json[key] = {
                "frame": {"x": x, "y": y, "w": img.width, "h": img.height},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": img.width, "h": img.height},
                "sourceSize": {"w": img.width, "h": img.height},
            }
        image_name = f"{args.prefix}-{page}.webp"
        sheet.save(os.path.join(args.out, image_name), "WEBP", quality=args.quality, method=6)
        json.dump(
            {
                "frames": frames_json,
                "meta": {"image": image_name, "format": "RGBA8888", "size": {"w": width, "h": height}, "scale": "1"},
            },
            open(os.path.join(args.out, f"{args.prefix}-{page}.json"), "w", encoding="utf-8"),
            separators=(",", ":"),
        )
        page_files.append({"json": f"{args.prefix}-{page}.json", "size": [width, height]})

    json.dump(
        {"clips": clips, "pages": page_files},
        open(os.path.join(args.out, f"{args.prefix}.frames.json"), "w", encoding="utf-8"),
        indent="\t",
    )
    gpu = sum(w * h * 4 for w, h in (p["size"] for p in page_files)) / 2**20
    disk = sum(os.path.getsize(os.path.join(args.out, f"{args.prefix}-{i}.webp")) for i in range(page_count)) / 1e6
    print(f"{len(items)} images, {page_count} pages, {gpu:.1f} Mio GPU, {disk:.2f} Mo WebP")
    for name, clip in clips.items():
        print(f"  {name}: {len(clip['frames'])} images {clip['size']['w']}×{clip['size']['h']} ancrage {clip['anchor']}")


if __name__ == "__main__":
    main()
