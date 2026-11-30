"""Super Wild de Bite Bloom : visuel fixe + séquence de hit, depuis le pack livré.

Entrée : le pack `Bite_Bloom_Super_Wild_Hit` (atlas 512, `animation_512.json`),
archivé dans `source-assets/bite-bloom/symbols/super-wild-hit/`.

Le dessin est OUVERT derrière le corps (le fond de la case passait à travers),
et ces ouvertures grandissent quand le chapeau se soulève : des « trous » qui
changent pendant le hit. Chaque zone transparente ENFERMÉE dans la silhouette
est comblée par un fond sombre tiré des couleurs voisines (plus proche pixel
opaque, adouci, assombri). Le contour extérieur ne change pas.

Sorties :
  - `--static` : pose 000 comblée, agrandie de `--scale`, recentrée dans 384 ;
  - `--clip`   : dossier temporaire au format de `pack-frame-animation.py`
                 (images 0 à 72, une sur deux, canevas 384 × scale).

    python tooling/assets/super-wild-hit.py --pack <pack> --scale 1.132 \
        --static apps/bite-bloom/static/assets/sprites/ui/super-wild.webp --clip <tmp>
    python tooling/assets/pack-frame-animation.py --clip hit=<tmp>/hit.animation.json \
        --out apps/bite-bloom/static/assets/sprites/super-wild-hit --prefix superwildhit
"""

import argparse
import json
import math
import os

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def load_frames(pack):
    anim = json.load(open(os.path.join(pack, 'animation_512.json'), encoding='utf-8'))
    textures = {}
    for page in anim['pages']:
        data = json.load(open(os.path.join(pack, page), encoding='utf-8'))
        image = Image.open(os.path.join(pack, os.path.dirname(page), data['meta']['image'])).convert('RGBA')
        for name, entry in data['frames'].items():
            r = entry['frame']
            textures[name] = (image, (r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
    return anim, lambda name: textures[name][0].crop(textures[name][1])


def fill_holes(img, darken=0.42, blur=5):
    """Comble les trous enfermés dans la silhouette (alpha droit)."""
    rgba = np.asarray(img).astype(np.float32)
    alpha = rgba[..., 3] / 255
    solid = alpha > 0.6
    inside = ndimage.binary_fill_holes(solid)
    # Couleur du plus proche pixel opaque, adoucie puis assombrie : un fond
    # d'ombre qui prolonge le dessin sans motif répété.
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    nearest = rgba[iy, ix, :3]
    backdrop = Image.fromarray(np.clip(nearest, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    backdrop = np.asarray(backdrop).astype(np.float32) * darken
    # Masque du fond : l'intérieur de la silhouette, bord adouci d'un pixel.
    mask = np.asarray(Image.fromarray((inside * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))) / 255
    mask = np.minimum(mask, inside.astype(np.float32))
    # Dessin PAR-DESSUS le fond (alpha droit).
    out_a = alpha + mask * (1 - alpha)
    safe = np.maximum(out_a, 1e-6)[..., None]
    out_rgb = (rgba[..., :3] * alpha[..., None] + backdrop * (mask * (1 - alpha))[..., None]) / safe
    out = np.dstack([out_rgb, out_a * 255])
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')


def main():
    parser = argparse.ArgumentParser(description='Super Wild : visuel fixe et hit')
    parser.add_argument('--pack', required=True)
    parser.add_argument('--scale', type=float, required=True, help="contenu de l'ancien / contenu du nouveau")
    parser.add_argument('--static', required=True)
    parser.add_argument('--clip', required=True)
    args = parser.parse_args()

    anim, frame = load_frames(args.pack)
    size = round(384 * args.scale)

    def prepared(name):
        filled = fill_holes(frame(name))
        return filled.convert('RGBa').resize((size, size), Image.LANCZOS).convert('RGBA')

    rest = prepared(anim['frames'][0])
    off = (size - 384) // 2
    static = rest.crop((off, off, off + 384, off + 384))
    a = np.asarray(static)[..., 3]
    assert max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max()) < 8, 'la pose de repos déborde de 384'
    static.save(args.static, 'WEBP', quality=90, method=6)

    os.makedirs(args.clip, exist_ok=True)
    names = anim['frames'][:73:2]
    cols = 8
    sheet = Image.new('RGBA', (cols * size, math.ceil(len(names) / cols) * size), (0, 0, 0, 0))
    frames_json, manifest_frames = {}, []
    for i, name in enumerate(names):
        x, y = (i % cols) * size, (i // cols) * size
        sheet.paste(prepared(name), (x, y))
        key = f'f{i:03d}'
        frames_json[key] = {'frame': {'x': x, 'y': y, 'w': size, 'h': size}}
        manifest_frames.append({'atlas': 0, 'texture': key})
    sheet.save(os.path.join(args.clip, 'clip.png'))
    json.dump({'frames': frames_json}, open(os.path.join(args.clip, 'clip.json'), 'w'))
    json.dump(
        {
            'atlases': [{'json': 'clip.json', 'image': 'clip.png'}],
            'frames': manifest_frames,
            'fps': anim['fps'] / 2,
            'loop': False,
            'anchor': {'x': 0.5, 'y': 0.5},
            'frameSize': {'w': size, 'h': size},
        },
        open(os.path.join(args.clip, 'hit.animation.json'), 'w'),
    )
    print(f'canevas {size}, {len(names)} images, contact ~ image {anim["impactFrame"] / 2}')


if __name__ == '__main__':
    main()
