"""Fleur du compteur de charge de BITE BLOOM — Spine 4.2 depuis le rig livré.

Source : `source-assets/bite-bloom/charge-flower-v5/delivered/` (« Floraison /
rig v5 ») : 7 pièces PNG, `rig.json` (8 os, ordre des slots), `parts.json`
(tailles et pivots), `open-60fps.json` (145 poses, 2,4 s) et le lecteur de
référence `flower-rig.mjs`. Ce n'est PAS un projet Spine : un format maison
(SVG, axe Y vers le bas). On le traduit en squelette Spine, le format de tous
les rigs du jeu, que `pixi-svelte` lit déjà :

    static/assets/spines/charge-flower/charge-flower.{json,atlas,webp}

1. LA TRADUCTION EST EXACTE. Le lecteur pose chaque pièce par
   `translate(x y) rotate(a) scale(s·sx s·sy) skewX(flex × 0,28)` puis la
   décale de son pivot. En repère Spine (Y vers le haut), c'est un os à
   `(x, −y)`, rotation `−a`, `scaleX = s·sx`, et un cisaillement Y : l'axe Y
   de la pièce vaut `(−s·sx·tan k, s·sy)`, soit `shearY = atan2(s·sx·tan k,
   s·sy)` et `scaleY = hypot(s·sx·tan k, s·sy)`. Une région par pièce, centrée
   sur son pivot.
2. ORIGINE = point d'accroche (`HANG`) : la pointe de la couronne, 4 unités
   sous son sommet comme l'ancien bourgeon. La couronne ne bouge pas pendant
   l'ouverture : la fleur reste pendue à sa tige.
3. ANIMATIONS : `closed` (bouton fermé), `open` (les 145 poses livrées),
   `open_idle` (fleur ouverte, balancement des pétales du lecteur,
   `sin(0,7 t + phase) × 0,35°`, boucle d'une période), `close` (l'ouverture
   rejouée à l'envers, sans anticipation ni amorti, en `CLOSE_SECONDS`).
   Clés retirées quand l'interpolation les restitue (`simplify`, `TOLERANCE`).
   Le squelette pose la FERMÉE en setup : les timelines Spine sont relatives
   au setup.
4. TEXTURE : les PNG sources (pas l'atlas livré, déjà réduit) ×`TEXTURE_SCALE`
   puis rangés sur une page (`pack` de `tooling/assets/prepare-spine.py`). La
   fleur s'affiche petite (toile de 512 ≈ 200 px à l'écran) : les sources sont
   ~10 fois trop définies, l'atlas livré pèse 16 Mio décodés.

    python -I apps/bite-bloom/rig/charge_flower.py
"""

import json
import math
import os
import runpy

from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))
SOURCE = os.path.join(REPO, 'source-assets', 'bite-bloom', 'charge-flower-v5', 'delivered')
OUT = os.path.join(REPO, 'apps', 'bite-bloom', 'static', 'assets', 'spines', 'charge-flower')
NAME = 'charge-flower'
#: Point d'accroche dans la toile 512 du rig : centre, 4 unités sous la pointe de la couronne (y 60).
HANG = (256, 64)
#: Pixel source → page. 0,4 garde ~1 pixel de texture par pixel d'écran à 4K.
TEXTURE_SCALE = 0.4
#: Écart toléré par clé retirée (unités de la toile 512, degrés, facteurs).
TOLERANCE = {'rotate': 0.05, 'translate': 0.05, 'scale': 0.0005, 'shear': 0.05}
#: Balancement du lecteur (`flower-rig.mjs`), pétales seulement.
SWAY = {'speed': 0.7, 'amplitude': 0.35, 'phase': {'left': 0.0, 'right': 1.4}}
IDLE_FPS = 30
#: Fermeture : l'ouverture rejouée à l'envers entre ces instants (fraction), sur cette durée.
CLOSE_RANGE = (0.14, 0.9)
CLOSE_SECONDS = 0.5

SPINE_TOOLS = runpy.run_path(os.path.join(REPO, 'tooling', 'assets', 'merge-spine-packs.py'), run_name='lib')
PACK = runpy.run_path(os.path.join(REPO, 'tooling', 'assets', 'prepare-spine.py'), run_name='lib')['pack']


def bone_pose(b):
    """Pose d'une pièce du lecteur → valeurs d'os Spine (voir 1.)."""
    s1, s2 = b['scale'] * b['sx'], b['scale'] * b['sy']
    k = math.tan(math.radians(b['flex'] * 0.28))
    return {
        'x': b['x'] - HANG[0],
        'y': HANG[1] - b['y'],
        'rotation': -b['angle'],
        'scaleX': s1,
        'scaleY': math.hypot(s1 * k, s2),
        'shearY': math.degrees(math.atan2(s1 * k, s2)),
    }


def timelines(poses, setup):
    """Clés relatives au setup (rotation et cisaillement ajoutés, échelle multipliée), allégées."""
    keyed = {}
    for name, base in setup.items():
        frames = [(t, bone_pose(pose[name])) for t, pose in poses]
        line = {
            'rotate': [{'time': t, 'value': p['rotation'] - base['rotation']} for t, p in frames],
            'translate': [{'time': t, 'x': p['x'] - base['x'], 'y': p['y'] - base['y']} for t, p in frames],
            'scale': [{'time': t, 'x': p['scaleX'] / base['scaleX'], 'y': p['scaleY'] / base['scaleY']} for t, p in frames],
            'shear': [{'time': t, 'x': 0, 'y': p['shearY'] - base['shearY']} for t, p in frames],
        }
        for kind, keys in line.items():
            fields = ('value',) if kind == 'rotate' else ('x', 'y')
            default = 1 if kind == 'scale' else 0
            line[kind] = SPINE_TOOLS['simplify'](keys, lambda key: [key.get(f, default) for f in fields], TOLERANCE[kind])
        keyed[name] = line
    return keyed


def main():
    rig = json.load(open(os.path.join(SOURCE, 'rig.json'), encoding='utf-8'))
    parts = json.load(open(os.path.join(SOURCE, 'parts.json'), encoding='utf-8'))
    frames = json.load(open(os.path.join(SOURCE, 'open-60fps.json'), encoding='utf-8'))['frames']
    order = rig['order']
    # Toutes les pièces pendent de la racine `flower`, à l'origine de la toile.
    assert all(b['parent'] == 'flower' for b in rig['bones'] if b['name'] != 'flower'), 'hiérarchie inattendue'

    opened = [(f['time'], f['pose']) for f in frames]
    setup = {name: bone_pose(opened[0][1][name]) for name in order}
    last = opened[-1][1]

    # Balancement : la dernière pose livrée est l'instant 0 du balancement
    # (`idle = 0`) ; la boucle couvre une période exacte.
    period = 2 * math.pi / SWAY['speed']
    steps = round(period * IDLE_FPS)
    idle = []
    for i in range(steps + 1):
        t = period * i / steps
        pose = {}
        for name in order:
            b = dict(last[name])
            if 'closedAngle' in rig['attachments'][name]:
                phase = SWAY['phase']['left' if 'left' in name else 'right']
                b['angle'] = rig['attachments'][name]['openAngle'] + math.sin(t * SWAY['speed'] + phase) * SWAY['amplitude']
            pose[name] = b
        idle.append((t, pose))

    duration = frames[-1]['time']
    lo, hi = (round(v * duration * 60) for v in CLOSE_RANGE)
    picked = opened[lo:hi + 1][::-1]
    close = [(CLOSE_SECONDS * i / (len(picked) - 1), pose) for i, (_, pose) in enumerate(picked)]
    # La fermeture finit sur la pose fermée exacte.
    close[-1] = (CLOSE_SECONDS, opened[0][1])

    animations = {
        'closed': {'bones': {name: {'rotate': [{'time': 0, 'value': 0}]} for name in order[:1]}},
        'open': {'bones': timelines(opened, setup)},
        'open_idle': {'bones': timelines(idle, setup)},
        'close': {'bones': timelines(close, setup)},
    }

    # Texture : pièces sources réduites, rangées sur une page.
    os.makedirs(OUT, exist_ok=True)
    pieces = {}
    for name in order:
        img = Image.open(os.path.join(SOURCE, f'{name}.png')).convert('RGBA')
        assert img.size == (parts[name]['width'], parts[name]['height']), name
        pieces[name] = img.resize((round(img.width * TEXTURE_SCALE), round(img.height * TEXTURE_SCALE)), Image.LANCZOS)
    placed, (width, height) = PACK([pieces[name].size for name in order])
    sheet = Image.new('RGBA', (width, height))
    lines = [f'{NAME}.webp', f'size: {width}, {height}', 'format: RGBA8888', 'filter: Linear, Linear', 'repeat: none', 'pma: false']
    for i, name in enumerate(order):
        x, y = placed[i]
        sheet.paste(pieces[name], (x, y))
        lines += [name, f'  bounds: {x}, {y}, {pieces[name].width}, {pieces[name].height}', '  rotate: false', '  index: -1']
    sheet.save(os.path.join(OUT, f'{NAME}.webp'), 'WEBP', quality=90, method=6, alpha_quality=100)
    open(os.path.join(OUT, f'{NAME}.atlas'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')

    # Région centrée sur le pivot : son centre est à (w/2 − px, py − h/2) de l'os.
    attachments = {}
    for name in order:
        p = parts[name]
        attachments[name] = {name: {
            'x': p['width'] / 2 - p['pivot'][0],
            'y': p['pivot'][1] - p['height'] / 2,
            'width': p['width'],
            'height': p['height'],
        }}
    skeleton = {
        'skeleton': {'spine': '4.2.00', 'x': -HANG[0], 'y': HANG[1] - 512, 'width': 512, 'height': 512},
        'bones': [{'name': 'root'}] + [{'name': name, 'parent': 'root', **setup[name]} for name in order],
        'slots': [{'name': name, 'bone': name, 'attachment': name} for name in order],
        'skins': [{'name': 'default', 'attachments': attachments}],
        'animations': animations,
    }
    path = os.path.join(OUT, f'{NAME}.json')
    json.dump(SPINE_TOOLS['rounder'](4)(skeleton), open(path, 'w', encoding='utf-8'), separators=(',', ':'))
    print(f'page {width} × {height} ({width * height * 4 / 2 ** 20:.1f} Mio décodés, '
          f'{os.path.getsize(os.path.join(OUT, NAME + ".webp")) // 1024} Ko), JSON {os.path.getsize(path) // 1024} Ko')


if __name__ == '__main__':
    main()
