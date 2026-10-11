"""Ajoute des paires de crénage (kerning) à une police bitmap (.fnt XML).

Pourquoi : les polices peintes du pack n'ont AUCUN crénage, et leurs chiffres
sont à chasse fixe (utile : un compteur de gain qui défile ne tremble pas).
Conséquence en texte courant : un chiffre étroit laisse un trou avant la
ponctuation — « x2 , x4 , x8 ... » au lieu de « x2, x4, x8... ».

Le script mesure l'ENCRE réelle de chaque glyphe dans l'atlas, prend comme
référence l'écart médian entre deux majuscules, et resserre les seules paires
chiffre ↔ lettre / ponctuation qui s'en écartent de plus de `--tolerance`.
Il ne desserre jamais rien, et ne touche JAMAIS aux paires chiffre-chiffre :
la chasse fixe des compteurs est conservée.

    python tooling/assets/kern-bitmap-font.py --fnt <fichier.fnt> [--tolerance 3]

Le .fnt est réécrit sur place (les anciennes paires sont remplacées) ; l'image
n'est pas modifiée. Relancer après tout repack (`repack-atlas.py --fnt`).
"""

import argparse
import os
import re
import statistics

import numpy as np
from PIL import Image

CHAR_RE = re.compile(
    r'<char id="(\d+)" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" '
    r'xoffset="(-?\d+)" yoffset="(-?\d+)" xadvance="(\d+)"'
)
DIGITS = "0123456789"
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
PUNCTUATION = ".,:;!?)(%$+-×/"


def ink_extents(atlas, chars):
    """Bords gauche / droit de l'encre de chaque glyphe, relatifs à la plume."""
    pixels = np.asarray(atlas)[..., 3] > 40
    extents = {}
    for code, (x, y, w, h, xo, xa) in chars.items():
        columns = pixels[y : y + h, x : x + w].any(axis=0)
        if not columns.any():
            continue
        ink = np.nonzero(columns)[0]
        extents[code] = (xo + int(ink[0]), xo + int(ink[-1]), xa)
    return extents


def gap(extents, first, second):
    left_ink, right_ink, advance = extents[first]
    return advance - right_ink + extents[second][0]


def main():
    parser = argparse.ArgumentParser(description="Crénage chiffres / ponctuation d'une police bitmap")
    parser.add_argument("--fnt", required=True)
    parser.add_argument("--tolerance", type=int, default=3)
    args = parser.parse_args()

    source = open(args.fnt, encoding="utf-8").read()
    image_name = re.search(r'<page id="0" file="([^"]+)"', source).group(1)
    atlas = Image.open(os.path.join(os.path.dirname(args.fnt), image_name)).convert("RGBA")
    chars = {
        int(m.group(1)): tuple(int(m.group(i)) for i in (2, 3, 4, 5, 6, 8)) for m in CHAR_RE.finditer(source)
    }
    extents = ink_extents(atlas, chars)

    upper = [ord(c) for c in LETTERS[:26] if ord(c) in extents]
    reference = statistics.median(gap(extents, a, b) for a in upper for b in upper)

    others = [ord(c) for c in LETTERS + PUNCTUATION if ord(c) in extents]
    digits = [ord(c) for c in DIGITS if ord(c) in extents]
    pairs = []
    for first, second in [(d, o) for d in digits for o in others] + [(o, d) for o in others for d in digits]:
        excess = gap(extents, first, second) - reference
        if excess > args.tolerance:
            pairs.append((first, second, -round(excess)))

    block = f'  <kernings count="{len(pairs)}">\n'
    block += "".join(f'    <kerning first="{a}" second="{b}" amount="{n}" />\n' for a, b, n in pairs)
    block += "  </kernings>"
    source = re.sub(r"  <kernings[^>]*/>|  <kernings[^>]*>.*?</kernings>", block, source, flags=re.S)
    open(args.fnt, "w", encoding="utf-8").write(source)
    print(f"{args.fnt}: référence {reference:+.0f} px, {len(pairs)} paires")


if __name__ == "__main__":
    main()
