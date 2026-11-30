"""Rig de symboles Spine par DÉFORMATION DE MAILLAGE — sans découpe d'image.

Le pack livre chaque symbole comme UN maillage (une image) lié à quelques os.
Ce script lui donne un vrai rig, sans redessiner une seule ligne :

1. le maillage est refait en grille fine (`grid` × `grid` sommets) ;
2. chaque PARTIE du dessin (mâchoire, pétale, aile, feuille…) reçoit un os,
   placé à son articulation, et un MASQUE doux qui dit quels sommets il porte ;
3. les sommets sont pondérés par ces masques (jusqu'à 4 os par sommet, le
   reste sur l'os `symbol`) : le dessin se plie, s'étire et se tasse comme une
   matière continue — aucune pièce ne se détache, donc aucun trou à combler ;
4. les animations sont des FONCTIONS du temps (une par état : idle, win,
   land, clear…) échantillonnées à `fps` images par seconde.

Le fichier de spécification (Python) décrit, symbole par symbole, les parties
et leurs mouvements — c'est lui qui porte la direction d'animation ; ce script
n'en contient aucune.

    python tooling/assets/rig-spine-mesh.py --base <symbols.base.json> \\
        --spec <spec.py> --out <symbols.json>

Ce que la méthode ne fait PAS : révéler une surface que le dessin ne contient
pas (l'intérieur d'une bouche qui s'ouvre, l'œil sous une paupière). Cela
exige une découpe et une reconstruction peintes à la main.
"""

import argparse
import importlib.util
import json
import math


def load_spec(path):
    spec = importlib.util.spec_from_file_location("rig_spec", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def grid_mesh(size, grid):
    """Grille `grid` × `grid` sur un carré `size`, centrée, Y vers le haut.

    Ordre Spine : sommets de l'enveloppe d'abord (sens horaire depuis le coin
    haut-gauche), puis l'intérieur. Retourne positions, uvs, triangles, hull.
    """
    half = size / 2
    step = size / (grid - 1)

    def position(col, row):
        return (-half + col * step, half - row * step)

    hull = []
    for col in range(grid):
        hull.append((col, 0))
    for row in range(1, grid):
        hull.append((grid - 1, row))
    for col in range(grid - 2, -1, -1):
        hull.append((col, grid - 1))
    for row in range(grid - 2, 0, -1):
        hull.append((0, row))
    interior = [(col, row) for row in range(1, grid - 1) for col in range(1, grid - 1)]
    order = hull + interior
    index = {cell: i for i, cell in enumerate(order)}

    positions = [position(col, row) for col, row in order]
    uvs = []
    for col, row in order:
        uvs += [col / (grid - 1), row / (grid - 1)]
    triangles = []
    for row in range(grid - 1):
        for col in range(grid - 1):
            a, b = index[(col, row)], index[(col + 1, row)]
            c, d = index[(col, row + 1)], index[(col + 1, row + 1)]
            triangles += [a, c, b, b, c, d]
    return positions, uvs, triangles, len(hull)


def world_positions(bones):
    """Position de repos de chaque os dans le repère du squelette (ni rotation ni échelle)."""
    out = {}
    for bone in bones:
        parent = bone.get("parent")
        px, py = out.get(parent, (0.0, 0.0)) if parent else (0.0, 0.0)
        out[bone["name"]] = (px + bone.get("x", 0.0), py + bone.get("y", 0.0))
    return out


def weighted_vertices(positions, parts, bone_index, bone_world):
    """Sommets pondérés Spine : `count, (bone, x, y, w)*count` par sommet."""
    data = []
    for x, y in positions:
        weights = []
        remaining = 1.0
        # Les parties ENFANTS d'abord : une mâchoire prend ses sommets avant la tête.
        for part in parts:
            w = max(0.0, min(1.0, part["mask"](x, y))) * remaining
            if w > 0.004:
                weights.append((part["bone"], w))
                remaining -= w
        weights.append(("symbol", max(0.0, remaining)))
        weights = sorted(weights, key=lambda item: -item[1])[:4]
        total = sum(w for _, w in weights) or 1.0
        data.append(len(weights))
        for name, w in weights:
            bx, by = bone_world[name]
            data += [bone_index[name], round(x - bx, 3), round(y - by, 3), round(w / total, 4)]
    return data


def bake(motion, duration, fps, bones):
    """Échantillonne une fonction `motion(t) -> {os: {rotate,x,y,sx,sy}}` en timelines Spine."""
    steps = max(1, round(duration * fps))
    times = [round(duration * i / steps, 4) for i in range(steps + 1)]
    samples = [motion(t) for t in times]
    timelines = {}
    alpha = []
    events = []
    for bone in bones:
        rotate, translate, scale = [], [], []
        for t, sample in zip(times, samples):
            pose = sample.get(bone, {})
            rotate.append({"time": t, "value": round(pose.get("rotate", 0.0), 3)})
            translate.append({"time": t, "x": round(pose.get("x", 0.0), 3), "y": round(pose.get("y", 0.0), 3)})
            scale.append({"time": t, "x": round(pose.get("sx", 1.0), 4), "y": round(pose.get("sy", 1.0), 4)})
        channels = {}
        if any(k["value"] != 0 for k in rotate):
            channels["rotate"] = rotate
        if any(k["x"] != 0 or k["y"] != 0 for k in translate):
            channels["translate"] = translate
        if any(k["x"] != 1 or k["y"] != 1 for k in scale):
            channels["scale"] = scale
        if channels:
            timelines[bone] = channels
    for t, sample in zip(times, samples):
        if "alpha" in sample:
            a = max(0, min(255, round(sample["alpha"] * 255)))
            alpha.append({"time": t, "color": f"ffffff{a:02x}"})
    return timelines, alpha


def main():
    parser = argparse.ArgumentParser(description="Rig de symboles par déformation de maillage")
    parser.add_argument("--base", required=True)
    parser.add_argument("--spec", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    data = json.load(open(args.base, encoding="utf-8"))
    spec = load_spec(args.spec)
    grid = getattr(spec, "GRID", 17)
    fps = getattr(spec, "FPS", 30)
    size = data["skeleton"]["width"]

    # Os : ceux du pack, puis ceux de chaque symbole (enfants de `symbol` ou d'une autre partie).
    bones = [b for b in data["bones"]]
    for skin_name, skin in spec.SKINS.items():
        for part in skin["parts"]:
            parent = part.get("parent", "symbol")
            parent_world = world_positions(bones).get(parent, (0, 0))
            px, py = part["pivot"]
            bones.append(
                {"name": part["bone"], "parent": parent, "x": px - parent_world[0], "y": py - parent_world[1]}
            )
    data["bones"] = bones
    bone_index = {b["name"]: i for i, b in enumerate(bones)}
    bone_world = world_positions(bones)

    positions, uvs, triangles, hull = grid_mesh(size, grid)
    for skin in data["skins"]:
        if skin["name"] not in spec.SKINS:
            continue
        attachment = skin["attachments"]["symbol"]["symbol"]
        parts = spec.SKINS[skin["name"]]["parts"]
        attachment.update(
            {
                "uvs": [round(u, 5) for u in uvs],
                "triangles": triangles,
                "hull": hull,
                "vertices": weighted_vertices(positions, parts, bone_index, bone_world),
            }
        )
        attachment.pop("edges", None)

    # Animations : `<état>_<symbole>`, les communes du pack restent pour les autres skins.
    for skin_name, skin in spec.SKINS.items():
        own = ["symbol"] + [p["bone"] for p in skin["parts"]]
        for state, (duration, motion, *extra) in skin["animations"].items():
            timelines, alpha = bake(motion, duration, fps, own)
            animation = {"bones": timelines}
            if alpha:
                animation["slots"] = {"symbol": {"rgba": alpha}}
            event = extra[0] if extra else None
            if event:
                animation["events"] = [{"time": round(event[1], 3), "name": event[0]}]
            data["animations"][f"{state}_{skin_name}"] = animation

    json.dump(data, open(args.out, "w", encoding="utf-8"), separators=(",", ":"))
    counts = {name: len(skin["parts"]) for name, skin in spec.SKINS.items()}
    print(f"{args.out}: grille {grid}×{grid}, os par symbole {counts}, {len(data['animations'])} animations")


if __name__ == "__main__":
    main()
