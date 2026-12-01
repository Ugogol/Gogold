"""Hit du Super Wild de BITE BLOOM — séquence runtime depuis la livraison.

Source : `source-assets/bite-bloom/symbols/super-wild-hit-v2/` (« anim-bigwild »,
GoGold Atlas Studio : 49 images 288 × 256 à 25 i/s, 1,96 s, palette 256
couleurs). Écrit un clip au format de `tooling/assets/pack-frame-animation.py`
dans `<clip>` :

1. Real-ESRGAN ×4 (`realesrgan-x4plus`) puis Lanczos à ×1,25 (`FACTOR`) :
   palette 256 couleurs lissée, dessin de 288 px de haut ; l'alpha agrandi n'est jamais plus opaque
   que l'alpha d'origine ;
2. cadence DOUBLÉE (25 → 50 i/s) par interpolation de mouvement RIFE
   (`rife-v4.6`) : à 25 i/s, les feuilles sautaient d'une image à l'autre et
   le fondu du lecteur les dédoublait. RIFE ignore l'alpha : chaque image est
   interpolée sur fond NOIR et sur fond BLANC, l'alpha se déduit de l'écart
   (blanc − noir = 1 − alpha) et la couleur du fond noir ;
3. ancrage = centre du dessin de l'image 0 (la pose de repos, identique au
   visuel fixe) : le passage du fixe au hit se fait sans saut.

Aucun trou comblé (contrairement à l'ancien pack, ouvert derrière le corps) :
les espaces qui se ferment entre les feuilles et le chapeau se remplissaient
d'un fond sombre qui clignotait.

    python -I apps/bite-bloom/rig/super_wild_hit.py <realesrgan-ncnn-vulkan.exe> <rife-ncnn-vulkan.exe> <clip>
    python tooling/assets/pack-frame-animation.py --clip hit=<clip>/hit.animation.json \
        --out apps/bite-bloom/static/assets/sprites/super-wild-hit --prefix superwildhit

Affiche le `canvas` à reporter dans `SUPER_WILD_HIT` (côté du visuel fixe dans
le repère des images du hit).
"""

import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))
SOURCE = os.path.join(REPO, 'source-assets', 'bite-bloom', 'symbols', 'super-wild-hit-v2')
STATIC = os.path.join(REPO, 'apps', 'bite-bloom', 'static', 'assets', 'sprites', 'ui', 'super-wild.webp')
#: ×1,25 : le dessin fait 288 px de haut, plus que sa taille d'affichage maximale
#: (Retina, zoom de gain compris) ; ×1,5 coûtait 64 Mo décodés contre 45.
FACTOR = 1.25
#: Images produites par image livrée (RIFE) : 2 → 50 i/s.
INTERPOLATE = 2
#: Marge entre les images de la planche passée à Real-ESRGAN (le filtre déborde).
GAP = 16


def bbox(image):
    ys, xs = np.where(np.asarray(image)[..., 3] > 40)
    return xs.min(), xs.max(), ys.min(), ys.max()


def interpolate(frames, rife):
    """Images intermédiaires RIFE, alpha compris (fond noir / fond blanc).

    `n` images livrées → `(n − 1) × INTERPOLATE + 1` : la première et la
    dernière restent les images livrées."""
    target = (len(frames) - 1) * INTERPOLATE + 1
    # `rife-ncnn-vulkan -n N` place l'image i à l'instant i × n / N : seul
    # N = n × INTERPOLATE tombe sur des fractions exactes (0,5 ; 1 ; 1,5…). Avec
    # N = `target`, le pas valait 49/97 ≈ 0,505 et dérivait : les images
    # intercalées glissaient vers la suivante jusqu'à la doubler en fin de clip
    # — le hit avançait par à-coups (mesuré sur un carré en mouvement
    # uniforme). On demande n × INTERPOLATE, puis on garde les `target` premières
    # (les suivantes tiennent la dernière image).
    planes = {}
    with tempfile.TemporaryDirectory() as tmp:
        for name, colour in (('black', (0, 0, 0)), ('white', (255, 255, 255))):
            src, dst = os.path.join(tmp, name), os.path.join(tmp, name + '-out')
            os.makedirs(src)
            os.makedirs(dst)
            for i, frame in enumerate(frames):
                flat = Image.new('RGBA', frame.size, colour + (255,))
                flat.alpha_composite(frame)
                flat.convert('RGB').save(os.path.join(src, f'{i:04d}.png'))
            subprocess.run([rife, '-i', src, '-o', dst, '-m', os.path.join(os.path.dirname(rife), 'rife-v4.6'),
                            '-n', str(len(frames) * INTERPOLATE)],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            names = sorted(os.listdir(dst))[:target]
            assert len(names) == target, (len(names), target)
            planes[name] = [np.asarray(Image.open(os.path.join(dst, n)).convert('RGB')).astype(np.float32) for n in names]
    smooth = []
    for black, white in zip(planes['black'], planes['white']):
        alpha = np.clip(1 - (white - black).mean(2) / 255, 0, 1)
        rgb = np.where(alpha[..., None] > 1e-3, black / np.maximum(alpha[..., None], 1e-3), 0)
        smooth.append(Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).round().astype(np.uint8), 'RGBA'))
    # Images livrées gardées telles quelles (RIFE les réencode sur fond plein).
    for i, frame in enumerate(frames):
        smooth[i * INTERPOLATE] = frame
    return smooth


def main():
    exe, rife, clip = sys.argv[1], sys.argv[2], sys.argv[3]
    timing = json.load(open(os.path.join(SOURCE, 'anim-bigwild.animation.json'), encoding='utf-8'))
    atlas = json.load(open(os.path.join(SOURCE, timing['atlas']), encoding='utf-8'))
    page = Image.open(os.path.join(SOURCE, timing['image'])).convert('RGBA')
    assert len({f['duration'] for f in timing['frames']}) == 1, 'durées inégales : cadence fixe impossible'

    frames = []
    for entry in timing['frames']:
        r = atlas['frames'][entry['name']]['frame']
        frames.append(page.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h'])))
    w, h = frames[0].size
    cols = 7
    rows = -(-len(frames) // cols)
    sheet = Image.new('RGBA', (cols * (w + GAP) + GAP, rows * (h + GAP) + GAP))
    for i, frame in enumerate(frames):
        sheet.paste(frame, (GAP + (i % cols) * (w + GAP), GAP + (i // cols) * (h + GAP)))

    with tempfile.TemporaryDirectory() as tmp:
        src, x4 = os.path.join(tmp, 'in.png'), os.path.join(tmp, 'x4.png')
        sheet.save(src)
        subprocess.run([exe, '-i', src, '-o', x4, '-n', 'realesrgan-x4plus', '-s', '4'],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        up = Image.open(x4).convert('RGBA')
    fw, fh = round(w * FACTOR), round(h * FACTOR)
    bigs = []
    for i, frame in enumerate(frames):
        x0, y0 = GAP + (i % cols) * (w + GAP), GAP + (i // cols) * (h + GAP)
        big = up.resize((fw, fh), Image.LANCZOS, box=(x0 * 4, y0 * 4, (x0 + w) * 4, (y0 + h) * 4))
        alpha = np.minimum(np.asarray(big.getchannel('A')), np.asarray(frame.getchannel('A').resize((fw, fh), Image.LANCZOS)))
        big.putalpha(Image.fromarray(alpha))
        bigs.append(big)
    smooth = interpolate(bigs, rife)

    os.makedirs(clip, exist_ok=True)
    rows = -(-len(smooth) // cols)
    out = Image.new('RGBA', (cols * fw, rows * fh))
    rects, manifest_frames = {}, []
    for i, big in enumerate(smooth):
        x, y = (i % cols) * fw, (i // cols) * fh
        out.paste(big, (x, y))
        key = f'f{i:03d}'
        rects[key] = {'frame': {'x': x, 'y': y, 'w': fw, 'h': fh}}
        manifest_frames.append({'atlas': 0, 'texture': key})
    out.save(os.path.join(clip, 'clip.png'))
    json.dump({'frames': rects}, open(os.path.join(clip, 'clip.json'), 'w'))

    rest = out.crop((0, 0, fw, fh))
    l, r, t, b = bbox(rest)
    sl, sr, st, sb = bbox(Image.open(STATIC).convert('RGBA'))
    json.dump(
        {
            'atlases': [{'json': 'clip.json', 'image': 'clip.png'}],
            'frames': manifest_frames,
            'fps': INTERPOLATE * 1000 / timing['frames'][0]['duration'],
            'loop': False,
            'anchor': {'x': (l + r) / 2 / fw, 'y': (t + b) / 2 / fh},
            'frameSize': {'w': fw, 'h': fh},
        },
        open(os.path.join(clip, 'hit.animation.json'), 'w'),
    )
    canvas = 384 * (b - t) / (sb - st)
    print(f'{len(smooth)} images {fw} × {fh} à {INTERPOLATE * 1000 / timing["frames"][0]["duration"]:g} i/s')
    print(f'canvas = {canvas:.1f} (largeur : {384 * (r - l) / (sr - sl):.1f})')


if __name__ == '__main__':
    main()
