"""Logo du jeu (écran de chargement) : rogné à l'encre, réduit, WebP.

    python -I scripts/prepare-logo.py <logo.png> <sortie.webp>

Source : `source-assets/eye-see-you/logo/EyeSeeYou_Logo_Le_Regard.png`
(1254 × 1254, RGBA). Sortie : `static/assets/sprites/logo/logo.webp`.
"""
import sys

from PIL import Image

WIDTH = 720  # ~2x la taille affichée sur l'écran de chargement


def main(source: str, target: str) -> None:
    image = Image.open(source).convert('RGBA')
    box = image.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    image = image.crop(box)
    height = round(image.height * WIDTH / image.width)
    image = image.resize((WIDTH, height), Image.LANCZOS)
    image.save(target, 'WEBP', quality=90, method=6)
    print(f'{target}: {WIDTH} x {height}, rogné {box}')


if __name__ == '__main__':
    main(*sys.argv[1:3])
