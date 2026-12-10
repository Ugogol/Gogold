#!/usr/bin/env python3
"""EYE SEE YOU — paupières Graphite du bonus (patch GOGOLD du rig des yeux).

    python apps/eye-see-you/scripts/add-graphite-lids.py

POURQUOI. Pendant les free spins, le fond passe en palette Graphite (gris
chaud, `palettes-bonus.json`, slot de contrôle `fond_bonus`) mais la DA n'a
livré de variante de paupière que pour Éclipse et les trois pouvoirs : les
paupières de base, peintes en violet, restaient violettes sur le fond gris
(« yeux violets » dans le bonus). La notice P2 prévoit ce cas (« variante
locale de yeux.json (p. ex. slots Graphite) … juste avant *_eclipse »).

CE QUE FAIT LE SCRIPT, sur les fichiers RUNTIME de `static/assets/spines/scene/`
(rejouable : il remplace ce qu'il a déjà ajouté) :

  graphiteLids.webp  les 4 paupières de base, recolorées : la luminance de la
                     peinture violette est reportée sur la rampe de gris de la
                     référence Graphite livrée (`07 - Sources de retouche/
                     Fond_3340x1864/fond-bonus-Graphite-reference.webp`) ;
                     alpha et dessin intacts, même densité que la page source
  scene.atlas        page `graphiteLids.webp` ajoutée à la fin
  yeux.json          slots `<paupière>_bonus` (alpha 0) juste avant
                     `<paupière>_eclipse`, attachements = copies des maillages
                     de base (mêmes os, mêmes poids : clignements et regards
                     identiques)

Le jeu règle leur alpha avec celui de `fond_bonus` (`SceneDirector.svelte`).
Éclipse et les pouvoirs restent devant : ordre de dessin inchangé pour eux.
"""

import json
import os
import re

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SCENE = os.path.join(HERE, "..", "static", "assets", "spines", "scene")
PAGE = "graphiteLids.webp"
LIDS = ("gauche_paupiere_haute", "droit_paupiere_haute", "gauche_paupiere_basse", "droit_paupiere_basse")
SUFFIX = "_bonus"

# Rampe relevée sur la référence Graphite autour des yeux (percentiles de
# luminance : fond 2 %, volutes 50–98 %). Le noir de la paupière va au fond,
# le violet le plus vif au gris clair des volutes.
DARK = np.array([18.0, 16.0, 14.0])
LIGHT = np.array([128.0, 117.0, 104.0])
LUMA = np.array([0.2126, 0.7152, 0.0722])
PAD = 3


def parse_atlas(text: str) -> list[tuple[str, list[str], dict[str, dict[str, str]]]]:
    """Pages de l'atlas : (nom, lignes d'en-tête, régions {nom: {clé: valeur}})."""
    pages = []
    for block in re.split(r"\n\s*\n", text.strip()):
        lines = block.split("\n")
        name, header, regions, current = lines[0].strip(), [], {}, None
        for line in lines[1:]:
            if ":" not in line:
                current = regions.setdefault(line.strip(), {})
            elif current is None:
                header.append(line)
            else:
                key, value = line.split(":", 1)
                current[key.strip()] = value.strip()
        pages.append((name, header, regions))
    return pages


def recolor(region: Image.Image) -> Image.Image:
    rgba = np.asarray(region.convert("RGBA")).astype(np.float64)
    luma = rgba[..., :3] @ LUMA
    opaque = luma[rgba[..., 3] > 250]
    lo, hi = np.percentile(opaque, 1), np.percentile(opaque, 99)
    t = np.clip((luma - lo) / max(hi - lo, 1e-6), 0, 1)[..., None]
    rgb = DARK + (LIGHT - DARK) * t
    out = np.concatenate([rgb, rgba[..., 3:]], axis=-1)
    return Image.fromarray(out.round().clip(0, 255).astype(np.uint8), "RGBA")


def main() -> None:
    atlas_path, rig_path = os.path.join(SCENE, "scene.atlas"), os.path.join(SCENE, "yeux.json")
    with open(atlas_path, encoding="utf-8") as handle:
        pages = [page for page in parse_atlas(handle.read().replace("\r\n", "\n")) if page[0] != PAGE]

    # Régions de base : page source et rectangle (non tournées dans cet atlas).
    crops = []
    for lid in LIDS:
        page, region = next((name, regions[lid]) for name, _, regions in pages if lid in regions)
        assert region.get("rotate", "false") == "false", f"{lid} : région tournée"
        x, y, w, h = (int(v) for v in region["bounds"].split(","))
        assert region.get("offsets", f"0, 0, {w}, {h}").replace(" ", "") == f"0,0,{w},{h}", f"{lid} : région détourée"
        crops.append((lid, recolor(Image.open(os.path.join(SCENE, page)).crop((x, y, x + w, y + h)))))

    # Page 2 × 2, comme `eclipseEyes.webp`.
    col_w = max(image.width for _, image in crops)
    row_h = [max(crops[0][1].height, crops[1][1].height), max(crops[2][1].height, crops[3][1].height)]
    sheet = Image.new("RGBA", (PAD * 3 + col_w * 2, PAD * 3 + sum(row_h)), (0, 0, 0, 0))
    lines = [PAGE, f"size: {sheet.width}, {sheet.height}", "format: RGBA8888", "filter: Linear, Linear", "repeat: none", "pma: false"]
    for i, (lid, image) in enumerate(crops):
        x = PAD + (i % 2) * (col_w + PAD)
        y = PAD + (i // 2) * (row_h[0] + PAD)
        sheet.paste(image, (x, y))
        w, h = image.size
        lines += [lid + SUFFIX, f"  bounds: {x}, {y}, {w}, {h}", f"  offsets: 0, 0, {w}, {h}", "  rotate: false", "  index: -1"]
    sheet.save(os.path.join(SCENE, PAGE), "WEBP", quality=92, method=6, alpha_quality=100)

    # Les pages existantes sont recopiées à l'identique (texte d'origine).
    with open(atlas_path, encoding="utf-8") as handle:
        original = re.split(r"\n\s*\n", handle.read().replace("\r\n", "\n").strip())
    kept = [block for block in original if block.split("\n")[0].strip() != PAGE]
    with open(atlas_path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write("\n\n".join([*kept, "\n".join(lines)]) + "\n")

    with open(rig_path, encoding="utf-8") as handle:
        rig = json.load(handle)
    rig["slots"] = [slot for slot in rig["slots"] if not slot["name"].endswith(SUFFIX) or "_paupiere_" not in slot["name"]]
    skin = next(skin for skin in rig["skins"] if skin["name"] == "default")
    for lid in LIDS:
        skin["attachments"].pop(lid + SUFFIX, None)
        base = next(slot for slot in rig["slots"] if slot["name"] == lid)
        at = next(i for i, slot in enumerate(rig["slots"]) if slot["name"] == lid + "_eclipse")
        rig["slots"].insert(at, {"name": lid + SUFFIX, "bone": base["bone"], "attachment": lid + SUFFIX, "color": "ffffff00"})
        mesh = dict(skin["attachments"][lid][lid])
        mesh["path"] = lid + SUFFIX
        skin["attachments"][lid + SUFFIX] = {lid + SUFFIX: mesh}
    with open(rig_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(rig, handle, ensure_ascii=False, separators=(",", ":"))

    print(f"{PAGE} {sheet.width}×{sheet.height}, {os.path.getsize(os.path.join(SCENE, PAGE)) // 1024} Ko ; 4 slots {SUFFIX}")


if __name__ == "__main__":
    main()
