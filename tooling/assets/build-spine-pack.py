#!/usr/bin/env python3
"""Prépare un pack Spine livré pour le runtime : encode les pages et renomme.

Un pack sort d'un DCC avec les noms du graphiste (« fond clean .png », espace
compris) et des textures PNG. Le runtime attend la convention Stake observée
dans `apps/lines/static/assets/spines/` : un dossier en camelCase, un atlas et
des pages qui portent le nom de base du dossier, en WebP.

    python tooling/assets/build-spine-pack.py \\
        --source "anims test/background_json" \\
        --output apps/bite-bloom/static/assets/spines/background \\
        --name background

Trois points qui ne s'improvisent pas :

  `pma:true` CASSE LE RENDU DANS CE PIPELINE
  Les deux packs livrés déclarent `pma:true`. Tel quel, le fond se dessine avec
  d'énormes aplats magenta là où l'atlas ne contient que du bleu-vert : PIXI
  prépare déjà la texture pour lui-même, et le blend prémultiplié que le drapeau
  impose à spine-pixi s'applique une seconde fois. Aucun atlas d'`apps/lines` ne
  déclare `pma`. On écrit donc `pma:false`, ce qui rend correctement — vérifié à
  l'écran. `--keep-pma` conserve la valeur livrée pour refaire la comparaison.

  Corollaire : sans contrainte d'alpha prémultiplié, l'encodage AVEC PERTE
  redevient sûr, et il divise le poids par près de quatre sur le fond. Un pack
  dont on garde `pma:true` passe en revanche en lossless d'office, car un lossy
  briserait la relation RGB <= A sur les bords et cernerait chaque découpe d'un
  liseré clair.

  PAGES MULTIPLES
  Un atlas peut déclarer plusieurs pages, chacune avec son propre en-tête. Elles
  sont renommées `<name>.webp`, `<name>_2.webp`… dans l'ordre de déclaration, et
  l'atlas est réécrit en conséquence. `scale:` est conservé tel quel : il décrit
  le rapport entre la texture et les coordonnées du squelette.

  CE QUE LE RUNTIME NE LIRA PAS
  Le runtime intégré est en 4.2.74. Un squelette 4.3 se parse sans erreur, mais
  4.3 regroupe IK, transform, path et physics dans une section `constraints` que
  le parser 4.2 ne lit pas — il cherche `ik`, `transform`, `path`, `physics`.
  Les contraintes sont donc perdues EN SILENCE. Le script les compte et le dit :
  à toi de juger si l'animation survit sans elles. De même, un squelette 4.0 ou
  antérieur nomme `angle` la clé des timelines de rotation, que 4.1+ appelle
  `value` ; celle-là est convertie, elle est sans ambiguïté.
"""

import argparse
import json
import os
import shutil

from PIL import Image

IMAGE_SUFFIXES = ('.png', '.webp', '.jpg', '.jpeg')

# Timelines à une seule valeur : `angle` (<= 4.0) y est devenu `value` (>= 4.1).
ONE_VALUE_TIMELINES = ('rotate', 'translatex', 'translatey', 'scalex', 'scaley', 'shearx', 'sheary')


def read_atlas(path):
    """Découpe un atlas en pages : [(en-tête, [lignes de régions]), ...]."""
    lines = open(path, encoding='utf-8').read().splitlines()
    pages = []
    index = 0
    while index < len(lines):
        line = lines[index]
        if not line.strip():
            index += 1
            continue
        # Une page commence par son nom de fichier, suivi de ses propriétés.
        if line.strip().lower().endswith(IMAGE_SUFFIXES) and ':' not in line:
            header = [line.strip()]
            index += 1
            while index < len(lines) and ':' in lines[index] and not lines[index].startswith((' ', '\t')):
                header.append(lines[index].strip())
                index += 1
            pages.append((header, []))
            continue
        pages[-1][1].append(line)
        index += 1
    return pages


def page_filename(name, position):
    return f'{name}.webp' if position == 0 else f'{name}_{position + 1}.webp'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, help='dossier du pack livré')
    parser.add_argument('--output', required=True, help='dossier du pack runtime')
    parser.add_argument('--name', required=True, help='nom de base du pack produit')
    parser.add_argument('--quality', type=int, default=90, help='qualité WebP si lossy (défaut 90)')
    parser.add_argument('--keep-pma', action='store_true',
                        help='conserver le `pma` livré au lieu de le forcer à false')
    args = parser.parse_args()

    entries = os.listdir(args.source)
    atlas_path = os.path.join(args.source, next(f for f in entries if f.endswith('.atlas')))
    skeleton_path = os.path.join(args.source, next(f for f in entries if f.endswith('.json')))

    pages = read_atlas(atlas_path)
    os.makedirs(args.output, exist_ok=True)

    out_lines = []
    total_before = total_after = 0
    for position, (header, regions) in enumerate(pages):
        source_image = os.path.join(args.source, header[0])
        properties = dict(
            (part.split(':', 1)[0].strip(), part.split(':', 1)[1].strip())
            for part in header[1:] if ':' in part
        )
        declared_pma = properties.get('pma', 'false').lower() == 'true'
        # Le drapeau qui finira dans l'atlas produit, et donc le seul qui compte
        # pour le choix de l'encodage.
        effective_pma = declared_pma and args.keep_pma
        lossless = effective_pma

        target_name = page_filename(args.name, position)
        image = Image.open(source_image).convert('RGBA')
        options = dict(lossless=True, method=6) if lossless else dict(
            quality=args.quality, method=6, exact=True)
        image.save(os.path.join(args.output, target_name), 'WEBP', **options)

        total_before += os.path.getsize(source_image)
        total_after += os.path.getsize(os.path.join(args.output, target_name))
        print('page %d  %-22s -> %-24s %-14s %dx%d  pma:%s'
              % (position + 1, header[0], target_name,
                 'lossless (pma)' if lossless else f'q{args.quality}', *image.size,
                 str(effective_pma).lower()))

        # Une ligne vide sépare deux pages. Sans elle, le parser lit le nom de la
        # page suivante comme une région de la page courante : l'atlas se charge
        # sans erreur, avec une page de moins et une région fantôme.
        if position:
            out_lines.append('')
        out_lines.append(target_name)
        for line in header[1:]:
            key = line.split(':', 1)[0].strip()
            out_lines.append(f'pma:{str(effective_pma).lower()}' if key == 'pma' else line)
        if declared_pma and not effective_pma and not any(
                l.split(':', 1)[0].strip() == 'pma' for l in header[1:]):
            out_lines.append('pma:false')
        out_lines.extend(regions)

    open(os.path.join(args.output, args.name + '.atlas'), 'w',
         encoding='utf-8', newline='\n').write('\n'.join(out_lines) + '\n')

    # --- squelette ----------------------------------------------------------
    skeleton = json.load(open(skeleton_path, encoding='utf-8'))

    renamed = 0
    for animation in skeleton.get('animations', {}).values():
        for timelines in animation.get('bones', {}).values():
            for timeline_name, frames in timelines.items():
                if timeline_name not in ONE_VALUE_TIMELINES:
                    continue
                for frame in frames:
                    if 'angle' in frame and 'value' not in frame:
                        frame['value'] = frame.pop('angle')
                        renamed += 1

    json.dump(skeleton, open(os.path.join(args.output, args.name + '.json'), 'w',
                             encoding='utf-8', newline='\n'), separators=(',', ':'))

    print('\ntextures %.2f MB -> %.2f MB   (%d page%s)'
          % (total_before / 1024 / 1024, total_after / 1024 / 1024,
             len(pages), 's' if len(pages) > 1 else ''))
    version = skeleton.get('skeleton', {}).get('spine', '?')
    print('squelette %s, %.1f KB, animations : %s'
          % (version, os.path.getsize(os.path.join(args.output, args.name + '.json')) / 1024,
             ', '.join(skeleton.get('animations', {}))))
    if renamed:
        print('rotations %d clés `angle` converties en `value`' % renamed)

    constraints = skeleton.get('constraints')
    if constraints:
        kinds = {}
        for item in constraints:
            kinds[item.get('type', '?')] = kinds.get(item.get('type', '?'), 0) + 1
        # Pas de caractère hors cp1252 ici : la console Windows par défaut ne
        # sait pas l'encoder et le script mourrait sur son propre avertissement.
        print('\n/!\\ %d contraintes dans une section `constraints` (format 4.3) : %s'
              % (len(constraints), ', '.join(f'{v} {k}' for k, v in sorted(kinds.items()))))
        print('    Le runtime 4.2.74 ne lit pas cette section - elles seront IGNOREES,')
        print('    sans erreur. Verifier a l\'ecran ce que l\'animation perd.')


if __name__ == '__main__':
    main()
