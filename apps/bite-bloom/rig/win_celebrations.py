"""Célébrations des gros gains de BITE BLOOM — images runtime depuis le pack.

Source : `source-assets/bite-bloom/win-celebrations-v1/` (pack « Bite Bloom —
Floraison des gains », copie intégrale). Écrit dans
`static/assets/sprites/win-celebrations/` :

    core.webp          couronne de feuilles autour du titre et du montant
    bloom.webp         grande floraison arrière (Epic, Max)
    wings.{json,webp}  paire d'ailes à 75 %, descripteur Pixi du pack,
                       images renommées `win-wing-left` / `win-wing-right`
    title-<palier>.webp  les cinq titres peints (big, super, mega, epic, max)

Chaque image garde sa TOILE entière : les poses du pack (`design.json`) la
placent marges comprises. NON repris, à la demande (aucune forme ovale) :
les effets lumineux (`fx/`, halo elliptique et anneau qui s'étend autour du
titre) et le fond sombre ovale du montant (`amount-plate.png`, visible entre
deux titres) ; ni la police du pack (le montant garde la police de victoire
du jeu).

    python -I apps/bite-bloom/rig/win_celebrations.py
"""

import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))
PACK = os.path.join(REPO, 'source-assets', 'bite-bloom', 'win-celebrations-v1')
OUT = os.path.join(REPO, 'apps', 'bite-bloom', 'static', 'assets', 'sprites', 'win-celebrations')
TIERS = ['big', 'super', 'mega', 'epic', 'max']
WING_SCALE = 0.75


def clean(image):
    """Retire les résidus de détourage : poussières et liseré semi-transparents
    loin des formes (jusqu'à 36 % d'opacité sur la couronne). Dessinés
    par-dessus les ailes, ils traçaient des contours fantômes. Seul
    l'anticrénelage collé aux formes (2 px) est gardé."""
    rgba = np.asarray(image).copy()
    alpha = rgba[..., 3]
    near = ndimage.binary_dilation(alpha >= 128, iterations=2)
    alpha[~near | (alpha < 12)] = 0
    rgba[..., 3] = alpha
    return Image.fromarray(rgba, 'RGBA')


def save(image, name):
    path = os.path.join(OUT, name)
    image.save(path, 'WEBP', quality=90, method=6, alpha_quality=100)
    return f'{name} {image.width} × {image.height}, {os.path.getsize(path) // 1024} Ko'


def main():
    os.makedirs(OUT, exist_ok=True)
    layer = lambda name: clean(Image.open(os.path.join(PACK, 'layers', name)).convert('RGBA'))
    report = [save(layer('core.png'), 'core.webp'), save(layer('rear-bloom.png'), 'bloom.webp')]

    wings = json.load(open(os.path.join(PACK, 'layers', 'wings-pair.json'), encoding='utf-8'))
    # Ailes à 75 % : elles ne dépassent jamais ~720 px à l'écran (pose Max,
    # 600 unités logiques), 887 px par aile était superflu.
    pair = layer(wings['meta']['image'])
    pair = pair.resize((round(pair.width * WING_SCALE), round(pair.height * WING_SCALE)), Image.LANCZOS)
    report.append(save(pair, 'wings.webp'))
    for entry in wings['frames'].values():
        for box in ('frame', 'spriteSourceSize', 'sourceSize'):
            for k in ('x', 'y', 'w', 'h'):
                if k in entry[box]:
                    entry[box][k] = round(entry[box][k] * WING_SCALE)
    wings['meta']['size'] = {'w': pair.width, 'h': pair.height}
    wings['meta']['image'] = 'wings.webp'
    # Noms préfixés : le type Stake `sprites` expose chaque image par son nom,
    # dans un espace commun à tout le jeu.
    wings['frames'] = {f"win-{key.replace('_', '-')}": value for key, value in wings['frames'].items()}
    json.dump(wings, open(os.path.join(OUT, 'wings.json'), 'w', encoding='utf-8'), separators=(',', ':'))

    for tier in TIERS:
        title = Image.open(os.path.join(PACK, 'titles', f'{tier}.png')).convert('RGBA')
        report.append(save(title, f'title-{tier}.webp'))
    print('\n'.join(report))


if __name__ == '__main__':
    main()
