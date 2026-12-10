#!/usr/bin/env python3
"""EYE SEE YOU — fumée de transition jeu de base ↔ bonus, pour le runtime.

Source (LECTURE SEULE) : `source-assets/eye-see-you/delivery-v2/04 - Bonus et
fumée/Transition - Fumée fixe et Grimoire animé/smoke/` — 136 images (0 à 135)
par format (`wide` 256 × 144, `tall` 144 × 256), deux pages chacune, découpes
dans un JSON propre à la livraison.

Les images sont découpées puis repackées par TexturePacker avec le preset
Gogold (`tooling/assets/texturepacker/`) : UNE page ≤ 2048 par format, une
spritesheet PixiJS standard, les images rognées à leur fumée (la livraison
répète le vide autour des premières et des dernières). Pendant le palier où
l'écran est entièrement couvert (images livrées 73 à 94, presque immobiles),
une image sur deux est gardée. Ordre et cadrage inchangés.

Affichée à cinq fois sa taille, la couleur livrée montrait les blocs de sa
compression (WebP avec pertes, chrominance en carrés). Elle est ramenée à sa
seule lumière, lissée (SMOOTH px, pondérée par l'opacité), en GRIS : la teinte
vient du jeu, comme pour les volutes de la scène (`make-smoke.py`). L'opacité
livrée n'est pas touchée ; page sans perte, pour ne pas recréer de blocs.

Les images sont renumérotées sans trou : 0 à 72 l'arrivée, 73 à 83 le palier
opaque (vérifié ici), 84 à 124 la dissipation — `SMOKE` (`BonusTransition.svelte`).

    py -3 -I apps/eye-see-you/scripts/prepare-transition.py
"""

import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parent.parent
ROOT = APP.parent.parent
SOURCE = (ROOT / 'source-assets' / 'eye-see-you' / 'delivery-v2' / '04 - Bonus et fumée'
          / 'Transition - Fumée fixe et Grimoire animé' / 'smoke')
OUT = APP / 'static' / 'assets' / 'sprites' / 'transition'
PRESET = ROOT / 'tooling' / 'assets' / 'texturepacker' / 'gogoldSprites.tps'
TEXTURE_PACKER = Path('C:/Program Files/CodeAndWeb/TexturePacker/bin/TexturePacker.exe')
SMOOTH = 1.6
#: Lumière la plus haute livrée ramenée près du blanc : plus de nuances gardées
#: en 8 bits, la teinte du jeu redonne le niveau.
GAIN = 1.4
#: Palier entièrement opaque, commun aux deux formats (numéros livrés).
OPAQUE = range(73, 95)
KEPT = [index for index in range(136) if index not in OPAQUE or index % 2]


def frames(variant):
    meta = json.loads((SOURCE / f'fumee-{variant}.json').read_text(encoding='utf-8'))
    pages = [Image.open(SOURCE / page['image']).convert('RGBA') for page in meta['pages']]
    for frame in meta['frames']:
        x, y, w, h = frame['rect']
        yield pages[frame['page']].crop((x, y, x + w, y + h))


def smooth(image):
    pixels = np.asarray(image).astype(np.float32)
    alpha = pixels[..., 3]
    weight = alpha + 1e-3
    light = ndimage.gaussian_filter((pixels[..., :3] @ (0.299, 0.587, 0.114)) * weight, SMOOTH, mode='nearest')
    light /= ndimage.gaussian_filter(weight, SMOOTH, mode='nearest')
    grey = np.clip(light * GAIN, 0, 255).round()
    return Image.fromarray(np.dstack([grey, grey, grey, alpha]).astype(np.uint8), 'RGBA')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for variant in ('wide', 'tall'):
        name = f'smoke{variant.capitalize()}'
        with tempfile.TemporaryDirectory() as folder:
            delivered = list(frames(variant))
            for index, source in enumerate(KEPT):
                image = delivered[source]
                if source in OPAQUE and image.getchannel('A').getextrema()[0] != 255:
                    raise SystemExit(f'{variant} {source} : image non opaque')
                smooth(image).save(Path(folder) / f'{name}_{index:03d}.png')
            subprocess.run([str(TEXTURE_PACKER), str(PRESET), folder,
                            '--sheet', str(OUT / f'{name}.webp'), '--data', str(OUT / f'{name}.json')], check=True, capture_output=True)
        size = Image.open(OUT / f'{name}.webp').size
        sheet = json.loads((OUT / f'{name}.json').read_text(encoding='utf-8'))
        if len(sheet['frames']) != len(KEPT):
            raise SystemExit(f"{name} : {len(sheet['frames'])} images au lieu de {len(KEPT)}")
        print(f'{name} {size} {size[0] * size[1] * 4 / 2**20:.1f} Mio, '
              f"{(OUT / f'{name}.webp').stat().st_size // 1024} Ko")


if __name__ == '__main__':
    main()
