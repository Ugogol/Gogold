"""Prépare le Spine du SUPER WILD pour le jeu.

    python -I apps/bite-bloom/rig/super_wild.py

Source : livraison « Bite_Bloom_Super_Wild_Spine42 » (Spine 4.2, un maillage,
animations idle / land / win / clear), copiée telle quelle dans
`source-assets/bite-bloom/symbols/super-wild-spine-v1/delivered/superWild/`.

Écrit :
  static/assets/spines/super-wild/super-wild.{json,atlas,webp}
  static/assets/sprites/ui/super-wild.webp   (pose fixe : vol, règles, chargement, achat)

Ce que le script change, et rien d'autre :
  - `win` est renommée `hit` : c'est le nom que jouent les symboles premium
    (`PREMIUM_MOTION.byState`), le Super Wild passe par le même chemin ;
  - la page 1024 est réduite à 640 (WebP q90) : le symbole ne dépasse pas
    ~560 px à l'écran ; l'atlas est réécrit, `pma: false` ;
  - AMPLITUDES relevées (`MOTION_GAIN`) : livré, le repos ne bougeait que de
    1,3 % de la taille du symbole et le gain de 5,8 % (mesure `spine-core`) —
    le défaut « symbols are static ». Les clés sont multipliées, les temps et
    les événements ne changent pas ; le plissement des yeux (`squint`) est
    moins amplifié, pour ne pas déformer le visage ;
  - nombres du JSON arrondis (3 décimales ; `uvs` et `time` à 6, voir
    docs/ASSETS.md « ne jamais arrondir les coordonnées de texture ») ;
  - la pose fixe est RECADRÉE au centre (`SPRITE_CROP`) avant réduction à 384 :
    le dessin y occupe la même part que dans l'ancien visuel (≈ 92 %), les
    mises en page qui l'utilisent ne bougent pas. Le Spine reçoit le même
    rapport par `PREMIUM_SPINES.SW.fit`.
"""

import json
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
SOURCE = os.path.join(REPO, "source-assets", "bite-bloom", "symbols", "super-wild-spine-v1", "delivered", "superWild")
STATIC = os.path.join(HERE, "..", "static", "assets")

PAGE = 640
# Le dessin livré occupe 86 % de sa toile, l'ancien visuel 92-94 % : on garde
# la taille à l'écran. Même valeur que `PREMIUM_SPINES.SW.fit`.
SPRITE_CROP = 1.08
SPRITE = 384
PRECISE_KEYS = {"uvs", "time"}
# animation -> (gain des os, gain de l'os `squint`). `land` et `clear` restent livrés.
MOTION_GAIN = {"idle": (3.0, 1.5), "win": (1.7, 1.0)}


def amplify(animation, gain, squint_gain):
    for bone, channels in animation.get("bones", {}).items():
        g = squint_gain if bone == "squint" else gain
        for name, keys in channels.items():
            rest = 1.0 if name == "scale" else 0.0
            for key in keys:
                for field in ("value", "x", "y"):
                    if field in key:
                        key[field] = rest + (key[field] - rest) * g


def rounded(value, key=None):
    if isinstance(value, float):
        return round(value, 6 if key in PRECISE_KEYS else 3)
    if isinstance(value, list):
        return [rounded(v, key) for v in value]
    if isinstance(value, dict):
        return {k: rounded(v, k) for k, v in value.items()}
    return value


def resize(image, size):
    return image.convert("RGBa").resize((size, size), Image.LANCZOS).convert("RGBA")


def main():
    data = json.load(open(os.path.join(SOURCE, "spine", "superWild.json"), encoding="utf-8"))
    assert data["skeleton"]["spine"].startswith("4.2"), data["skeleton"]["spine"]
    assert "constraints" not in data
    for name, (gain, squint_gain) in MOTION_GAIN.items():
        amplify(data["animations"][name], gain, squint_gain)
    data["animations"]["hit"] = data["animations"].pop("win")
    assert set(data["animations"]) == {"idle", "land", "hit", "clear"}, list(data["animations"])
    data["skeleton"].pop("images", None)
    data = rounded(data)

    out = os.path.join(STATIC, "spines", "super-wild")
    os.makedirs(out, exist_ok=True)
    json.dump(data, open(os.path.join(out, "super-wild.json"), "w", encoding="utf-8"), separators=(",", ":"))

    page = Image.open(os.path.join(SOURCE, "spine", "superWild.png")).convert("RGBA")
    assert page.size == (1024, 1024), page.size
    resize(page, PAGE).save(os.path.join(out, "super-wild.webp"), quality=90, method=6)
    atlas = [
        "super-wild.webp", f"size: {PAGE}, {PAGE}", "format: RGBA8888", "filter: Linear, Linear", "repeat: none", "pma: false",
        "superWild", "  rotate: false", "  xy: 0, 0", f"  size: {PAGE}, {PAGE}", f"  orig: {PAGE}, {PAGE}", "  offset: 0, 0", "  index: -1", "",
    ]
    open(os.path.join(out, "super-wild.atlas"), "w", encoding="utf-8", newline="\n").write("\n".join(atlas))

    still = Image.open(os.path.join(SOURCE, "static", "superWild.png")).convert("RGBA")
    side = round(still.width / SPRITE_CROP)
    margin = (still.width - side) // 2
    crop = still.crop((margin, margin, margin + side, margin + side))
    resize(crop, SPRITE).save(os.path.join(STATIC, "sprites", "ui", "super-wild.webp"), quality=92, method=6)

    for name in ("super-wild.json", "super-wild.atlas", "super-wild.webp"):
        print(f"spines/super-wild/{name}: {os.path.getsize(os.path.join(out, name)) // 1024} Ko")
    print(f"sprites/ui/super-wild.webp: {os.path.getsize(os.path.join(STATIC, 'sprites', 'ui', 'super-wild.webp')) // 1024} Ko")


if __name__ == "__main__":
    main()
