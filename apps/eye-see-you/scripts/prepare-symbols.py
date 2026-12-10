#!/usr/bin/env python3
"""EYE SEE YOU — prépare les symboles et le plateau livrés pour le runtime.

En LECTURE SEULE sur les livraisons archivées (`source-assets/eye-see-you/`).
Chaque Spine passe par `tooling/assets/prepare-spine.py` (page réduite en WebP,
atlas réécrit, JSON compacté) après avoir été renommé d'après son identifiant
Math. Produit :

  spines/symbols/<id>/<id>.{json,atlas,webp}   un Spine par symbole : geste livré
                                                (joué au gain) + `idle` dérivé
  sprites/symbols/<id>.webp                     pose fixe (master statique), pour
                                                le défilement des rouleaux
  sprites/symbols/<id>-glow.webp                lueur de gain (silhouette floutée)
  sprites/paytable/<ID>.webp                    vignette de la table de gains
  spines/board/plateau.{json,atlas,webp}        cadre animé du plateau
  spines/cellFx/cellFx.{json,atlas,webp}        effets de case (DA v2) : skins
                                                `scission`, `seal`, `chevron`,
                                                `multiplierBadge`

Wild et Scatter viennent de la livraison DA v2 (`delivery-v2/03 - Symboles/`) :
mêmes images et même `loop` que la première livraison, plus leurs clips
(`spawn`, `incrust`, `idleIncrust`, `revive`, `release` ; `land`,
`anticipation`, `trigger`) et des pages en plus. Chaque page garde son nom
livré (règle de la livraison : pas d'alias de page). Un SLOT VIDE
`multiplierSlot`, posé sur l'os livré du même nom, est ajouté au Wild : le jeu
y accroche le badge (`SpineSlot` de pixi-svelte), qui suit ainsi l'os pendant
`incrust` et `release`. Aucune image ni animation n'est modifiée.

`cellFx` (une case = 1024 unités, comme les symboles) : même réduction.

Densité : les symboles sont peints dans une case de 1024 unités affichée sur une
case de 120 unités du jeu. SYMBOL_SCALE ramène leurs pages à 320 px par case,
soit ~2,7 px par unité : la densité du fond et des yeux (2 px par unité), avec
de la marge pour le grossissement du gain. Le plateau est déjà livré à 2 px par
unité : page gardée à l'échelle 1.

    python apps/eye-see-you/scripts/prepare-symbols.py
"""

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parent.parent
ROOT = APP.parent.parent
SOURCE = ROOT / 'source-assets' / 'eye-see-you'
ASSETS = APP / 'static' / 'assets'
PREPARE = ROOT / 'tooling' / 'assets' / 'prepare-spine.py'

SYMBOL_SCALE = 0.3125  # 1024 → 320 px par case
SPRITE_SIZE = 320
PAYTABLE_SIZE = 128

LOWS = SOURCE / 'symbols' / 'EYE_SEE_YOU_Alchimie_Nocturne_Lows_Spine42'
HIGHS = SOURCE / 'symbols' / 'EYE_SEE_YOU_Alchimie_Nocturne_Highs_Spine42'
# identifiant Math → (dossier spine/ livré, nom de base livré, master statique)
SYMBOLS = {
    'H1': (HIGHS / 'H1_lanterne_porte_ouverte', 'lanterne_porte_ouverte', 'Lanterne_Porte_Ouverte_1024.png'),
    'H2': (HIGHS / 'H2_h2_chaudron', 'h2_chaudron', 'h2_chaudron_1024.png'),
    'H3': (HIGHS / 'H3_h3_cloche', 'h3_cloche', 'h3_cloche_1024.png'),
    'H4': (HIGHS / 'H4_h4_potion', 'h4_potion', 'h4_potion_1024.png'),
    'L1': (LOWS / 'L1_champignon', 'champignon', 'champignon_1024.png'),
    'L2': (LOWS / 'L2_cire', 'cire', 'cire_1024.png'),
    'L3': (LOWS / 'L3_mortier', 'mortier', 'mortier_1024.png'),
    'L4': (LOWS / 'L4_fiole', 'fiole', 'fiole_1024.png'),
}
# Livraison DA v2 : JSON, atlas, pages et master au même niveau.
DELIVERY = SOURCE / 'delivery-v2'
SYMBOLS_V2 = {
    'W': (DELIVERY / '03 - Symboles' / 'WILD - Médaillon (spawn et incrust)', 'Wild_Medaillon',
          'Wild_Medaillon_Master_1024.png'),
    'S': (DELIVERY / '03 - Symboles' / 'FS - Grimoire Scatter (repos fixe)', 'Scatter_FS_Grimoire',
          'Scatter_FS_Grimoire_Master_1024.png'),
}
CELL_FX = DELIVERY / '05 - Gains, pouvoirs et VFX' / 'Cases - Multiplicateurs et pouvoirs'
BOARD = SOURCE / 'board' / 'EYE_SEE_YOU_Plateau'
BADGE_SLOT = 'multiplierSlot'


def stage(spine_dir: Path, base: str, name: str, tmp: Path) -> Path:
    """Copie le pack livré sous le nom `name` (JSON et atlas renommés).

    Une page unique est renommée `name` comme le pack ; plusieurs pages gardent
    leur nom livré (l'atlas les nomme toutes)."""
    out = tmp / name
    out.mkdir()
    atlas = (spine_dir / f'{base}.atlas').read_text(encoding='utf-8').replace('\r\n', '\n')
    pages = [block.split('\n')[0].strip() for block in atlas.strip().split('\n\n')]
    shutil.copy2(spine_dir / f'{base}.json', out / f'{name}.json')
    if len(pages) == 1:
        shutil.copy2(spine_dir / pages[0], out / f'{name}.png')
        atlas = atlas.replace(pages[0], f'{name}.png', 1)
    else:
        for page in pages:
            shutil.copy2(spine_dir / page, out / page)
    (out / f'{name}.atlas').write_text(atlas, encoding='utf-8', newline='\n')
    return out


def add_badge_slot(out: Path, name: str) -> None:
    """Slot vide `multiplierSlot` sur l'os livré du même nom, en haut de l'ordre
    de dessin : le badge du multiplicateur s'y accroche (`SpineSlot`)."""
    path = out / f'{name}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    assert any(bone['name'] == BADGE_SLOT for bone in data['bones']), 'os multiplierSlot absent'
    if not any(slot['name'] == BADGE_SLOT for slot in data['slots']):
        data['slots'].append({'name': BADGE_SLOT, 'bone': BADGE_SLOT})
    path.write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')


def prepare(staged: Path, out: Path, scale: float) -> None:
    if out.exists():
        shutil.rmtree(out)
    subprocess.run([sys.executable, '-I', str(PREPARE), '--src', str(staged), '--out', str(out), '--scale', str(scale)],
                   check=True)


def compact_deforms(out: Path, name: str) -> None:
    """Sommets des déformations au dixième d'unité (prepare-spine garde le centième).

    Une unité du repère de 1024 vaut 0,31 px de page : un dixième d'unité est
    invisible, et ces clés pèsent l'essentiel du JSON (champignon 1,1 Mo).
    """
    path = out / f'{name}.json'
    data = json.loads(path.read_text(encoding='utf-8'))

    def tenth(value):
        value = round(value, 1)
        return int(value) if value == int(value) else value

    for animation in data.get('animations', {}).values():
        for slots in animation.get('attachments', {}).values():
            for attachments in slots.values():
                for timelines in attachments.values():
                    for key in timelines.get('deform', []):
                        if 'vertices' in key:
                            key['vertices'] = [tenth(v) for v in key['vertices']]
    path.write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')


# --- Repos `idle` ------------------------------------------------------------
#
# Le pack livre UNE animation par symbole : le geste complet, joué au gain. Le
# repos en est dérivé, sur le principe de `tooling/assets/premium-spine.py`
# (BITE BLOOM, après le retour Stake « symbols are static ») : une respiration
# lente vers la pose d'accent du geste, à une fraction de son amplitude, sans
# changement d'image. Étendu ici aux DÉFORMATIONS de maillage (champignon, cire,
# potion, yeux du Wild n'ont presque que ça) et aux LUEURS (alpha des slots qui
# s'allument pendant le geste). Tout est en phase et part de 0 : à t = 0, la
# pose est celle de base, identique au sprite fixe du défilement.

IDLE_BONES = 0.3  # part de l'amplitude du geste : os et déformations
IDLE_GLOW = 0.4  # part de la lueur maximale du geste
IDLE_SWELL = 1.03  # gonflement de tout le symbole (os racine)
IDLE_TILT = {'S': 1.5}  # inclinaison (°) des symboles livrés sans aucun mouvement
IDLE_PERIOD = {'H1': 3.4, 'H2': 3.8, 'H3': 3.6, 'H4': 3.2, 'L1': 4.2, 'L2': 4.5, 'L3': 3.9, 'L4': 3.5, 'W': 3.3, 'S': 4.0}


def ease(t0: float, v0, t1: float, v1) -> list:
    """Courbe de Bézier Spine 4.x (absolue) en douceur, pour chaque valeur."""
    values = zip(v0, v1) if isinstance(v0, (list, tuple)) else [(v0, v1)]
    curve = []
    for a, b in values:
        curve += [round(t0 + (t1 - t0) * 0.42, 4), round(a, 4), round(t0 + (t1 - t0) * 0.58, 4), round(b, 4)]
    return curve


def breath(period: float, rest, peak, key: str | tuple) -> list:
    """Trois clés : repos → pic (mi-période) → repos, en douceur."""
    half = round(period / 2, 4)

    def frame(time, value):
        if isinstance(key, tuple):
            return {'time': time, **{k: round(v, 4) for k, v in zip(key, value)}}
        return {'time': time, key: round(value, 4)}

    return [
        {**frame(0, rest), 'curve': ease(0, rest, half, peak)},
        {**frame(half, peak), 'curve': ease(half, peak, period, rest)},
        frame(round(period, 4), rest),
    ]


def extreme(frames: list, field: str, rest: float) -> float:
    """Valeur la plus éloignée du repos, signe conservé."""
    return max((f.get(field, rest) for f in frames), key=lambda v: abs(v - rest), default=rest)


def expand(key: dict, length: int) -> list:
    """Sommets d'une clé de déformation, `offset` déplié sur toute la longueur."""
    vertices = [0.0] * length
    for i, v in enumerate(key.get('vertices', [])):
        vertices[key.get('offset', 0) + i] = v
    return vertices


def idle_animation(symbol: str, data: dict) -> dict:
    """Respiration du repos. Le REPOS de chaque canal est la PREMIÈRE image du
    geste, pas la pose de base du squelette : le chaudron a son couvercle levé
    dans la pose de base, et c'est le geste qui le tient fermé (comme l'image
    fixe). Les lueurs, elles, partent de la pose de base (éteintes) : le geste
    du Wild démarre reflet allumé, son image fixe non."""
    # Le geste livré (seul clip des premières livraisons ; `loop` pour W et S).
    animations = data['animations']
    gesture = animations['loop'] if 'loop' in animations else next(iter(animations.values()))
    period = IDLE_PERIOD[symbol]
    bones: dict = {}
    for bone, channels in gesture.get('bones', {}).items():
        out = {}
        if 'rotate' in channels:
            frames = channels['rotate']
            rest = frames[0].get('value', 0)
            peak = rest + (extreme(frames, 'value', rest) - rest) * IDLE_BONES
            if abs(peak - rest) >= 0.2:
                out['rotate'] = breath(period, rest, peak, 'value')
        for kind, default, threshold in (('translate', 0, 1), ('scale', 1, 0.01)):
            if kind not in channels:
                continue
            frames = channels[kind]
            rest = [frames[0].get(axis, default) for axis in 'xy']
            peak = [r + (extreme(frames, axis, r) - r) * IDLE_BONES for axis, r in zip('xy', rest)]
            if max(abs(a - b) for a, b in zip(peak, rest)) >= threshold:
                out[kind] = breath(period, rest, peak, ('x', 'y'))
        if out:
            bones[bone] = out
    root = {'scale': breath(period, [1, 1], [IDLE_SWELL, IDLE_SWELL], ('x', 'y'))}
    if symbol in IDLE_TILT:
        root['rotate'] = breath(period, 0, IDLE_TILT[symbol], 'value')
    bones['root'] = root

    # Lueurs : seulement les slots que le geste ALLUME (alpha au-dessus du repos).
    slots = {}
    setup = {s['name']: int(s.get('color', 'ffffffff')[6:8], 16) / 255 for s in data['slots']}
    for slot, channels in gesture.get('slots', {}).items():
        if 'alpha' not in channels:
            continue
        rest = setup[slot]
        top = max(f.get('value', 1) for f in channels['alpha'])
        if top - rest >= 0.05:
            slots[slot] = {'alpha': breath(period, rest, rest + (top - rest) * IDLE_GLOW, 'value')}

    # Déformations : de la première image du geste vers sa clé la plus éloignée.
    deform: dict = {}
    half = round(period / 2, 4)
    for skin, by_slot in gesture.get('attachments', {}).items():
        for slot, attachments in by_slot.items():
            for attachment, timelines in attachments.items():
                keys = timelines.get('deform', [])
                if not keys:
                    continue
                length = max(k.get('offset', 0) + len(k.get('vertices', [])) for k in keys)
                rest = expand(keys[0], length)
                far = max((expand(k, length) for k in keys),
                          key=lambda v: max(abs(a - b) for a, b in zip(v, rest)))
                peak = [r + (f - r) * IDLE_BONES for r, f in zip(rest, far)]

                # Une courbe de déformation va TOUJOURS de 0 à 1 : c'est la part
                # de chemin entre deux clés (`SkeletonJson.readDeform`).
                def frame(time, vertices, end=None):
                    key = {'time': time}
                    if any(vertices):
                        key['vertices'] = [round(v, 1) for v in vertices]
                    if end is not None:
                        key['curve'] = [round(time + (end - time) * 0.42, 4), 0, round(time + (end - time) * 0.58, 4), 1]
                    return key

                deform.setdefault(skin, {}).setdefault(slot, {})[attachment] = {
                    'deform': [frame(0, rest, half), frame(half, peak, round(period, 4)), frame(round(period, 4), rest)]
                }
    idle = {'bones': bones}
    if slots:
        idle['slots'] = slots
    if deform:
        idle['attachments'] = deform
    return idle


def add_idle(out: Path, name: str, symbol: str) -> None:
    path = out / f'{name}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    data['animations']['idle'] = idle_animation(symbol, data)
    path.write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')


GLOW_SIZE = 384  # texture de la lueur : 1,5 case (marge pour le flou)
GLOW_CANVAS = 1.5


def glow(master: Path, target: Path) -> None:
    """Lueur de gain : la SILHOUETTE du symbole, élargie et floutée, dans sa
    couleur dominante éclaircie. De la lumière tirée du dessin livré, pas un
    halo générique ; le jeu l'additionne derrière le symbole qui gagne."""
    image = Image.open(master).convert('RGBA')
    cell = round(GLOW_SIZE / GLOW_CANVAS)
    small = np.asarray(image.resize((cell, cell), Image.LANCZOS), np.float32) / 255
    alpha = np.zeros((GLOW_SIZE, GLOW_SIZE), np.float32)
    pad = (GLOW_SIZE - cell) // 2
    alpha[pad:pad + cell, pad:pad + cell] = small[..., 3]
    alpha = ndimage.grey_dilation(alpha, size=7)
    alpha = np.clip(ndimage.gaussian_filter(alpha, 16) * 1.5, 0, 1)

    # Couleur dominante : moyenne des pixels opaques, pondérée par la saturation.
    rgb, a = small[..., :3], small[..., 3]
    weight = (rgb.max(-1) - rgb.min(-1)) * a
    color = (rgb * weight[..., None]).sum((0, 1)) / max(weight.sum(), 1e-6)
    color = color / max(color.max(), 1e-6)  # éclaircie : canal le plus fort à 1
    color = 0.7 * color + 0.3  # vers le blanc : une lumière, pas un aplat

    out = np.dstack([np.broadcast_to(color, alpha.shape + (3,)), alpha])
    target.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(target, 'WEBP', quality=90, method=6,
                                                                    alpha_quality=100)


def still(master: Path, target: Path, size: int) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    image = Image.open(master).convert('RGBA').resize((size, size), Image.LANCZOS)
    image.save(target, 'WEBP', quality=90, method=6, alpha_quality=100)


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        packs = [(symbol, folder / 'spine', base, folder / 'static' / master)
                 for symbol, (folder, base, master) in SYMBOLS.items()]
        packs += [(symbol, folder, base, folder / master) for symbol, (folder, base, master) in SYMBOLS_V2.items()]
        for symbol, spine_dir, base, master in packs:
            name = symbol.lower()
            out = ASSETS / 'spines' / 'symbols' / name
            prepare(stage(spine_dir, base, name, tmp), out, SYMBOL_SCALE)
            compact_deforms(out, name)
            add_idle(out, name, symbol)
            if symbol == 'W':
                add_badge_slot(out, name)
            still(master, ASSETS / 'sprites' / 'symbols' / f'{name}.webp', SPRITE_SIZE)
            still(master, ASSETS / 'sprites' / 'paytable' / f'{symbol}.webp', PAYTABLE_SIZE)
            glow(master, ASSETS / 'sprites' / 'symbols' / f'{name}-glow.webp')
        prepare(stage(CELL_FX, 'cellFx', 'cellFx', tmp), ASSETS / 'spines' / 'cellFx', SYMBOL_SCALE)
        prepare(stage(BOARD, 'plateau', 'plateau', tmp), ASSETS / 'spines' / 'board', 1)


if __name__ == '__main__':
    main()
