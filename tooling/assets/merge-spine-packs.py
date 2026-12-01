#!/usr/bin/env python3
"""Réunit plusieurs packs Spine d'un MÊME squelette en un seul, et l'allège.

Un animateur livre souvent une animation par pack : même dessin, même atlas,
même squelette, seul `animations` change. Les charger séparément doublerait
texture et données. Ce script vérifie que `skeleton`, `bones`, `slots` et
`skins` sont IDENTIQUES (sinon il refuse), puis écrit un seul `skeleton.json`
qui porte toutes les animations, à côté de l'atlas et de la page du premier
pack. Encodage et renommage runtime : `build-spine-pack.py` ensuite.

ALLÈGEMENT, SANS CHANGER LE RENDU
  - nombres arrondis (`--decimals`, 2 par défaut ; les temps et les
    coordonnées de texture `uvs` gardent 6 décimales, voir `PRECISE_KEYS`) ;
  - déformations compactées au format Spine : seuls les sommets qui bougent
    sont écrits (`offset` + liste), une clé nulle n'écrit plus rien ;
  - clés interpolables retirées (`--tolerance`, 0,5 unité par défaut) : une
    clé que l'interpolation linéaire de ses voisines restitue à moins de la
    tolérance, sur CHAQUE sommet, n'apporte rien au rendu.

RESPIRATION (`--breathe`)
  Ajoute une boucle de repos discrète, construite autour de la pose de setup :
  chaque os tourne de quelques degrés en sinus, avec son propre retard, sur
  une boucle sans couture. Format : `os:amplitude:retard` (degrés, radians),
  séparés par des virgules. `--breathe-scale os:amplitude` ajoute un
  gonflement (échelle verticale, deux fois par boucle) — à éviter sur un
  personnage : on le voit grandir et rétrécir (retour joueur sur Vorax). `--breathe-slots`
  fige la couleur de slots pendant la boucle (`slot:rrggbbaa`), utile pour
  garder une seule des deux têtes visibles.

    python tooling/assets/merge-spine-packs.py \\
        --pack "vorax anim/plant-idle-24fps" --pack "vorax anim/plant-video-24fps" \\
        --output source-assets/bite-bloom/vorax-spine-v3 \\
        --breathe "stem:0.8:0,neck:1.6:-0.7,head:2.2:-1.4,tendril:6:-2.1" \\
        --breathe-seconds 4.8 \\
        --breathe-slots closed_head:ffffffff,open_head:ffffff00
"""

import argparse
import json
import math
import os
import shutil

SHARED = ('skeleton', 'bones', 'slots', 'skins')


#: Clés jamais arrondies à `--decimals` : les temps (des clés de couleur sont
#: posées à 0,0001 s d'écart) et SURTOUT les coordonnées de texture des
#: maillages (`uvs`, entre 0 et 1) — arrondies au centième, elles sautaient par
#: pas de 1 % de la page (~25 px) et pixelisaient le rendu en blocs (vérifié).
PRECISE_KEYS = ('time', 'uvs')


def rounder(decimals):
    def walk(node, key=None):
        if isinstance(node, float):
            return round(node, 6 if key in PRECISE_KEYS else decimals)
        if isinstance(node, list):
            return [walk(item, key) for item in node]
        if isinstance(node, dict):
            return {k: walk(v, k) for k, v in node.items()}
        return node
    return walk


def compact_deform(key, decimals):
    """Ne garde que les sommets non nuls d'une clé de déformation."""
    vertices = key.get('vertices')
    if vertices is None:
        return key
    start = key.get('offset', 0)
    values = [round(v, decimals) for v in vertices]
    first = next((i for i, v in enumerate(values) if v != 0), None)
    out = {k: v for k, v in key.items() if k not in ('vertices', 'offset')}
    if first is None:
        return out
    last = max(i for i, v in enumerate(values) if v != 0)
    if start + first:
        out['offset'] = start + first
    out['vertices'] = values[first:last + 1]
    return out


def expand(key, size):
    full = [0.0] * size
    start = key.get('offset', 0)
    for i, v in enumerate(key.get('vertices', [])):
        full[start + i] = v
    return full


def lerp_ok(prev, key, nxt, values, tolerance):
    """La clé est-elle reproduite par l'interpolation linéaire de ses voisines ?"""
    t0, t1, t = prev['time'], nxt['time'], key['time']
    if t1 <= t0:
        return False
    u = (t - t0) / (t1 - t0)
    a, b, c = values(prev), values(key), values(nxt)
    return all(abs(a[i] + (c[i] - a[i]) * u - b[i]) <= tolerance for i in range(len(b)))


def simplify(keys, values, tolerance):
    """Retire les clés qu'une interpolation linéaire de leurs voisines restitue.

    Gloutonne, depuis la dernière clé gardée : l'erreur est mesurée contre les
    clés RETENUES, et TOUTES les clés déjà sautées depuis la dernière gardée
    sont revérifiées contre le nouveau segment — sinon, sur une courbe douce
    échantillonnée image par image, chaque clé passe seule et l'arc entier
    disparaît. Les clés à courbe ne sont jamais retirées (leur interpolation
    n'est pas linéaire).
    """
    if tolerance <= 0 or len(keys) < 3:
        return keys
    kept, skipped = [keys[0]], []
    for i in range(1, len(keys) - 1):
        key, nxt = keys[i], keys[i + 1]
        if 'curve' in key or 'curve' in kept[-1] or not all(
                lerp_ok(kept[-1], k, nxt, values, tolerance) for k in skipped + [key]):
            kept.append(key)
            skipped = []
        else:
            skipped.append(key)
    kept.append(keys[-1])
    return kept


def compact_animation(animation, decimals, tolerance):
    deform = animation.get('attachments') or animation.get('deform')
    for skin in (deform or {}).values():
        for slot in skin.values():
            for attachment in slot.values():
                timelines = attachment.get('deform') if 'deform' in attachment else attachment
                if isinstance(timelines, list) and timelines:
                    size = max(k.get('offset', 0) + len(k.get('vertices', [])) for k in timelines)
                    reduced = simplify(timelines, lambda k: expand(k, size), tolerance)
                    timelines[:] = [compact_deform(k, decimals) for k in reduced]
    for bone in animation.get('bones', {}).values():
        for name, keys in bone.items():
            if name in ('rotate', 'translate', 'scale', 'shear'):
                fields = ('value',) if name == 'rotate' else ('x', 'y')
                bone[name] = simplify(keys, lambda k: [k.get(f, 1 if name == 'scale' else 0) for f in fields], tolerance)


def breathe_animation(spec, scale_spec, slots_spec, seconds, steps):
    bones = {}
    for item in filter(None, spec.split(',')):
        name, amplitude, lag = item.split(':')
        amplitude, lag = float(amplitude), float(lag)
        bones.setdefault(name, {})['rotate'] = [
            {'time': round(seconds * i / steps, 6),
             'value': round(amplitude * math.sin(2 * math.pi * i / steps + lag), 3)}
            for i in range(steps + 1)
        ]
    for item in filter(None, (scale_spec or '').split(',')):
        name, amplitude = item.split(':')
        amplitude = float(amplitude)
        bones.setdefault(name, {})['scale'] = [
            {'time': round(seconds * i / steps, 6), 'x': 1,
             'y': round(1 + amplitude * math.sin(4 * math.pi * i / steps), 4)}
            for i in range(steps + 1)
        ]
    animation = {'bones': bones}
    if slots_spec:
        animation['slots'] = {
            slot: {'rgba': [{'time': 0, 'color': color}]}
            for slot, color in (item.split(':') for item in slots_spec.split(','))
        }
    return animation


def main():
    parser = argparse.ArgumentParser(description='Réunit des packs Spine d’un même squelette')
    parser.add_argument('--pack', action='append', required=True, help='dossier d’un pack (skeleton.json, atlas, page)')
    parser.add_argument('--output', required=True)
    parser.add_argument('--decimals', type=int, default=2)
    parser.add_argument('--tolerance', type=float, default=0.5,
                        help='écart toléré (unités du squelette) pour retirer une clé interpolable ; 0 désactive')
    parser.add_argument('--breathe', help='os:amplitude°:retard,… — ajoute une boucle `breathe`')
    parser.add_argument('--breathe-scale', help='os:amplitude,… — gonflement vertical')
    parser.add_argument('--breathe-slots', help='slot:rrggbbaa,… — couleurs figées pendant la boucle')
    parser.add_argument('--breathe-seconds', type=float, default=4.8)
    parser.add_argument('--breathe-name', default='breathe')
    args = parser.parse_args()

    packs = []
    for folder in args.pack:
        path = os.path.join(folder, 'skeleton.json')
        with open(path, encoding='utf-8') as handle:
            packs.append((folder, json.load(handle)))

    base_folder, merged = packs[0]
    for folder, data in packs[1:]:
        for key in SHARED:
            if key == 'skeleton':
                same = {k: v for k, v in data[key].items() if k != 'hash'} == {
                    k: v for k, v in merged[key].items() if k != 'hash'}
            else:
                same = data[key] == merged[key]
            if not same:
                raise SystemExit(f'{folder} : `{key}` diffère du premier pack, fusion refusée')
        for name, animation in data['animations'].items():
            if name in merged['animations']:
                raise SystemExit(f'animation `{name}` présente deux fois')
            merged['animations'][name] = animation

    for animation in merged['animations'].values():
        compact_animation(animation, args.decimals, args.tolerance)

    if args.breathe:
        steps = max(8, round(args.breathe_seconds * 6))
        merged['animations'][args.breathe_name] = breathe_animation(
            args.breathe, args.breathe_scale, args.breathe_slots, args.breathe_seconds, steps)

    merged = rounder(args.decimals)(merged)

    os.makedirs(args.output, exist_ok=True)
    out_path = os.path.join(args.output, 'skeleton.json')
    with open(out_path, 'w', encoding='utf-8') as handle:
        json.dump(merged, handle, separators=(',', ':'))
    for name in os.listdir(base_folder):
        if name.endswith(('.atlas', '.png', '.webp')):
            shutil.copy2(os.path.join(base_folder, name), os.path.join(args.output, name))

    before = sum(os.path.getsize(os.path.join(f, 'skeleton.json')) for f, _ in packs)
    print(f'{len(merged["animations"])} animations : {", ".join(merged["animations"])}')
    print(f'JSON : {before / 1e6:.1f} Mo -> {os.path.getsize(out_path) / 1e6:.1f} Mo')


if __name__ == '__main__':
    main()
