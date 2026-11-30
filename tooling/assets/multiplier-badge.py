"""Badge de multiplicateur de Bite Bloom en image fixe (illustration HTML).

Recompose EXACTEMENT ce que dessine `MultiplierBadge.svelte` : l'anneau vierge
`multiplier-ring.webp` teinté par la rampe de couleurs (`MULTIPLIER_BADGE.
colorStops`, échelle log) et la valeur écrite dans la police bitmap de victoire
(`BiteBloomVictory.fnt`, glyphes peints, crénage compris), aux mêmes
proportions que sur le plateau. Sert d'illustration au menu d'achat (x32 SPINS).

    python tooling/assets/multiplier-badge.py --value 32 --size 384 \
        --out apps/bite-bloom/static/assets/sprites/ui/badge-x32.webp
"""

import argparse
import math
import os
import xml.etree.ElementTree as ET

from PIL import Image

ASSETS = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'bite-bloom', 'static', 'assets')
#: Constantes du jeu (`constants.ts`, `config.ts`).
COLOR_STOPS = [0x5FD36A, 0xB8E04A, 0xFFD23F, 0xFF8A2A, 0xFF3216]
MAX_CELL_MULTIPLIER = 4096
CELL_SIZE = 112 - 2
RING_RATIO = 0.5  # MULTIPLIER_BADGE.sizeRatio
FONT_SIZE = 22  # MULTIPLIER_BADGE.fontSize
FIT_WIDTH = 0.86  # MULTIPLIER_BADGE.fitWidth


def tint_for(value):
    level = min(1, max(0, (math.log2(value) - 1) / (math.log2(MAX_CELL_MULTIPLIER) - 1)))
    scaled = level * (len(COLOR_STOPS) - 1)
    i = min(len(COLOR_STOPS) - 2, int(scaled))
    t = scaled - i
    a, b = COLOR_STOPS[i], COLOR_STOPS[i + 1]
    return tuple(round(((a >> s) & 0xFF) * (1 - t) + ((b >> s) & 0xFF) * t) for s in (16, 8, 0))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--value', type=int, required=True)
    parser.add_argument('--size', type=int, default=384)
    parser.add_argument('--out', required=True)
    args = parser.parse_args()
    size = args.size

    # Anneau teinté (teinte Pixi = multiplication des canaux).
    ring = Image.open(os.path.join(ASSETS, 'sprites', 'ui', 'multiplier-ring.webp')).convert('RGBA')
    ring = ring.resize((size, size), Image.LANCZOS)
    tint = tint_for(args.value)
    r, g, b, a = ring.split()
    r = r.point(lambda v: v * tint[0] // 255)
    g = g.point(lambda v: v * tint[1] // 255)
    b = b.point(lambda v: v * tint[2] // 255)
    badge = Image.merge('RGBA', (r, g, b, a))

    # Texte en police bitmap, mêmes proportions que sur le plateau.
    font = ET.parse(os.path.join(ASSETS, 'fonts', 'BiteBloomVictory.fnt')).getroot()
    native = int(font.find('info').get('size'))
    page = Image.open(os.path.join(ASSETS, 'fonts', font.find('pages/page').get('file'))).convert('RGBA')
    chars = {int(c.get('id')): {k: int(v) for k, v in c.attrib.items() if k != 'id'} for c in font.iter('char')}
    kern = {(int(k.get('first')), int(k.get('second'))): int(k.get('amount')) for k in font.iter('kerning')}

    text = f'x{args.value}'
    ring_units = CELL_SIZE * RING_RATIO
    font_units = min(FONT_SIZE, ring_units * FIT_WIDTH / (len(text) * 0.6))
    scale = (font_units / native) * (size / ring_units)

    pen, glyphs, prev = 0, [], None
    for ch in map(ord, text):
        c = chars[ch]
        if prev is not None:
            pen += kern.get((prev, ch), 0)
        glyph = page.crop((c['x'], c['y'], c['x'] + c['width'], c['y'] + c['height']))
        glyphs.append((pen + c['xoffset'], c['yoffset'], glyph))
        pen += c['xadvance']
        prev = ch
    left = min(x for x, _, _ in glyphs)
    right = max(x + g.width for x, _, g in glyphs)
    top = min(y for _, y, _ in glyphs)
    bottom = max(y + g.height for _, y, g in glyphs)
    line = Image.new('RGBA', (right - left, bottom - top), (0, 0, 0, 0))
    for x, y, glyph in glyphs:
        line.alpha_composite(glyph, (x - left, y - top))
    line = line.resize((max(1, round(line.width * scale)), max(1, round(line.height * scale))), Image.LANCZOS)
    badge.alpha_composite(line, ((size - line.width) // 2, (size - line.height) // 2))

    badge.save(args.out, 'WEBP', quality=92, method=6)
    print(args.out, badge.size, 'teinte', '#%02x%02x%02x' % tint)


if __name__ == '__main__':
    main()
