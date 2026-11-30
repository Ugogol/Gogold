"""Décors animés jour / nuit de BITE BLOOM — runtime depuis la livraison Spine.

Entrée : `source-assets/bite-bloom/spine-world-<version>/delivered/` (livraison
« Décors, corbeau et ver », Spine 4.2). On prend la SCÈNE COMPLÈTE de chaque
ambiance — `04_Scene_Complete_{Jour,Nuit}/scene-{day,night}.{json,atlas,png}` :
décor, nuage, feuilles, corbeau et ver dans un seul rig, une seule page 2048².
Écrit, à côté de la livraison, `split/` (étape intermédiaire conservée), puis :

    static/assets/spines/world/world-{day,night}.{json,atlas,webp}
    static/assets/sprites/background/world-{day,night}-card.webp

1. l'animation livrée `loop` (36 s) est SCINDÉE en trois, jouées sur trois
   pistes : `sky` (36 s, le nuage seul), `life` (12 s : corbeau, feuilles,
   étoiles, pollen) et `worm` (`WORM_LOOP`, le ver). Le corbeau, le ver et
   les feuilles ont un cycle de 12 s que la livraison recopie trois fois pour
   suivre le nuage : le script VÉRIFIE que chaque timeline se répète à
   l'identique (temps des poignées de courbe compris) avant de n'en garder
   qu'un cycle. Seule la dernière clé (t = 36, valeur tenue avant le
   bouclage) est écartée ; le cycle repart de sa valeur de départ, comme la
   livraison à 12 et 24 s ;
2. LE VER passe 4 fois moins souvent et rampe 2 fois moins vite (demande
   joueur : il passait trop souvent, trop vite). Son cycle livré : sortie de
   la faille et montée sur la pierre (0 → ~2,9 s), REPTATION sur la pierre
   plate (`CRAWL`), descente dans l'autre faille (→ 10,8 s), caché ensuite.
   Seule la reptation est ralentie (`CRAWL_SLOWDOWN`), avec un passage en
   douceur à chaque bout (`CRAWL_RAMP`) : un changement sec de vitesse se
   verrait. Tout le ver suit la même horloge, la vague de son corps aussi ;
   les yeux gardent leur clignement à vitesse normale (`GESTURE`). Il reste
   ensuite caché jusqu'à `WORM_LOOP` ;
3. clés retirées quand l'interpolation de leurs voisines les restitue
   (`lighten`, écarts `TOLERANCE` bien sous le pixel) : le ver est livré
   échantillonné à 60 images/s, 721 clés par timeline, les feuilles, étoiles
   et pollen en courbes presque droites toutes les 0,125 s ;
4. chaque région ×1,5 (Real-ESRGAN, `upscale_page` de
   `tooling/assets/prepare-spine.py`), rangées sur la plus petite page
   possible : le décor couvre tout l'écran et n'existe pas en plus grand ;
   la page livrée est à moitié vide ;
5. JSON compacté : 3 décimales, 6 pour `time` et `uvs` (`rounder` de
   `tooling/assets/merge-spine-packs.py`) ;
6. vignettes 1000 px du menu d'achat : région `landscape` (la peinture seule).

    python -I apps/bite-bloom/rig/world.py <version> <realesrgan-ncnn-vulkan.exe>
"""

import json
import math
import os
import runpy
import shutil
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))
ASSETS = os.path.join(REPO, 'apps', 'bite-bloom', 'static', 'assets')
WORLDS = {'Jour': 'day', 'Nuit': 'night'}
FACTOR = 1.5
CARD_WIDTH = 1000
PERIOD = 12.0
LOOP = 36.0
SKY_BONES = ('cloud_high',)
WORM_OWNERS = ('crawl_', 'peristaltic_body')
WORM_LOOP = 48.0
CRAWL = (2.9, 7.7)
CRAWL_RAMP = 0.5
CRAWL_SLOWDOWN = 2.0
GESTURE = 0.3
#: Écart toléré par clé retirée, en unités du squelette (1 unité ≈ 1 px du décor 1672).
TOLERANCE = {'translate': 0.05, 'rotate': 0.05, 'scale': 0.0005, 'alpha': 0.002}
EPS = 1e-4
SPINE_TOOLS = runpy.run_path(os.path.join(REPO, 'tooling', 'assets', 'merge-spine-packs.py'), run_name='lib')


def shifted(key, shift):
    """Copie de la clé, ramenée de `shift` secondes (temps des poignées de courbe compris)."""
    out = dict(key)
    out['time'] = round(key.get('time', 0.0) - shift, 6)
    if isinstance(key.get('curve'), list):
        out['curve'] = [round(v - shift, 8) if i % 2 == 0 else v for i, v in enumerate(key['curve'])]
    return out


def same(a, b, tol=1e-3):
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) <= tol
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(same(x, y, tol) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(same(a[k], b[k], tol) for k in a)
    return a == b


def one_cycle(keys, label):
    """Les clés du premier cycle de 12 s, après vérification des deux suivants."""
    first = [k for k in keys if k.get('time', 0.0) <= PERIOD + EPS]
    assert abs(first[-1].get('time', 0.0) - PERIOD) < EPS, f'{label} : pas de clé à {PERIOD} s'
    for cycle in (1, 2):
        lo, hi = cycle * PERIOD - EPS, (cycle + 1) * PERIOD + EPS
        later = [shifted(k, cycle * PERIOD) for k in keys if lo <= k.get('time', 0.0) <= hi]
        assert len(later) == len(first), f'{label} : cycle {cycle} de {len(later)} clés au lieu de {len(first)}'
        # La clé finale (t = 36) tient la valeur d'avant le bouclage : écartée.
        pairs = list(zip(first, later))[: -1 if cycle == 2 else None]
        for a, b in pairs:
            assert same(a, b), f'{label} : cycle {cycle} différent à {a.get("time")} s'
    return first


def crawl_clock(t):
    """Temps de la piste `worm` à l'instant `t` du cycle livré.

    Vitesse 1, puis 1 / `CRAWL_SLOWDOWN` pendant la reptation, atteinte en
    cosinus sur `CRAWL_RAMP` secondes à chaque bout. Intégrée à la
    milliseconde : c'est l'horloge qui ralentit, pas les clés.
    """
    a, b = CRAWL

    def stretch(u):
        edge = min(u - a, b - u)
        if edge <= 0:
            return 0.0
        ramp = 0.5 - 0.5 * math.cos(math.pi * edge / CRAWL_RAMP) if edge < CRAWL_RAMP else 1.0
        return (CRAWL_SLOWDOWN - 1) * ramp

    steps = int(t * 1000)
    return t + sum(stretch((i + 0.5) / 1000) for i in range(steps)) / 1000 + stretch(t) * (t - steps / 1000)


def worm_keys(section, name, keys):
    """Un cycle du ver réhorlogé (`crawl_clock`), allégé, caché jusqu'à `WORM_LOOP`."""
    assert all(not isinstance(k.get('curve'), list) for k in keys), f'{name} : courbe non gérée'
    *body, last = keys
    assert abs(last.get('time', 0.0) - PERIOD) < EPS
    out = []
    for i, key in enumerate(body):
        gap = key.get('time', 0.0) - body[i - 1].get('time', 0.0) if i else None
        moved = dict(key)
        # Un geste bref (clignement, clés espacées de moins de `GESTURE`) garde
        # sa durée : seul son départ suit l'horloge. Les clés image par image
        # (1/60 s) suivent l'horloge.
        if gap is not None and 2 / 60 < gap < GESTURE:
            moved['time'] = round(out[-1]['time'] + gap, 6)
        else:
            moved['time'] = round(crawl_clock(key.get('time', 0.0)), 6)
        out.append(moved)
    # Les os tiennent leur dernière pose ; les slots portent la fin de boucle
    # (la livraison rallume le ver à t = 12 ; ici à `WORM_LOOP`, en `stepped`).
    if section == 'slots':
        out.append({**last, 'time': WORM_LOOP})
    return out


def lighten(name, keys):
    """Retire les clés que l'interpolation de leurs voisines restitue à `TOLERANCE` près.

    Les feuilles, étoiles et pollen sont livrés en courbes de Bézier toutes les
    0,125 s, presque droites : une courbe dont les poignées sont aux tiers du
    temps et à moins de la tolérance de la droite est rendue linéaire (la courbe
    reste dans l'enveloppe de ses poignées), puis `simplify` retire les clés.
    """
    if name not in TOLERANCE:
        return keys
    tolerance = TOLERANCE[name]
    fields = ('value',) if name in ('rotate', 'alpha') else ('x', 'y')
    default = 1 if name == 'scale' else 0
    values = lambda k: [k.get(f, default) for f in fields]
    out = [dict(k) for k in keys]
    for key, nxt in zip(out, out[1:]):
        curve = key.get('curve')
        if not isinstance(curve, list) or len(curve) != 4 * len(fields):
            continue
        t0, t1 = key['time'], nxt['time']
        straight = True
        for j, (a, b) in enumerate(zip(values(key), values(nxt))):
            for cx, cy, third in ((curve[4 * j], curve[4 * j + 1], 1 / 3), (curve[4 * j + 2], curve[4 * j + 3], 2 / 3)):
                straight &= abs(cx - (t0 + (t1 - t0) * third)) <= 1e-4 and abs(cy - (a + (b - a) * third)) <= tolerance
        if straight:
            del key['curve']
    return SPINE_TOOLS['simplify'](out, values, tolerance)


def split(animation):
    """`loop` (36 s) → `sky` (nuage, 36 s) + `life` (12 s) + `worm` (le ver, `WORM_LOOP`)."""
    tracks = {'sky': {}, 'life': {}, 'worm': {}}
    for section, owners in animation.items():
        for owner, timelines in owners.items():
            for name, keys in timelines.items():
                end = max(k.get('time', 0.0) for k in keys)
                assert abs(end - LOOP) < EPS, f'{section}/{owner}/{name} : finit à {end} s'
                if section == 'bones' and owner in SKY_BONES:
                    track, cut = 'sky', keys
                elif owner.startswith(WORM_OWNERS):
                    track = 'worm'
                    cut = worm_keys(section, name, one_cycle(keys, f'{section}/{owner}/{name}'))
                else:
                    track, cut = 'life', one_cycle(keys, f'{section}/{owner}/{name}')
                tracks[track].setdefault(section, {}).setdefault(owner, {})[name] = lighten(name, cut)
    assert tracks['sky'] and tracks['worm'], 'nuage ou ver introuvable'
    return tracks


WORM_SLOTS = ('peristaltic_body', 'crawl_face', 'crawl_eye0', 'crawl_eye1')


def drop_worm(skeleton):
    """Ver RETIRÉ à la demande (2026-11) : piste `worm` supprimée et pièces du
    ver sans attachement au setup (sinon il resterait figé dans le décor).
    Pierres et feuille de premier plan de la faille restent. Les os du ver
    restent : sans pièce, ils ne dessinent rien."""
    skeleton['animations'].pop('worm', None)
    for slot in skeleton['slots']:
        if slot['name'] in WORM_SLOTS:
            slot.pop('attachment', None)
    return skeleton


def main():
    version, esrgan = sys.argv[1], sys.argv[2]
    base = os.path.join(REPO, 'source-assets', 'bite-bloom', f'spine-world-{version}')
    rounder = SPINE_TOOLS['rounder'](3)
    upscale_page = runpy.run_path(os.path.join(REPO, 'tooling', 'assets', 'prepare-spine.py'), run_name='lib')['upscale_page']
    out = os.path.join(ASSETS, 'spines', 'world')
    os.makedirs(out, exist_ok=True)

    for folder, name in WORLDS.items():
        delivered = os.path.join(base, 'delivered', f'04_Scene_Complete_{folder}')
        stem = f'world-{name}'
        work = os.path.join(base, 'split', name)
        os.makedirs(work, exist_ok=True)

        skeleton = json.load(open(os.path.join(delivered, f'scene-{name}.json'), encoding='utf-8'))
        assert list(skeleton['animations']) == ['loop'], skeleton['animations'].keys()
        skeleton['animations'] = split(skeleton['animations']['loop'])
        drop_worm(skeleton)
        skeleton['skeleton'].pop('images', None)
        json.dump(skeleton, open(os.path.join(work, f'{stem}.json'), 'w', encoding='utf-8'), separators=(',', ':'))
        path = os.path.join(out, f'{stem}.json')
        json.dump(rounder(skeleton), open(path, 'w', encoding='utf-8'), separators=(',', ':'))

        atlas = open(os.path.join(delivered, f'scene-{name}.atlas'), encoding='utf-8').read().replace('\r\n', '\n')
        page = atlas.strip().split('\n')[0].strip()
        shutil.copy2(os.path.join(delivered, page), os.path.join(work, page))
        text, size = upscale_page(work, page, atlas, FACTOR, esrgan, out, f'{stem}.webp')
        open(os.path.join(out, f'{stem}.atlas'), 'w', encoding='utf-8', newline='\n').write(text)

        sheet = Image.open(os.path.join(out, f'{stem}.webp')).convert('RGBA')
        line = text.split('landscape\n', 1)[1].split('\n', 1)[0]
        x, y, w, h = (int(v) for v in line.split(':', 1)[1].split(','))
        card = sheet.crop((x, y, x + w, y + h)).convert('RGB')
        card = card.resize((CARD_WIDTH, round(h * CARD_WIDTH / w)), Image.LANCZOS)
        card.save(os.path.join(ASSETS, 'sprites', 'background', f'world-{name}-card.webp'), 'WEBP', quality=88, method=6)
        source = os.path.getsize(os.path.join(delivered, f'scene-{name}.json'))
        print(f'{name} : page {size[0]} × {size[1]}, {os.path.getsize(os.path.join(out, f"{stem}.webp")) // 1024} Ko ; '
              f'JSON {source // 1024} -> {os.path.getsize(path) // 1024} Ko')


if __name__ == '__main__':
    main()
