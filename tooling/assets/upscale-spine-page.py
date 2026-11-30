"""Agrandit la page de texture d'un pack Spine d'une seule page, sans toucher au
squelette : Real-ESRGAN ×4 (`realesrgan-x4plus`) puis Lanczos au facteur voulu,
et l'atlas réécrit à la même échelle (`size`, `xy`, `orig`, `offset`, `bounds`).
Les UV des maillages sont relatifs à la région : ils restent valables, la taille
d'affichage aussi.

    python tooling/assets/upscale-spine-page.py <pack livré> <sortie> <facteur> <realesrgan-ncnn-vulkan.exe>

Utilisé pour les décors jour / nuit et l'ancien cadre animé de BITE BLOOM (×1,5). Pour
un pack dont les régions sont éparpillées ou trop petites, voir plutôt
`prepare-spine.py --upscale` (régions agrandies une à une, page refaite).

L'alpha agrandi n'est jamais plus opaque que l'alpha d'origine agrandi : pas de
halo inventé autour des découpes.
"""
import os
import re
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image


def main():
    src, out, factor, exe = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
    os.makedirs(out, exist_ok=True)
    atlas_name = next(n for n in os.listdir(src) if n.endswith('.atlas'))
    json_name = next(n for n in os.listdir(src) if n.endswith('.json') and n != 'qa.json')
    atlas = open(os.path.join(src, atlas_name), encoding='utf-8').read()
    page = atlas.strip().split('\n')[0].strip()

    x4 = os.path.join(out, '_x4.png')
    subprocess.run([exe, '-i', os.path.join(src, page), '-o', x4, '-n', 'realesrgan-x4plus', '-s', '4'],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    original = Image.open(os.path.join(src, page)).convert('RGBA')
    size = round(original.width * factor), round(original.height * factor)
    up = Image.open(x4).convert('RGBA').resize(size, Image.LANCZOS)
    alpha = original.getchannel('A').resize(size, Image.LANCZOS)
    up.putalpha(Image.fromarray(np.minimum(np.asarray(up.getchannel('A')), np.asarray(alpha))))
    up.save(os.path.join(out, page))
    os.remove(x4)

    def scale_pair(match):
        return f'{match.group(1)}: {round(int(match.group(2)) * factor)},{round(int(match.group(3)) * factor)}'

    atlas = re.sub(r'^(\s*(?:size|xy|orig|offset|bounds)):\s*(\d+)\s*,\s*(\d+)', scale_pair, atlas, flags=re.M)
    open(os.path.join(out, atlas_name), 'w', encoding='utf-8', newline='\n').write(atlas)
    shutil.copy2(os.path.join(src, json_name), os.path.join(out, json_name))
    print(page, original.size, '->', up.size)


if __name__ == '__main__':
    main()
