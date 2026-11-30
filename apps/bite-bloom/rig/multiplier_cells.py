"""Cases et multiplicateurs v8 de BITE BLOOM — planches runtime depuis le pack.

Source : `source-assets/bite-bloom/multipliers-v8/` (pack « Bite_Bloom_Multipliers_v8 »,
copie intégrale). Écrit :

    static/assets/sprites/multiplier-cells/multiplier-cells.{json,webp}
        poses fixes à 256 px : `mcell-back-<v>` (v = 1 pour la case classique,
        puis 2 → 4096) et `mcell-front-<v>`, plus `mcell-wipe` (masque de la
        vague), `mcell-band` (bande de lumière de la vague) et
        `mcell-glow` (lueur de la case, teintée au palier) ;
    static/assets/sprites/multiplier-anim/<id>.{json,webp}
        les DOUZE MONTÉES du pack (neutre → ×2 … ×2048 → ×4096), une planche
        chacune, images `<id>-b-NN` (sous le symbole) et `<id>-f-NN` (devant).

    python -I apps/bite-bloom/rig/multiplier_cells.py

Économies par rapport au pack (313 Mo décodés pour toutes ses transitions
« 256 ») : montées à 30 images/s au lieu de 60 (une image sur deux, la
dernière gardée : la pose d'arrivée), chargées à la demande par le jeu
(`multiplierAnimations.ts`) ; les douze RETOURS à la case classique ne sont
pas exportés : leur rendu dans le pack n'est qu'une vague du fond et un fondu
du premier plan, refaits en Pixi (`MultiplierCell`) à partir des poses fixes.

Repère du pack : 512 = la dalle utile entière (aucune marge), ancre au centre.

Étalonnage (`grade`) : le pack est conservé tel quel, seul le runtime change.
Sur le décor pastel, ses aplats saturés se lisaient comme des blocs numériques,
et le relief de la dalle classique se battait avec les symboles. Saturation
baissée partout ; relief renforcé sur les pierres colorées (leurs facettes
ressortent) ; dalle classique apaisée au centre, là où se pose le symbole, son
rebord de galets restant dessiné. La montée neutre → ×2 passe de l'une à l'autre
image par image : ses poses de départ et d'arrivée restent identiques aux poses
fixes.
"""

import json
import math
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))
PACK = os.path.join(REPO, 'source-assets', 'bite-bloom', 'multipliers-v8')
SPRITES = os.path.join(REPO, 'apps', 'bite-bloom', 'static', 'assets', 'sprites')

SIZE = 256
VALUES = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]
PAD = 2
#: Part de la couleur gardée.
SATURATION = 0.8
#: Relief ajouté aux pierres colorées, rayon de flou de référence (px à 256).
RELIEF = (0.7, 8)
#: Dalle classique : flou (rayon en px à 256), part du détail retirée au centre
#: et sur le rebord, largeur du rebord (fraction de la dalle), éclaircissement.
CALM = {'radius': 6, 'centre': 0.85, 'rim': 0.25, 'border': 0.13, 'lift': 0.12}


def name(value):
    return 'neutral' if value == 1 else f'x{value:04d}'


def blurred(image, radius):
    """Flou prémultiplié : les coins transparents de la dalle ne déteignent pas."""
    soft = image.convert('RGBa').filter(ImageFilter.GaussianBlur(radius)).convert('RGBA')
    return np.asarray(soft).astype(float)[..., :3] / 255


def stage_mask(size):
    """1 au centre de la dalle, 0 sur le rebord de galets, transition douce."""
    axis = (np.arange(size) + 0.5) / size
    edge = np.minimum(axis, 1 - axis)
    distance = np.minimum(edge[:, None], edge[None, :])
    x = np.clip((distance - CALM['border'] * 0.5) / CALM['border'], 0, 1)
    return (x * x * (3 - 2 * x))[..., None]


def grade(image, calm=0.0, relief=0.0):
    """Étalonnage d'une pose. `calm` et `relief` vont de 0 à 1."""
    rgba = np.asarray(image).astype(float) / 255
    rgb, alpha = rgba[..., :3], rgba[..., 3:]
    if calm:
        stage = stage_mask(image.height)
        amount = (CALM['centre'] * stage + CALM['rim'] * (1 - stage)) * calm
        rgb = rgb + (blurred(image, CALM['radius']) - rgb) * amount
        rgb = rgb + (1 - rgb) * CALM['lift'] * stage * calm
    if relief:
        rgb = rgb + (rgb - blurred(image, RELIEF[1])) * RELIEF[0] * relief
    luma = rgb @ np.array([0.2126, 0.7152, 0.0722])
    rgb = luma[..., None] + (rgb - luma[..., None]) * SATURATION
    out = np.dstack([np.clip(rgb, 0, 1), alpha])
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')


def pack(frames, out_dir, base, width=2048):
    """Range des images (nom, Image) sur une page, en étagères ; JSON Hash Pixi."""
    x = y = shelf = 0
    placed = []
    for key, image in frames:
        if x + image.width + PAD > width:
            x, y, shelf = 0, y + shelf + PAD, 0
        placed.append((key, image, x, y))
        x += image.width + PAD
        shelf = max(shelf, image.height)
    height = y + shelf
    page = Image.new('RGBA', (width, height))
    data = {'frames': {}, 'meta': {'image': f'{base}.webp', 'format': 'RGBA8888', 'size': {'w': width, 'h': height}, 'scale': '1'}}
    for key, image, px, py in placed:
        page.paste(image, (px, py))
        w, h = image.size
        data['frames'][key] = {
            'frame': {'x': px, 'y': py, 'w': w, 'h': h},
            'rotated': False,
            'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h},
            'sourceSize': {'w': w, 'h': h},
        }
    os.makedirs(out_dir, exist_ok=True)
    page.save(os.path.join(out_dir, f'{base}.webp'), 'WEBP', quality=90, method=6, alpha_quality=100)
    with open(os.path.join(out_dir, f'{base}.json'), 'w', encoding='utf-8') as out:
        json.dump(data, out, separators=(',', ':'))
    return width, height, os.path.getsize(os.path.join(out_dir, f'{base}.webp'))


def wipe():
    """Masque de la vague : opaque en bas, bord doux (0,11 de la dalle, `blendStone`), transparent en haut.

    Toile 32 × 256 = deux hauteurs de dalle : le bord est au milieu.
    """
    h = 256
    rows = np.arange(h) / (h / 2) - 1  # -1 → 1, bord en 0, en hauteurs de dalle
    alpha = np.clip((rows + 0.055) / 0.11, 0, 1)
    alpha = alpha * alpha * (3 - 2 * alpha)
    a = np.repeat((alpha * 255 + 0.5).astype(np.uint8)[:, None], 32, 1)
    rgb = np.full((h, 32, 3), 255, np.uint8)
    return Image.fromarray(np.dstack([rgb, a]), 'RGBA')


def band():
    """Bande de lumière sur le bord de la vague (gaussienne, largeur 0,038 de dalle ; toile = 0,24 de dalle)."""
    h = 32
    rows = (np.arange(h) - h / 2) / (h / 2) * 0.12
    alpha = np.exp(-((rows / 0.038) ** 2))
    a = np.repeat((alpha * 255 + 0.5).astype(np.uint8)[:, None], 32, 1)
    rgb = np.full((h, 32, 3), 255, np.uint8)
    return Image.fromarray(np.dstack([rgb, a]), 'RGBA')


#: Lueur : la dalle y occupe `GLOW_CELL` px d'une toile `SIZE` (la marge reçoit le halo extérieur).
GLOW_CELL = 200


def glow():
    """Lueur de la case, blanche (teintée par le jeu à la couleur du palier) :
    lumière sur les bords, à l'intérieur de la pierre, et halo doux juste au-dehors.
    Calquée sur la silhouette réelle de la pierre (alpha de `back_x0002`)."""
    stone = Image.open(os.path.join(PACK, 'static', '512', 'back_x0002.png')).getchannel('A')
    mask = Image.new('L', (SIZE, SIZE))
    offset = (SIZE - GLOW_CELL) // 2
    mask.paste(stone.resize((GLOW_CELL, GLOW_CELL), Image.LANCZOS), (offset, offset))
    m = np.asarray(mask).astype(float) / 255
    inner = np.asarray(mask.filter(ImageFilter.GaussianBlur(GLOW_CELL * 0.07))).astype(float) / 255
    outer = np.asarray(mask.filter(ImageFilter.GaussianBlur(GLOW_CELL * 0.06))).astype(float) / 255
    rim = np.clip((1 - inner) * 2.2, 0, 1) * m
    halo = np.clip(outer * 1.8, 0, 1) * (1 - m)
    alpha = np.clip(rim * 0.9 + halo, 0, 1)
    a = (alpha * 255 + 0.5).astype(np.uint8)
    rgb = np.full((SIZE, SIZE, 3), 255, np.uint8)
    return Image.fromarray(np.dstack([rgb, a]), 'RGBA')


def statics():
    frames = []
    for value in VALUES:
        for layer in ('back', 'front'):
            if layer == 'front' and value == 1:
                continue  # premier plan de la case classique : transparent
            image = Image.open(os.path.join(PACK, 'static', '512', f'{layer}_{name(value)}.png')).convert('RGBA')
            image = image.resize((SIZE, SIZE), Image.LANCZOS)
            back = layer == 'back'
            frames.append((f'mcell-{layer}-{value}', grade(image, calm=back and value == 1, relief=back and value > 1)))
    frames.append(('mcell-wipe', wipe()))
    frames.append(('mcell-band', band()))
    frames.append(('mcell-glow', glow()))
    return pack(frames, os.path.join(SPRITES, 'multiplier-cells'), 'multiplier-cells')


def upgrades():
    manifest = json.load(open(os.path.join(PACK, 'manifest.json'), encoding='utf-8'))
    report = []
    for entry in manifest['transitions']:
        if entry['to'] == 1:
            continue
        profile = entry['profiles'][str(SIZE)]
        frames = []
        for layer, tag in (('back', 'b'), ('front', 'f')):
            sheets = {}
            for page in profile[layer]['pages']:
                data = json.load(open(os.path.join(PACK, page), encoding='utf-8'))
                image = Image.open(os.path.join(PACK, os.path.dirname(page), data['meta']['image'])).convert('RGBA')
                for key, frame in data['frames'].items():
                    f = frame['frame']
                    sheets[key] = image.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
            names = profile[layer]['frames']
            keep = list(range(0, len(names), 2))
            if keep[-1] != len(names) - 1:
                keep.append(len(names) - 1)
            for i, index in enumerate(keep):
                progress = i / (len(keep) - 1)
                back = layer == 'back'
                calm = (1 - progress) * (back and entry['from'] == 1)
                relief = (progress if entry['from'] == 1 else 1) * back
                frames.append((f"{entry['id']}-{tag}-{i:02d}", grade(sheets[names[index]], calm=calm, relief=relief)))
        w, h, size = pack(frames, os.path.join(SPRITES, 'multiplier-anim'), entry['id'])
        report.append((entry['id'], len(frames) // 2, w, h, size))
    return report


if __name__ == '__main__':
    w, h, size = statics()
    print(f'poses : {w} × {h}, {size // 1024} Ko')
    for row in upgrades():
        print('{} : {} images/calque, {} × {}, {} Ko'.format(row[0], row[1], row[2], row[3], row[4] // 1024))
