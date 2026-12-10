"""Prépare un Spine 4.2 livré pour le runtime.

Par défaut : page de texture réduite (`--scale`, défaut 0,5) et réécrite en
WebP, atlas réécrit, JSON compacté sans le chemin `images`. Les tailles
d'affichage restent celles du squelette : seuls les UV changent.

    python tooling/assets/prepare-spine.py --src <dossier livré> --out <dossier runtime> [--scale 0.5]

Deux options pour les Spines livrés en basse définition ou « par poses » :

  --upscale N --esrgan <realesrgan-ncnn-vulkan.exe>
      chaque région est agrandie ×N (Real-ESRGAN `realesrgan-x4plus`, puis
      Lanczos) et toutes sont rangées sur la plus petite page possible. Aucun
      dessin n'est ajouté : c'est la même image, plus définie.

  --crossfade S
      quand un slot CHANGE DE DESSIN (timeline `attachment`), le nouveau dessin
      apparaît en fondu sur S secondes PAR-DESSUS l'ancien, qui reste dessous
      puis s'efface (slot fantôme `<slot>__prev`, juste derrière). Un
      changement sec de pose se lisait comme une saccade.

Le dossier livré contient `<nom>.json`, `<nom>.atlas` et sa ou ses pages (sans
`--upscale`, toutes les pages de l'atlas sont réduites, chacune sous son nom
livré en `.webp`). Pour les
premiums, qui demandent en plus `idle` / `land` / `clear`, voir `premium-spine.py`.
"""

import argparse
import copy
import json
import os
import re
import shutil
import subprocess
import tempfile

from PIL import Image


def scale_atlas(text, factor):
    """Réécrit `size`, `bounds` et `offsets` (format 4.x) pour une page réduite."""

    def nums(m, key):
        values = [str(round(int(v) * factor)) for v in m.group(2).split(",")]
        return f"{m.group(1)}{key}: {', '.join(values)}"

    text = re.sub(r"^(\s*)bounds: ([\d, ]+)$", lambda m: nums(m, "bounds"), text, flags=re.M)
    text = re.sub(r"^(\s*)offsets: ([\d, ]+)$", lambda m: nums(m, "offsets"), text, flags=re.M)
    text = re.sub(r"^()size: ([\d, ]+)$", lambda m: nums(m, "size"), text, flags=re.M)
    return text


def parse_regions(atlas):
    """Régions d'un atlas 4.x à page unique : nom, bounds, lignes d'origine."""
    regions = []
    for m in re.finditer(r"^(\S[^\n]*)\n  bounds: (\d+), (\d+), (\d+), (\d+)\n((?:  [^\n]*\n?)*)", atlas, flags=re.M):
        name = m.group(1).strip()
        x, y, w, h = map(int, m.group(2, 3, 4, 5))
        extra = [line for line in m.group(6).splitlines() if line.strip()]
        if any(line.strip().startswith(("rotate: true", "rotate: 90", "offsets")) for line in extra):
            raise SystemExit(f"région {name} : rotation/trim non gérés par --upscale")
        regions.append((name, x, y, w, h))
    return regions


def skyline(sizes, width, gap):
    """Range des rectangles sur une page de largeur fixe, au plus bas puis au plus à gauche.

    La « ligne d'horizon » est la suite des hauteurs déjà occupées, colonne
    par colonne (segments `[x, w, y]`). Renvoie les positions et la hauteur.
    """
    line, placed = [[0, width, 0]], {}
    for i in sorted(range(len(sizes)), key=lambda i: (-sizes[i][1], -sizes[i][0])):
        w, h = sizes[i][0] + gap, sizes[i][1] + gap
        best = None
        for start in range(len(line)):
            x, span, top, j = line[start][0], 0, 0, start
            while span < w and j < len(line):
                top, span, j = max(top, line[j][2]), span + line[j][1], j + 1
            if span >= w and (best is None or (top, x) < best[:2]):
                best = (top, x)
        if best is None:
            return None, None
        top, x = best
        placed[i] = (x + gap, top + gap)
        # Le rectangle remplace la ligne sous lui ; le reste du dernier segment survit.
        rest, cut = [], x + w
        for sx, sw, sy in line:
            if sx + sw <= x or sx >= cut:
                rest.append([sx, sw, sy])
                continue
            if sx < x:
                rest.append([sx, x - sx, sy])
            if sx + sw > cut:
                rest.append([cut, sx + sw - cut, sy])
        rest.append([x, w, top + h])
        line = sorted(rest)
    return placed, max(y for _, _, y in line) + gap


def pack(sizes, gap=4, max_width=4096):
    """Page la plus petite (en surface) qui contient toutes les régions, 4096 de large au plus.

    Les anciennes étagères laissaient vide tout le dessous des petites régions
    rangées à côté d'une grande (la peinture d'un décor) : page à moitié vide,
    mémoire GPU gâchée. On essaie toutes les largeurs utiles, par pas de 4.
    """
    widest = max(w for w, _ in sizes) + 2 * gap
    best = None
    for width in range(widest, max_width + 1, 4):
        placed, height = skyline(sizes, width, gap)
        if placed is None:
            continue
        used = max(x + sizes[i][0] for i, (x, _) in placed.items()) + gap
        if best is None or used * height < best[1][0] * best[1][1]:
            best = (placed, (used, height))
    return best


def upscale_page(src_dir, page, atlas, factor, esrgan, out_dir, webp):
    """Agrandit chaque région ×factor (Real-ESRGAN puis Lanczos) et les range sur une page neuve."""
    image = Image.open(os.path.join(src_dir, page)).convert("RGBA")
    regions = parse_regions(atlas)
    pad = 4
    work = tempfile.mkdtemp()
    src, dst = os.path.join(work, "in"), os.path.join(work, "out")
    os.makedirs(src)
    os.makedirs(dst)
    for i, (_, x, y, w, h) in enumerate(regions):
        cell = Image.new("RGBA", (w + 2 * pad, h + 2 * pad))
        cell.paste(image.crop((x, y, x + w, y + h)), (pad, pad))
        cell.save(os.path.join(src, f"{i:03d}.png"))
    models = os.path.join(os.path.dirname(esrgan), "models")
    # UNE région par appel : en lot, le GPU peut décrocher (« vkQueueSubmit /
    # vkWaitForFences failed -4 ») et toutes les images suivantes sortent VIDES
    # sans erreur — constaté sur `power-split`. Une région ratée est refaite en
    # changeant la taille de tuile (0 = automatique), qui suffit à l'éviter.
    for i, (_, _, _, w, h) in enumerate(regions):
        name = f"{i:03d}.png"
        for tile in ("0", "400", "256", "0", "128"):
            subprocess.run([esrgan, "-i", os.path.join(src, name), "-o", os.path.join(dst, name),
                            "-n", "realesrgan-x4plus", "-s", "4", "-t", tile, "-m", models],
                           check=True, capture_output=True)
            out = Image.open(os.path.join(dst, name)).convert("RGBA").getchannel("A")
            drawn = sum(out.point(lambda v: 255 if v > 40 else 0).histogram()[255:])
            if drawn > 0.02 * out.width * out.height:
                break
    pieces = []
    for i, (name, _, _, w, h) in enumerate(regions):
        big = Image.open(os.path.join(dst, f"{i:03d}.png")).convert("RGBA")
        big = big.crop((4 * pad, 4 * pad, 4 * (pad + w), 4 * (pad + h)))
        size = (round(w * factor), round(h * factor))
        piece = big.resize(size, Image.LANCZOS)
        # GARDE : Real-ESRGAN peut rendre une image vide sans signaler d'erreur
        # (constaté sur 15 régions de `power-split`). On compare la surface
        # dessinée avant / après, et on refuse un résultat qui l'a perdue.
        x0, y0 = regions[i][1], regions[i][2]
        drawn = lambda img: sum(img.getchannel("A").point(lambda v: 255 if v > 40 else 0).histogram()[255:]) / (img.width * img.height)
        before = drawn(image.crop((x0, y0, x0 + w, y0 + h)))
        after = drawn(piece)
        if abs(before - after) > 0.08:
            raise SystemExit(f"région {name} : agrandissement raté (surface dessinée {before:.2f} -> {after:.2f})")
        pieces.append((name, piece))
    shutil.rmtree(work, ignore_errors=True)

    placed, (width, height) = pack([piece.size for _, piece in pieces])
    sheet = Image.new("RGBA", (width, height))
    lines = [webp, f"size: {width}, {height}", "format: RGBA8888", "filter: Linear, Linear", "repeat: none", "pma: false"]
    for i, (name, piece) in enumerate(pieces):
        px, py = placed[i]
        sheet.paste(piece, (px, py))
        lines += [name, f"  bounds: {px}, {py}, {piece.width}, {piece.height}", "  rotate: false", "  index: -1"]
    sheet.save(os.path.join(out_dir, webp), "WEBP", quality=92, method=6, alpha_quality=100)
    return "\n".join(lines) + "\n", (width, height)


def crossfade(data, seconds):
    """Fondu entre les dessins successifs de chaque slot (slot fantôme `<slot>__prev` juste derrière)."""
    for animation in data["animations"].values():
        timelines = animation.get("slots", {})
        for slot_name in list(timelines):
            keys = timelines[slot_name].get("attachment")
            if not keys or len(keys) < 2:
                continue
            ghost = f"{slot_name}__prev"
            if not any(s["name"] == ghost for s in data["slots"]):
                index = next(i for i, s in enumerate(data["slots"]) if s["name"] == slot_name)
                slot = copy.deepcopy(data["slots"][index])
                slot["name"] = ghost
                slot.pop("attachment", None)
                data["slots"].insert(index, slot)
                for skin in data["skins"]:
                    if slot_name in skin["attachments"]:
                        skin["attachments"][ghost] = copy.deepcopy(skin["attachments"][slot_name])
            # `stepped` : la valeur est TENUE jusqu'à la clé suivante — sans lui, Spine
            # interpolerait l'opacité d'un changement de pose au suivant.
            ghost_keys = [{"time": 0, "name": None}]
            alpha = [{"time": 0, "value": 1, "curve": "stepped"}]
            ghost_alpha = [{"time": 0, "value": 0, "curve": "stepped"}]
            for previous, key in zip(keys, keys[1:]):
                t = key.get("time", 0)
                end = round(t + seconds, 4)
                ghost_keys.append({"time": t, "name": previous.get("name")})
                ghost_keys.append({"time": end, "name": None})
                # Le nouveau dessin monte de 0 à 1 par-dessus l'ancien, qui s'efface en fin de fondu.
                alpha += [{"time": t, "value": 0}, {"time": end, "value": 1, "curve": "stepped"}]
                ghost_alpha += [
                    {"time": t, "value": 1},
                    {"time": round(t + seconds * 0.6, 4), "value": 1},
                    {"time": end, "value": 0, "curve": "stepped"},
                ]
            timelines[ghost] = {"attachment": ghost_keys, "alpha": ghost_alpha}
            if "alpha" not in timelines[slot_name] and "rgba" not in timelines[slot_name]:
                timelines[slot_name]["alpha"] = alpha
    return data


def round_numbers(node, key=None):
    """Arrondit les flottants : UV à 1e-5 (0,04 px sur une page de 4096), le reste au centième.

    Les exports livrés écrivent une quinzaine de décimales ; le JSON doublait de
    poids avec les maillages recopiés par `--crossfade`.
    """
    if isinstance(node, float):
        return round(node, 5 if key == "uvs" else 2)
    if isinstance(node, list):
        return [round_numbers(v, key) for v in node]
    if isinstance(node, dict):
        return {k: round_numbers(v, k) for k, v in node.items()}
    return node


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--scale", type=float, default=0.5)
    parser.add_argument("--upscale", type=float, default=0)
    parser.add_argument("--esrgan")
    parser.add_argument("--crossfade", type=float, default=0)
    args = parser.parse_args()

    name = os.path.basename(os.path.normpath(args.src))
    data = json.load(open(os.path.join(args.src, f"{name}.json"), encoding="utf-8"))
    data["skeleton"].pop("images", None)
    if args.crossfade:
        crossfade(data, args.crossfade)
    data = round_numbers(data)
    os.makedirs(args.out, exist_ok=True)
    json.dump(data, open(os.path.join(args.out, f"{name}.json"), "w", encoding="utf-8"), separators=(",", ":"))

    atlas = open(os.path.join(args.src, f"{name}.atlas"), encoding="utf-8").read().replace("\r\n", "\n")
    # Pages : la première ligne, puis toute ligne qui suit une ligne vide (format 4.x).
    pages = [block.split("\n")[0].strip() for block in atlas.strip().split("\n\n")]
    if args.upscale:
        if len(pages) > 1:
            raise SystemExit(f"{name} : --upscale ne gère qu'une page ({len(pages)} livrées)")
        page, webp = pages[0], pages[0].rsplit(".", 1)[0] + ".webp"
        atlas, size = upscale_page(args.src, page, atlas, args.upscale, args.esrgan, args.out, webp)
        before = Image.open(os.path.join(args.src, page)).size
        print(f"{name}: texture {before} -> {size}, {os.path.getsize(os.path.join(args.out, webp)) // 1024} Ko")
    else:
        # Chaque page garde son nom livré, en .webp : l'atlas les nomme toutes.
        for page in pages:
            webp = page.rsplit(".", 1)[0] + ".webp"
            image = Image.open(os.path.join(args.src, page)).convert("RGBA")
            size = (round(image.width * args.scale), round(image.height * args.scale))
            image.resize(size, Image.LANCZOS).save(os.path.join(args.out, webp), "WEBP", quality=90, method=6, alpha_quality=100)
            atlas = re.sub(rf"^{re.escape(page)}$", webp, atlas, count=1, flags=re.M)
            print(f"{name}: texture {page} {image.size} -> {size}, {os.path.getsize(os.path.join(args.out, webp)) // 1024} Ko")
        atlas = scale_atlas(atlas, args.scale)
    open(os.path.join(args.out, f"{name}.atlas"), "w", encoding="utf-8", newline="\n").write(atlas)


if __name__ == "__main__":
    main()
