#!/usr/bin/env python3
"""EYE SEE YOU — prépare les panneaux livrés (DA v2) pour le runtime.

En LECTURE SEULE sur `source-assets/eye-see-you/delivery-v2/`. Chaque Spine
passe par `tooling/assets/prepare-spine.py` (pages en WebP, atlas réécrit, JSON
compacté). Le JSON livré (os, slots, skins, animations) n'est pas modifié ;
chaque page garde son nom livré (règle de la livraison : pas d'alias de page).

  spines/<pack>/   un dossier par pack livré (table `PACKS`) : panneaux de gros
                   gain, cartouche de calcul, emblèmes des pouvoirs, intro et
                   sortie du bonus, HUD des free spins, bannières de palier et
                   de FACE-À-FACE. Chaque panneau est VIERGE : ses slots vides
                   (`titleSlot`, `counterSlot`, `equationSlot`…) reçoivent les
                   textes composés par le jeu (`winFont`).

Définition. La plupart des pages livrées sont à 1 px par unité du squelette :
elles sont simplement réduites à l'échelle d'affichage (`scale`). Deux packs
« corps + reflet » sont livrés en basse définition (paliers de gain ~0,36 px
par unité, cartouche 0,43) ; leurs masters (`masters/*Master.png`) sont le même
dessin au repère du squelette, à 1 px par unité — vérifié : la zone opaque
tombe sur le rectangle de l'attachement `body` à quelques px près. Leurs pages
sont reconstruites depuis les masters (`body`) ; `materialLight` (reflet de
quelques % d'opacité) est la pièce livrée, agrandie.

    python apps/eye-see-you/scripts/prepare-panels.py
"""

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

APP = Path(__file__).resolve().parent.parent
ROOT = APP.parent.parent
DELIVERY = ROOT / 'source-assets' / 'eye-see-you' / 'delivery-v2'
ASSETS = APP / 'static' / 'assets' / 'spines'
PREPARE = ROOT / 'tooling' / 'assets' / 'prepare-spine.py'

GAINS = DELIVERY / '05 - Gains, pouvoirs et VFX'
BONUS = DELIVERY / '04 - Bonus et fumée'
#: pack → (dossier livré, base livrée, réduction des pages, masters par skin).
#: Réduction : ~0,7 px d'écran par unité du panneau sur un grand écran, à
#: l'échelle d'affichage du jeu (`constants.ts`) ; masters : `{skin}` → fichier.
PACKS = {
    'winTiers': (GAINS / 'Gains - Big à Max (illustrés)', 'winTiers', 0.75, '{skin}Master.png'),
    'equationCartouche': (GAINS / 'Gains - Cartouche de calcul (illustré)', 'equationCartouche', 0.75,
                          'equationCartoucheMaster.png'),
    # Pages déjà à ~0,7 px par unité : gardées.
    'powerEmblem': (GAINS / 'Pouvoirs - Emblèmes illustrés', 'powerEmblem', 1, None),
    'bonusIntroPanel': (BONUS / 'Intro - Grimoire 3 paliers', 'bonusIntroPanel', 0.5, None),
    'bonusOutroPanel': (BONUS / 'Outro - Triomphe ou sobre', 'bonusOutroPanel', 0.5, None),
    'tierBanner': (BONUS / 'Ascension - Bannière de palier', 'tierBanner', 0.5, None),
    'modeBanner': (BONUS / 'Face à Face - Bannière', 'modeBanner', 0.5, None),
}
PAD = 3


def prepare(staged: Path, out: Path, scale: float) -> None:
    if out.exists():
        shutil.rmtree(out)
    subprocess.run([sys.executable, '-I', str(PREPARE), '--src', str(staged), '--out', str(out), '--scale', str(scale)],
                   check=True)


def stage_from_masters(source: Path, base: str, master_name: str, tmp: Path) -> Path:
    """Pages « corps + reflet » reconstruites depuis les masters (voir en tête).

    Une page par skin, sous le nom de page livré de son `body`."""
    data = json.loads((source / f'{base}.json').read_text(encoding='utf-8'))
    canvas_w, canvas_h = data['skeleton']['width'], data['skeleton']['height']
    atlas = (source / f'{base}.atlas').read_text(encoding='utf-8').replace('\r\n', '\n')
    page_of = {}
    for block in atlas.strip().split('\n\n'):
        lines = block.split('\n')
        for line in lines[1:]:
            if ':' not in line:
                page_of[line.strip()] = lines[0].strip()
    out = tmp / base
    out.mkdir()
    blocks = []
    for skin in data['skins']:
        body_name, body = next(iter(skin['attachments']['body'].items()))
        light_name, light = next(iter(skin['attachments']['materialLight'].items()))
        body_path, light_path = body.get('path', body_name), light.get('path', light_name)
        w, h = body['width'], body['height']
        assert (light['width'], light['height'], light.get('x', 0), light.get('y', 0)) == (w, h, body.get('x', 0), body.get('y', 0))
        # Rectangle de l'attachement dans le master (origine au centre, y vers le haut).
        left = round(canvas_w / 2 + body.get('x', 0) - w / 2)
        top = round(canvas_h / 2 - body.get('y', 0) - h / 2)
        master = Image.open(source / 'masters' / master_name.format(skin=skin['name'])).convert('RGBA')
        assert master.size == (canvas_w, canvas_h), f'{base}/{skin["name"]} : master hors repère'
        body_image = master.crop((left, top, left + w, top + h))
        light_image = Image.open(source / 'parts' / f'{light_path}.png').convert('RGBA').resize((w, h), Image.LANCZOS)

        page = page_of[body_path]
        sheet = Image.new('RGBA', (PAD * 3 + w * 2, PAD * 2 + h), (0, 0, 0, 0))
        sheet.paste(body_image, (PAD, PAD))
        sheet.paste(light_image, (PAD * 2 + w, PAD))
        sheet.save(out / page)
        lines = [page, f'size: {sheet.width}, {sheet.height}', 'format: RGBA8888', 'filter: Linear, Linear',
                 'repeat: none', 'pma: false']
        for name, x in ((body_path, PAD), (light_path, PAD * 2 + w)):
            lines += [name, f'  bounds: {x}, {PAD}, {w}, {h}', f'  offsets: 0, 0, {w}, {h}', '  rotate: false',
                      '  index: -1']
        blocks.append('\n'.join(lines))
    shutil.copy2(source / f'{base}.json', out / f'{base}.json')
    (out / f'{base}.atlas').write_text('\n\n'.join(blocks) + '\n', encoding='utf-8', newline='\n')
    return out


def stage_as_delivered(source: Path, base: str, tmp: Path) -> Path:
    """JSON, atlas et pages livrés, tels quels (noms de pages livrés)."""
    out = tmp / base
    out.mkdir()
    atlas = (source / f'{base}.atlas').read_text(encoding='utf-8').replace('\r\n', '\n')
    for block in atlas.strip().split('\n\n'):
        page = block.split('\n')[0].strip()
        shutil.copy2(source / page, out / page)
    shutil.copy2(source / f'{base}.json', out / f'{base}.json')
    (out / f'{base}.atlas').write_text(atlas, encoding='utf-8', newline='\n')
    return out


def main() -> None:
    only = set(sys.argv[1:])
    with tempfile.TemporaryDirectory() as tmp:
        for pack, (source, base, scale, masters) in PACKS.items():
            if only and pack not in only:
                continue
            staged = (stage_from_masters(source, base, masters, Path(tmp)) if masters
                      else stage_as_delivered(source, base, Path(tmp)))
            prepare(staged, ASSETS / pack, scale)


if __name__ == '__main__':
    main()
