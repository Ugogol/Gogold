#!/usr/bin/env python3
"""EYE SEE YOU — polices bitmap livrées (DA v2) → polices BMFont du runtime.

En LECTURE SEULE sur `source-assets/eye-see-you/delivery-v2/06 - Polices et chiffres/`
(un PNG par glyphe, tous sur le même canevas, et `metrics.json` : ligne de
base, avance de chaque glyphe, avance de l'espace). Produit des polices au
format BMFont texte (`.fnt`), que Pixi 8 charge nativement (`loadBitmapFont`)
et que `BitmapText` compose — la primitive des samples Stake (`apps/lines`,
`type: 'font'` dans `assets.ts`) :

  fonts/winFont.{fnt,webp}                         montants, titres de plaques
  fonts/badgeDigits{Ember,Flame,Incandescent}.fnt  chiffres du badge ×N, trois
  fonts/badgeDigits.webp                           chaleurs sur UNE page commune

Règle de la notice appliquée telle quelle : l'origine de chaque glyphe est le
coin haut-gauche de SON CANEVAS (x = 0 au bord gauche du PNG), la ligne de base
est `baseline` depuis le haut, on avance de `advance` (chiffres à avance fixe)
et de `spaceAdvance` pour une espace. Dans le `.fnt` : `xoffset` / `yoffset`
= position de l'encre dans le canevas, `xadvance` = avance, `base` =
`lineHeight` = ligne de base. Avec `lineHeight = base`, Pixi place la ligne de
base à `anchor.y = 1` (`GlyphText.svelte`). Chaque glyphe est réduit sur son
canevas ENTIER (pas de dérive d'origine), puis rogné à son encre plus une
marge transparente de PAD px : le rendu est celui du canevas complet, sans
fuite des voisins au filtrage linéaire.

Densité (~2 px par unité du jeu à l'écran, cf. symboles) :
  winFont      canevas 512 → 256 px (×0,5). Le montant du plateau tient sur un
               canevas de ~72 unités (~1,8 px par unité) ; la marge sert aux
               plaques de gros gains, plus grandes, qui composeront avec elle.
  badgeDigits  canevas 256 → 64 px (×0,25). Sur le badge, le canevas mesure
               ~107 unités du repère de 1024 de la case, soit ~12,5 unités du
               jeu (~25 px) : 64 px laissent ~2,5 px par px affiché. La notice
               conseille les PNG de 256 px filtrés linéairement : sans mipmaps,
               une réduction ×10 au GPU crénelle ; la réduction Lanczos ici est
               plus propre.

    python apps/eye-see-you/scripts/prepare-fonts.py
"""

import json
from pathlib import Path

from PIL import Image

APP = Path(__file__).resolve().parent.parent
ROOT = APP.parent.parent
SOURCE = ROOT / 'source-assets' / 'eye-see-you' / 'delivery-v2' / '06 - Polices et chiffres'
OUT = APP / 'static' / 'assets' / 'fonts'

PAD = 2  # marge transparente autour de l'encre de chaque glyphe
GAP = 2  # espace entre deux glyphes de la page

# (face, dossier livré, réduction)
WIN_FONT = ('winFont', SOURCE / 'winFont', 0.5)
BADGE_FONTS = [
    ('badgeDigitsEmber', SOURCE / 'badgeDigits' / 'ember', 0.25),
    ('badgeDigitsFlame', SOURCE / 'badgeDigits' / 'flame', 0.25),
    ('badgeDigitsIncandescent', SOURCE / 'badgeDigits' / 'incandescent', 0.25),
]


def glyphs(folder: Path, scale: float) -> tuple[dict, list]:
    """Métriques livrées et glyphes réduits, rognés : [(caractère, image, xoffset, yoffset, xadvance)]."""
    metrics = json.loads((folder / 'metrics.json').read_text(encoding='utf-8'))
    out = []
    for char, glyph in metrics['glyphs'].items():
        image = Image.open(folder / glyph['file']).convert('RGBA')
        size = (round(image.width * scale), round(image.height * scale))
        image = image.resize(size, Image.LANCZOS)
        left, top, right, bottom = image.getchannel('A').getbbox()
        left, top = max(0, left - PAD), max(0, top - PAD)
        right, bottom = min(size[0], right + PAD), min(size[1], bottom + PAD)
        crop = image.crop((left, top, right, bottom))
        out.append((char, crop, left, top, round(glyph['advance'] * scale)))
    return metrics, out


def pack(images: list, width: int) -> tuple[list, int]:
    """Rangement en étagères, du plus haut au plus bas. Renvoie positions et hauteur."""
    order = sorted(range(len(images)), key=lambda i: -images[i].height)
    positions = [None] * len(images)
    x = y = shelf = 0
    for i in order:
        w, h = images[i].size
        if x + w > width:
            x, y, shelf = 0, y + shelf + GAP, 0
        positions[i] = (x, y)
        x += w + GAP
        shelf = max(shelf, h)
    return positions, y + shelf


def write_page(images: list, width: int, target: Path) -> tuple[list, tuple]:
    positions, height = pack(images, width)
    page = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    for image, position in zip(images, positions):
        page.paste(image, position)
    page.save(target, 'WEBP', quality=90, method=6, alpha_quality=100)
    return positions, page.size


def write_fnt(face: str, metrics: dict, scale: float, entries: list, page_file: str, page_size: tuple,
              target: Path) -> None:
    canvas = round(metrics['canvasHeight'] * scale)
    base = round(metrics['baseline'] * scale)
    lines = [
        f'info face="{face}" size={canvas} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 '
        f'padding=0,0,0,0 spacing={GAP},{GAP}',
        f'common lineHeight={base} base={base} scaleW={page_size[0]} scaleH={page_size[1]} pages=1 packed=0',
        f'page id=0 file="{page_file}"',
        f'chars count={len(entries) + 1}',
        f'char id=32 x=0 y=0 width=0 height=0 xoffset=0 yoffset=0 '
        f'xadvance={round(metrics["spaceAdvance"] * scale)} page=0 chnl=15',
    ]
    for char, (x, y), image, xoff, yoff, xadv in entries:
        lines.append(f'char id={ord(char)} x={x} y={y} width={image.width} height={image.height} '
                     f'xoffset={xoff} yoffset={yoff} xadvance={xadv} page=0 chnl=15')
    target.write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    face, folder, scale = WIN_FONT
    metrics, items = glyphs(folder, scale)
    positions, size = write_page([item[1] for item in items], 1024, OUT / f'{face}.webp')
    entries = [(c, p, img, xo, yo, xa) for (c, img, xo, yo, xa), p in zip(items, positions)]
    write_fnt(face, metrics, scale, entries, f'{face}.webp', size, OUT / f'{face}.fnt')
    print(f'{face}: {len(items)} glyphes, page {size}, {(OUT / f"{face}.webp").stat().st_size // 1024} Ko')

    # Les trois chaleurs partagent une page : même géométrie, glyphes différents.
    loaded = [(face, scale, *glyphs(folder, scale)) for face, folder, scale in BADGE_FONTS]
    images = [item[1] for _, _, _, items in loaded for item in items]
    positions, size = write_page(images, 512, OUT / 'badgeDigits.webp')
    at = 0
    for face, scale, metrics, items in loaded:
        entries = [(c, positions[at + i], img, xo, yo, xa) for i, (c, img, xo, yo, xa) in enumerate(items)]
        at += len(items)
        write_fnt(face, metrics, scale, entries, 'badgeDigits.webp', size, OUT / f'{face}.fnt')
    print(f'badgeDigits: {len(images)} glyphes, page {size}, {(OUT / "badgeDigits.webp").stat().st_size // 1024} Ko')


if __name__ == '__main__':
    main()
