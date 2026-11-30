"""Reflet du logo BITE BLOOM — remplace la piste `sheen` du Spine livré.

Livré : le reflet traversait en 12 s (1,7 → 13,7 s sur une boucle de 16 s), sur
une course deux fois plus large que les lettres : il n'était sur le mot que la
moitié du temps, lentement, et paraissait n'en couvrir qu'une partie. Ici : un
passage RAPIDE (`PASS` s) d'un bord à l'autre du mot, deux fois par boucle.
Tout le reste de l'animation (`bloom`, pétales et feuilles) est celui de
l'artiste. Écrit le runtime :

    python -I apps/bite-bloom/rig/logo_sheen.py

Repère du squelette : Y vers le haut. Le reflet est une bande de 128 × 850 sur
l'os `sheen` (x −560, incliné de −13,5°), découpée aux lettres (`letter_clip`,
x ±268,5) et additive : hors des lettres, il est invisible.
"""

import json
import math
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))
SRC = os.path.join(REPO, 'source-assets', 'bite-bloom', 'logo-spine-v1', 'delivered', 'logo.json')
OUT = os.path.join(REPO, 'apps', 'bite-bloom', 'static', 'assets', 'spines', 'logo', 'logo.json')

#: Débuts des passages (s) dans la boucle de 16 s, durée d'un passage (s).
STARTS = (2.5, 10.5)
PASS = 1.1
#: Opacité du reflet pendant un passage (livré : 0,48 au plus).
ALPHA = 0.5

BONE_X = -560
LETTERS_HALF = 268.5
LETTERS_HALF_HEIGHT = 214
BAND_HALF = 64
TILT = math.radians(13.5)


def course():
    """Translations de l'os où la bande est ENTIÈREMENT hors des lettres, à gauche puis à droite."""
    reach = BAND_HALF / math.cos(TILT) + LETTERS_HALF_HEIGHT * math.tan(TILT) + 12
    return -LETTERS_HALF - reach - BONE_X, LETTERS_HALF + reach - BONE_X


def ease(t0, t1, v0, v1):
    """Courbe de Bézier Spine 4.2 « ease-in-out » pour un canal x puis y (y immobile)."""
    dt = t1 - t0
    return [t0 + 0.42 * dt, v0, t0 + 0.58 * dt, v1, t0 + 0.42 * dt, 0, t0 + 0.58 * dt, 0]


def sheen_tracks():
    left, right = course()
    translate = [{'time': 0, 'x': left, 'y': 0, 'curve': 'stepped'}]
    alpha = [{'time': 0, 'value': 0, 'curve': 'stepped'}]
    for start in STARTS:
        end = start + PASS
        translate.append({'time': start, 'x': left, 'y': 0, 'curve': ease(start, end, left, right)})
        translate.append({'time': end, 'x': right, 'y': 0, 'curve': 'stepped'})
        alpha.append({'time': start, 'value': ALPHA, 'curve': 'stepped'})
        alpha.append({'time': end, 'value': 0, 'curve': 'stepped'})
    return translate, alpha


PRECISE = ('time', 'uvs', 'curve')


def compact(node, key=None):
    if isinstance(node, float):
        return round(node, 6 if key in PRECISE else 3)
    if isinstance(node, list):
        return [compact(v, key) for v in node]
    if isinstance(node, dict):
        return {k: compact(v, k) for k, v in node.items()}
    return node


def main():
    data = json.load(open(SRC, encoding='utf-8'))
    data['skeleton'].pop('images', None)
    animation = data['animations']['bloom']
    translate, alpha = sheen_tracks()
    animation['bones']['sheen'] = {'translate': translate}
    animation['slots']['sheen'] = {'alpha': alpha}
    with open(OUT, 'w', encoding='utf-8') as out:
        json.dump(compact(data), out, separators=(',', ':'))
    print(OUT, os.path.getsize(OUT), 'course', [round(v, 1) for v in course()])


if __name__ == '__main__':
    main()
