#!/usr/bin/env python3
"""EYE SEE YOU — textures des volutes de fumée de la scène.

Trois volutes BLANCHES (bruit fractal à domaine déformé, fondu en disque, aucun
bord carré), teintées au runtime par la couleur de la palette en cours
(`game/sceneAtmosphere.ts`). Déterministe : mêmes graines, mêmes fichiers.

    python apps/eye-see-you/scripts/make-smoke.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

APP = Path(__file__).resolve().parent.parent
OUT = APP / 'static' / 'assets' / 'sprites' / 'scene'
SIZE = 512


def fbm(n, octaves, seed):
    rng = np.random.default_rng(seed)
    acc = np.zeros((n, n), np.float32)
    amp, total = 1.0, 0.0
    for octave in range(octaves):
        cells = 3 * 2**octave
        grid = rng.standard_normal((cells + 1, cells + 1)).astype(np.float32)
        grid[-1, :] = grid[0, :]
        grid[:, -1] = grid[:, 0]
        acc += amp * ndimage.zoom(grid, n / (cells + 1), order=3)[:n, :n]
        total += amp
        amp *= 0.5
    return acc / total


def smoke(seed, n=SIZE):
    yy, xx = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    warp_x, warp_y = fbm(n, 5, seed), fbm(n, 5, seed + 11)
    sx = np.clip((xx + 0.38 * warp_x + 1) / 2 * (n - 1), 0, n - 1)
    sy = np.clip((yy + 0.38 * warp_y + 1) / 2 * (n - 1), 0, n - 1)
    v = ndimage.map_coordinates(fbm(n, 6, seed + 23), [sy, sx], order=1)
    v = (v - v.mean()) / (v.std() + 1e-6)
    wisps = np.clip((v - 0.15) / 1.6, 0, 1) ** 1.4
    fall = np.clip(1 - np.hypot(xx, yy), 0, 1) ** 1.6
    a = wisps * fall
    a = a / a.max() * 0.9
    grey = 0.78 + 0.22 * wisps
    rgba = np.stack([grey, grey, grey, a], -1)
    return Image.fromarray((np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for i in range(3):
        target = OUT / f'fumee-{i}.webp'
        smoke(100 + 17 * i).save(target, quality=88, method=6)
        print(f'{target.relative_to(APP)}  {target.stat().st_size / 1024:.0f} Kio')


if __name__ == '__main__':
    main()
