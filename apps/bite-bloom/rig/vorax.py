"""Vorax de BITE BLOOM — JSON runtime allégé depuis la livraison Spine.

Source : `source-assets/bite-bloom/vorax-spine-v5/delivered/` (« V2 : cou
corrigé pendant la mastication », LISEZ-MOI, `validation-cou.json`). Spine
4.2, 8 os, 8 slots ; atlas et page identiques à la livraison v4. Le runtime
garde l'atlas tel quel et la page v4 réencodée WebP q90 : seul le JSON est
produit ici.

    static/assets/spines/vorax/vorax.json

1. Les maillages du setup (`skins`) ne sont PAS touchés : leurs poids et leurs
   coordonnées de texture sont repris au chiffre près.
2. Animations seulement : clés interpolables retirées (`simplify` de
   `tooling/assets/merge-spine-packs.py`, écart borné par `TOLERANCE`, en
   unités du squelette et en degrés), déformations compactées (sommets nuls
   non écrits), nombres arrondis (`DECIMALS`). Le croc (`video_rebuild`) est
   échantillonné à 120 i/s : ses rotations de tête et sa vrille passent de
   727 clés à quelques dizaines.
3. REPOS AMPLIFIÉ (`IDLE_GAIN`) : l'idle livré tourne de moins de 1° et se
   déplace d'une unité — sur un personnage de 440 unités, il paraissait figé.
   Rotations et translations des os des boucles de repos (`IDLE`) sont
   multipliées ; le croc n'est pas touché.
4. Le squelette s'affiche à ~2 px par unité au plus (4K) : 0,1 unité vaut
   0,2 px d'écran.

    python -I apps/bite-bloom/rig/vorax.py
"""

import json
import os
import runpy

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))
SOURCE = os.path.join(REPO, 'source-assets', 'bite-bloom', 'vorax-spine-v5', 'delivered', 'vorax.json')
OUT = os.path.join(REPO, 'apps', 'bite-bloom', 'static', 'assets', 'spines', 'vorax', 'vorax.json')
#: Écart toléré par clé retirée (degrés, unités du squelette, unités par sommet).
TOLERANCE = {'rotate': 0.005, 'translate': 0.02, 'deform': 0.1}
#: Décimales des déformations, puis du reste des animations (les temps restent à 6).
DECIMALS = {'deform': 2, 'other': 3}
#: Boucles de repos et facteur appliqué à leurs rotations et translations d'os.
IDLE = ('idle', 'idle_curieux', 'breathe')
IDLE_GAIN = 3.5

SPINE_TOOLS = runpy.run_path(os.path.join(REPO, 'tooling', 'assets', 'merge-spine-packs.py'), run_name='lib')


def lighten(animation):
    for skin in animation.get('attachments', {}).values():
        for slot in skin.values():
            for attachment in slot.values():
                keys = attachment['deform']
                size = max(k.get('offset', 0) + len(k.get('vertices', [])) for k in keys)
                kept = SPINE_TOOLS['simplify'](keys, lambda k: SPINE_TOOLS['expand'](k, size), TOLERANCE['deform'])
                attachment['deform'] = [SPINE_TOOLS['compact_deform'](k, DECIMALS['deform']) for k in kept]
    for bone in animation.get('bones', {}).values():
        for kind, keys in bone.items():
            fields = ('value',) if kind == 'rotate' else ('x', 'y')
            default = 1 if kind == 'scale' else 0
            bone[kind] = SPINE_TOOLS['simplify'](keys, lambda k: [k.get(f, default) for f in fields], TOLERANCE.get(kind, 0))
    return SPINE_TOOLS['rounder'](DECIMALS['other'])(animation)


def amplify(animation, gain):
    for bone in animation.get('bones', {}).values():
        for kind in ('rotate', 'translate'):
            for key in bone.get(kind, []):
                for field in ('value', 'x', 'y'):
                    if field in key:
                        key[field] *= gain
                # Poignées de Bézier : (temps, valeur) alternés, seules les valeurs suivent.
                if isinstance(key.get('curve'), list):
                    key['curve'] = [v * gain if i % 2 else v for i, v in enumerate(key['curve'])]


def main():
    data = json.load(open(SOURCE, encoding='utf-8'))
    for name in IDLE:
        amplify(data['animations'][name], IDLE_GAIN)
    # Chemin des images de l'éditeur : inutile au runtime (il lit l'atlas).
    data['skeleton'].pop('images', None)
    data['animations'] = {name: lighten(animation) for name, animation in data['animations'].items()}
    json.dump(data, open(OUT, 'w', encoding='utf-8'), separators=(',', ':'))
    print(f'JSON {os.path.getsize(SOURCE) // 1024} -> {os.path.getsize(OUT) // 1024} Ko')


if __name__ == '__main__':
    main()
