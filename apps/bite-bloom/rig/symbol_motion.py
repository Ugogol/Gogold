"""Direction d'animation des symboles de BITE BLOOM.

Lu par `tooling/assets/rig-spine-mesh.py`, qui rigge `symbols.base.json` (le rig
d'origine du pack) et écrit `static/assets/spines/symbols/symbols.json` :

    python tooling/assets/rig-spine-mesh.py --base apps/bite-bloom/rig/symbols.base.json \\
        --spec apps/bite-bloom/rig/symbol_motion.py \\
        --out apps/bite-bloom/static/assets/spines/symbols/symbols.json

Repère : celui du maillage, 384 × 384 centré, Y VERS LE HAUT (mesuré sur les
dessins, voir les pivots). Angles en degrés, positif = sens anti-horaire.

Chaque symbole déclare :
  parts       les os à son articulation dessinée, et le masque doux des
              sommets qu'ils portent — ENFANTS AVANT PARENTS (une mâchoire
              prend ses sommets avant la tête) ;
  animations  `état: (durée, fonction(t) -> {os: pose}, [événement])`.

Toutes les animations commencent et finissent EXACTEMENT sur la pose de repos
(sauf `clear`, qui efface) : passer de l'une à l'autre ne fait aucun saut. Les
durées des actions restent celles du pack (land 0,4 s, win ≈ 0,6 s, clear
0,36 s) : la cascade n'est pas rallongée.
"""

import math

GRID = 19
FPS = 30


# ── Outils de masque (repère du maillage, Y vers le haut) ────────────────────
def smoothstep(edge0, edge1, x):
    if edge0 == edge1:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)


def ellipse(cx, cy, rx, ry, soft=0.25):
    """1 dans l'ellipse, 0 dehors, transition douce sur `soft` (en rayon relatif)."""

    def mask(x, y):
        d = math.hypot((x - cx) / rx, (y - cy) / ry)
        return smoothstep(1 + soft, 1 - soft, d)

    return mask


def inside_ring(radius, soft=12):
    """Exclut l'anneau d'épines des symboles premium : il ne bouge jamais."""

    def mask(x, y):
        return smoothstep(radius + soft, radius - soft, math.hypot(x, y))

    return mask


def both(*masks):
    def mask(x, y):
        value = 1.0
        for m in masks:
            value *= m(x, y)
        return value

    return mask


def halfplane(nx, ny, offset, soft=20):
    """1 du côté où `nx*x + ny*y > offset`, transition douce sur `soft`."""

    def mask(x, y):
        return smoothstep(offset - soft, offset + soft, nx * x + ny * y)

    return mask


# ── Outils de mouvement ─────────────────────────────────────────────────────
def ease(u):
    """Cubique entrée-sortie."""
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def keys(t, points):
    """Interpolation douce entre des clés `(temps, valeur)` — pose tenue avant/après."""
    if t <= points[0][0]:
        return points[0][1]
    for (t0, v0), (t1, v1) in zip(points, points[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0))
    return points[-1][1]


def spring(t, t0, amp, freq, damping):
    """Rebond amorti qui démarre à `t0` (0 avant)."""
    if t < t0:
        return 0.0
    u = t - t0
    return amp * math.exp(-damping * u) * math.sin(2 * math.pi * freq * u)


def settle(t, duration, tail=0.12):
    """Facteur qui ramène tout EXACTEMENT au repos sur la fin de l'animation."""
    return 1.0 - smoothstep(duration - tail, duration, t)


def wave(t, period, phase=0.0):
    """Oscillation qui boucle exactement sur `period` (idle)."""
    return math.sin(2 * math.pi * (t / period + phase))


# ═════════════════════════════════════════════════════════════════════════════
# H1 — POD, la plante carnivore dans son anneau d'épines.
#
# Tête ronde, gueule en travers (dents de x −70 à +50, y ≈ 0), lèvre
# inférieure jusqu'à y −45, feuilles basses sous la tête. L'anneau (r ≈ 140)
# reste immobile.
#   pod_jaw     lèvre inférieure, charnière au fond de la gueule (−78, 4)
#   pod_head    toute la tête, pivot au cou (−5, −48)
#   pod_leafL / pod_leafR   feuilles basses, pivot à leur attache
# ═════════════════════════════════════════════════════════════════════════════
POD_RING = inside_ring(128, 22)
POD_PARTS = [
    {
        "bone": "pod_jaw",
        "parent": "pod_head",
        "pivot": (-78, 4),
        "mask": both(ellipse(-6, -22, 90, 34, 0.5), halfplane(0.15, -1, 0, 26), POD_RING),
    },
    {
        "bone": "pod_head",
        "pivot": (-5, -48),
        "mask": both(ellipse(-12, 34, 118, 104, 0.4), POD_RING),
    },
    {
        "bone": "pod_leafL",
        "pivot": (-30, -62),
        "mask": both(ellipse(-62, -88, 70, 48, 0.4), POD_RING),
    },
    {
        "bone": "pod_leafR",
        "pivot": (30, -62),
        "mask": both(ellipse(62, -88, 70, 48, 0.4), POD_RING),
    },
]


def pod_idle(t):
    period = 3.2
    breathe = wave(t, period)
    chew = max(0.0, wave(t, period, 0.15)) ** 3
    return {
        "pod_head": {"rotate": 1.4 * wave(t, period, 0.25), "sx": 1 - 0.012 * breathe, "sy": 1 + 0.018 * breathe},
        "pod_jaw": {"rotate": -3.5 * chew},
        "pod_leafL": {"rotate": 2.2 * wave(t, period, 0.4)},
        "pod_leafR": {"rotate": -2.2 * wave(t, period, 0.55)},
    }


def pod_win(t, duration=0.62):
    """Anticipation (tête qui recule), détente, gueule qui s'ouvre, CLAC, rebond."""
    s = settle(t, duration)
    head_rot = keys(t, [(0, 0), (0.12, 5), (0.24, -6), (0.31, -1.5), (0.42, 0)]) + spring(t, 0.31, -2, 3.2, 7)
    head_sx = keys(t, [(0, 1), (0.12, 1.05), (0.24, 0.96), (0.31, 1.06), (0.42, 1)]) + spring(t, 0.31, 0.02, 3.4, 8)
    head_sy = keys(t, [(0, 1), (0.12, 0.94), (0.24, 1.06), (0.31, 0.93), (0.42, 1)]) + spring(t, 0.31, -0.02, 3.4, 8)
    head_y = keys(t, [(0, 0), (0.12, -4), (0.24, 4), (0.31, -2), (0.42, 0)])
    jaw = keys(t, [(0, 0), (0.12, -2), (0.24, -15), (0.29, 3), (0.36, 0)]) + spring(t, 0.36, -2, 4, 9)
    leaf = spring(t, 0.28, 7, 2.6, 6)
    return {
        "pod_head": {"rotate": head_rot * s, "sx": 1 + (head_sx - 1) * s, "sy": 1 + (head_sy - 1) * s, "y": head_y * s},
        "pod_jaw": {"rotate": jaw * s},
        "pod_leafL": {"rotate": leaf * s},
        "pod_leafR": {"rotate": -leaf * s},
    }


def pod_land(t, duration=0.4):
    """La tête, plus lourde, arrive APRÈS l'impact : tassement, mâchoire qui claque, feuilles."""
    s = settle(t, duration, 0.1)
    body_sx = keys(t, [(0, 1), (0.06, 1.08), (0.16, 0.97), (0.26, 1)])
    body_sy = keys(t, [(0, 1), (0.06, 0.9), (0.16, 1.03), (0.26, 1)])
    head_sy = keys(t, [(0, 1), (0.05, 1), (0.12, 0.9), (0.22, 1.05), (0.32, 1)])
    head_sx = keys(t, [(0, 1), (0.05, 1), (0.12, 1.07), (0.22, 0.98), (0.32, 1)])
    jaw = keys(t, [(0, 0), (0.08, -9), (0.16, 2), (0.24, 0)])
    leaf = spring(t, 0.04, 6, 3, 7)
    return {
        "symbol": {"sx": 1 + (body_sx - 1) * s, "sy": 1 + (body_sy - 1) * s, "y": keys(t, [(0, 0), (0.06, -6), (0.16, 4), (0.26, 0)]) * s},
        "pod_head": {"sx": 1 + (head_sx - 1) * s, "sy": 1 + (head_sy - 1) * s},
        "pod_jaw": {"rotate": jaw * s},
        "pod_leafL": {"rotate": -leaf * s},
        "pod_leafR": {"rotate": leaf * s},
    }


def pod_clear(t, duration=0.36):
    """Dernière morsure : la gueule s'ouvre en grand, se referme, la plante se recroqueville et disparaît."""
    jaw = keys(t, [(0, 0), (0.1, -16), (0.16, 3)])
    head_sy = keys(t, [(0, 1), (0.1, 1.06), (0.16, 0.92)])
    shrink = keys(t, [(0, 1), (0.14, 1.04), (duration, 0.08)])
    return {
        "symbol": {"sx": shrink, "sy": shrink, "rotate": keys(t, [(0.14, 0), (duration, -14)])},
        "pod_head": {"sy": head_sy, "sx": 2 - head_sy},
        "pod_jaw": {"rotate": jaw},
        "pod_leafL": {"rotate": keys(t, [(0.1, 0), (duration, 18)])},
        "pod_leafR": {"rotate": keys(t, [(0.1, 0), (duration, -18)])},
        "alpha": keys(t, [(0.16, 1), (duration, 0)]),
    }


# ── Outils communs aux autres symboles ──────────────────────────────────────
def angular(direction_deg, width_deg=55, r_min=18, r_soft=22):
    """Secteur angulaire autour d'une direction (pétales du losange), à partir du centre."""
    d0 = math.radians(direction_deg)

    def mask(x, y):
        r = math.hypot(x, y)
        if r < 1e-6:
            return 0.0
        diff = abs((math.atan2(y, x) - d0 + math.pi) % (2 * math.pi) - math.pi)
        return smoothstep(math.radians(width_deg), math.radians(width_deg * 0.45), diff) * smoothstep(
            r_min, r_min + r_soft, r
        )

    return mask


def lerp_pose(pose, s):
    """Ramène une pose vers le repos d'un facteur `s` (1 = pose pleine, 0 = repos)."""
    return {key: (1 + (value - 1) * s if key in ("sx", "sy") else value * s) for key, value in pose.items()}


def poses(table, s=1.0):
    return {bone: lerp_pose(pose, s) for bone, pose in table.items()}


def shrink_fade(t, duration, start=0.12, spin=0.0, rise=0.0):
    k = keys(t, [(0, 1), (start, 1.04), (duration, 0.08)])
    return {"sx": k, "sy": k, "rotate": keys(t, [(start, 0), (duration, spin)]), "y": keys(t, [(start, 0), (duration, rise)])}


def land_body(t):
    """Impact commun : tassement, rebond, retour."""
    return {
        "sx": keys(t, [(0, 1), (0.06, 1.08), (0.16, 0.97), (0.26, 1)]),
        "sy": keys(t, [(0, 1), (0.06, 0.9), (0.16, 1.03), (0.26, 1)]),
        "y": keys(t, [(0, 0), (0.06, -6), (0.16, 4), (0.26, 0)]),
    }


# ═════════════════════════════════════════════════════════════════════════════
# H2 — ORCHID : corolle de pétales, cœur vert, trois étamines dressées.
# ═════════════════════════════════════════════════════════════════════════════
ORCHID_RING = inside_ring(128, 22)
ORCHID_PARTS = [
    {"bone": "orchid_stamens", "pivot": (0, 22), "mask": both(ellipse(0, 66, 66, 46, 0.4), ORCHID_RING)},
    {"bone": "orchid_core", "pivot": (0, -4), "mask": both(ellipse(0, -4, 50, 44, 0.45), ORCHID_RING)},
    {"bone": "orchid_petals", "pivot": (0, 0), "mask": both(ellipse(0, 0, 132, 128, 0.3), ORCHID_RING)},
]


def orchid_idle(t):
    p = 3.6
    return {
        "orchid_petals": {"sx": 1 + 0.016 * wave(t, p), "sy": 1 + 0.016 * wave(t, p), "rotate": 1.2 * wave(t, p, 0.3)},
        "orchid_stamens": {"rotate": 3.5 * wave(t, p, 0.15), "sy": 1 + 0.03 * wave(t, p, 0.4)},
        "orchid_core": {"sx": 1 + 0.02 * wave(t, p, 0.6), "sy": 1 + 0.02 * wave(t, p, 0.6)},
    }


def orchid_win(t, d=0.6):
    """La fleur se referme (anticipation), s'ouvre en grand, les étamines jaillissent."""
    s = settle(t, d)
    petals = keys(t, [(0, 1), (0.1, 0.94), (0.26, 1.1), (0.4, 0.98), (0.5, 1)]) + spring(t, 0.4, 0.015, 3, 8)
    core = keys(t, [(0, 1), (0.22, 1), (0.27, 1.12), (0.4, 1)])
    return poses({
        "orchid_petals": {"sx": petals, "sy": petals, "rotate": keys(t, [(0, 0), (0.1, -3), (0.26, 5), (0.45, 0)])},
        "orchid_stamens": {"sy": keys(t, [(0, 1), (0.12, 0.9), (0.24, 1.16), (0.34, 0.96), (0.44, 1)]), "rotate": spring(t, 0.24, 7, 3.4, 7)},
        "orchid_core": {"sx": core, "sy": core},
    }, s)


def orchid_land(t, d=0.4):
    s = settle(t, d, 0.1)
    flutter = spring(t, 0.05, 0.05, 3.2, 8)
    return poses({
        "symbol": land_body(t),
        "orchid_petals": {"sx": 1 + flutter, "sy": 1 - flutter * 0.6},
        "orchid_stamens": {"rotate": spring(t, 0.04, -8, 2.8, 7)},
    }, s)


def orchid_clear(t, d=0.36):
    close = keys(t, [(0, 1), (0.12, 1.06), (d, 0.7)])
    return {
        "symbol": shrink_fade(t, d, spin=24),
        "orchid_petals": {"sx": close, "sy": close, "rotate": keys(t, [(0.1, 0), (d, 16)])},
        "orchid_stamens": {"rotate": keys(t, [(0.08, 0), (d, -20)]), "sy": keys(t, [(0.08, 1), (d, 0.7)])},
        "alpha": keys(t, [(0.16, 1), (d, 0)]),
    }


# ═════════════════════════════════════════════════════════════════════════════
# H3 — MOTH : papillon de nuit velu, ailes ocellées de chaque côté, aigrette.
# ═════════════════════════════════════════════════════════════════════════════
MOTH_RING = inside_ring(126, 22)
MOTH_PARTS = [
    {"bone": "moth_tuft", "pivot": (28, 88), "mask": both(ellipse(38, 122, 42, 40, 0.4), MOTH_RING)},
    {"bone": "moth_wingL", "pivot": (-30, 24), "mask": both(ellipse(-94, 8, 72, 88, 0.35), MOTH_RING)},
    {"bone": "moth_wingR", "pivot": (42, 24), "mask": both(ellipse(100, 8, 68, 88, 0.35), MOTH_RING)},
    {"bone": "moth_body", "pivot": (10, -62), "mask": both(ellipse(10, 14, 64, 98, 0.35), MOTH_RING)},
]


def moth_idle(t):
    p = 2.8
    beat = wave(t, p)
    return {
        "moth_wingL": {"rotate": 3 * beat, "sx": 1 - 0.035 * beat},
        "moth_wingR": {"rotate": -3 * beat, "sx": 1 - 0.035 * beat},
        "moth_body": {"y": 2.2 * wave(t, p, 0.25), "sy": 1 + 0.012 * wave(t, p, 0.25)},
        "moth_tuft": {"rotate": 5 * wave(t, p, 0.45)},
    }


def moth_win(t, d=0.6):
    """Deux battements d'ailes vifs, le corps décolle puis se repose, l'aigrette suit."""
    s = settle(t, d)
    flap = keys(t, [(0, 1), (0.08, 1.04), (0.16, 0.72), (0.24, 1.06), (0.32, 0.76), (0.42, 1.03), (0.5, 1)])
    lift = keys(t, [(0, 0), (0.08, -3), (0.2, 9), (0.34, 6), (0.48, 0)])
    return poses({
        "moth_wingL": {"sx": flap, "rotate": (1 - flap) * 22},
        "moth_wingR": {"sx": flap, "rotate": -(1 - flap) * 22},
        "moth_body": {"y": lift, "sy": 1 + lift * 0.004},
        "moth_tuft": {"rotate": spring(t, 0.14, 12, 3, 6)},
    }, s)


def moth_land(t, d=0.4):
    s = settle(t, d, 0.1)
    flare = spring(t, 0.05, 0.08, 3.2, 8)
    return poses({
        "symbol": land_body(t),
        "moth_wingL": {"sx": 1 + flare, "rotate": -flare * 40},
        "moth_wingR": {"sx": 1 + flare, "rotate": flare * 40},
        "moth_tuft": {"rotate": spring(t, 0.04, -9, 2.8, 7)},
    }, s)


def moth_clear(t, d=0.36):
    fold = keys(t, [(0, 1), (0.08, 1.06), (0.2, 0.55), (d, 0.4)])
    return {
        "symbol": shrink_fade(t, d, start=0.1, rise=46),
        "moth_wingL": {"sx": fold, "rotate": (1 - fold) * 18},
        "moth_wingR": {"sx": fold, "rotate": -(1 - fold) * 18},
        "alpha": keys(t, [(0.14, 1), (d, 0)]),
    }


# ═════════════════════════════════════════════════════════════════════════════
# H4 — BEETLE : scarabée sous une carapace rayée, deux cornes, pattes.
# Carapace articulée à droite (près de la tête) : elle se soulève par la gauche.
# ═════════════════════════════════════════════════════════════════════════════
BEETLE_RING = inside_ring(128, 22)
BEETLE_PARTS = [
    {"bone": "beetle_horns", "pivot": (52, 62), "mask": both(ellipse(72, 92, 42, 40, 0.4), BEETLE_RING)},
    {"bone": "beetle_shell", "pivot": (52, 28), "mask": both(ellipse(-28, 50, 98, 70, 0.32), BEETLE_RING)},
    {"bone": "beetle_legs", "pivot": (0, -42), "mask": both(ellipse(2, -72, 100, 40, 0.4), BEETLE_RING)},
    {"bone": "beetle_body", "pivot": (10, -60), "mask": both(ellipse(22, -12, 96, 58, 0.35), BEETLE_RING)},
]


def beetle_idle(t):
    p = 3.0
    return {
        "beetle_shell": {"rotate": -1.6 * max(0.0, wave(t, p)) ** 2},
        "beetle_legs": {"sx": 1 + 0.02 * wave(t, p / 2)},
        "beetle_horns": {"rotate": 3 * wave(t, p, 0.3)},
        "beetle_body": {"sy": 1 + 0.012 * wave(t, p, 0.5)},
    }


def beetle_win(t, d=0.6):
    """La carapace se soulève d'un coup, retombe en claquant, les pattes s'agitent."""
    s = settle(t, d)
    shell = keys(t, [(0, 0), (0.08, 2), (0.22, -13), (0.3, 1.5), (0.38, 0)]) + spring(t, 0.3, -2.5, 4, 8)
    legs = 1 + 0.06 * math.sin(2 * math.pi * 7 * t) * keys(t, [(0, 0), (0.1, 1), (0.42, 0)])
    return poses({
        "beetle_shell": {"rotate": shell},
        "beetle_body": {"y": keys(t, [(0, 0), (0.22, 5), (0.32, -3), (0.42, 0)]), "sy": keys(t, [(0, 1), (0.22, 1.05), (0.31, 0.95), (0.42, 1)])},
        "beetle_legs": {"sx": legs},
        "beetle_horns": {"rotate": spring(t, 0.3, 10, 3.6, 7)},
    }, s)


def beetle_land(t, d=0.4):
    s = settle(t, d, 0.1)
    return poses({
        "symbol": land_body(t),
        "beetle_legs": {"sx": 1 + spring(t, 0.04, 0.07, 3.4, 8)},
        "beetle_shell": {"rotate": spring(t, 0.05, 3.5, 4, 8)},
        "beetle_horns": {"rotate": spring(t, 0.06, -8, 3, 7)},
    }, s)


def beetle_clear(t, d=0.36):
    return {
        "symbol": shrink_fade(t, d, spin=-30),
        "beetle_shell": {"rotate": keys(t, [(0, 0), (0.08, -6), (0.16, 2)])},
        "beetle_body": {"sy": keys(t, [(0.1, 1), (d, 0.7)])},
        "alpha": keys(t, [(0.16, 1), (d, 0)]),
    }


# ═════════════════════════════════════════════════════════════════════════════
# L1 — DIAMOND : étoile de quatre pétales charnus autour d'un centre.
# Un os par pétale, au centre ; chacun s'allonge sur SON axe.
# ═════════════════════════════════════════════════════════════════════════════
DIAMOND_PETALS = [("up", 90, "sy"), ("right", 0, "sx"), ("down", -90, "sy"), ("left", 180, "sx")]
DIAMOND_PARTS = [{"bone": f"diamond_{name}", "pivot": (0, 0), "mask": angular(direction)} for name, direction, _ in DIAMOND_PETALS]


def diamond_idle(t):
    p = 3.0
    out = {"symbol": {"rotate": 1.5 * wave(t, p, 0.2)}}
    for i, (name, _, axis) in enumerate(DIAMOND_PETALS):
        out[f"diamond_{name}"] = {axis: 1 + 0.03 * wave(t, p, i * 0.25)}
    return out


def diamond_win(t, d=0.58):
    """Les pétales se rétractent, puis s'étirent l'un après l'autre en tourbillon."""
    s = settle(t, d)
    out = {"symbol": {"rotate": keys(t, [(0, 0), (0.1, 6), (0.32, -16), (0.46, 0)]) + spring(t, 0.46, 2, 3, 8)}}
    for i, (name, _, axis) in enumerate(DIAMOND_PETALS):
        o = i * 0.035
        out[f"diamond_{name}"] = {axis: keys(t, [(0, 1), (0.1 + o, 0.9), (0.24 + o, 1.16), (0.36 + o, 0.97), (0.46 + o, 1)])}
    return poses(out, s)


def diamond_land(t, d=0.4):
    s = settle(t, d, 0.1)
    out = {"symbol": land_body(t)}
    for i, (name, _, axis) in enumerate(DIAMOND_PETALS):
        out[f"diamond_{name}"] = {axis: 1 + spring(t, 0.05 + i * 0.015, 0.06, 3.2, 8)}
    return poses(out, s)


def diamond_clear(t, d=0.36):
    out = {"symbol": shrink_fade(t, d, start=0.08, spin=70), "alpha": keys(t, [(0.14, 1), (d, 0)])}
    for name, _, axis in DIAMOND_PETALS:
        out[f"diamond_{name}"] = {axis: keys(t, [(0, 1), (0.08, 1.08), (d, 0.6)])}
    return out


# ═════════════════════════════════════════════════════════════════════════════
# L2 — CLUB : trèfle de trois feuilles, sur une tige.
# ═════════════════════════════════════════════════════════════════════════════
CLUB_PARTS = [
    {"bone": "club_top", "pivot": (0, 10), "mask": ellipse(0, 86, 74, 82, 0.3)},
    {"bone": "club_left", "pivot": (-26, -22), "mask": ellipse(-94, -24, 80, 56, 0.3)},
    {"bone": "club_right", "pivot": (26, -22), "mask": ellipse(94, -24, 80, 56, 0.3)},
    {"bone": "club_stem", "pivot": (0, -70), "mask": ellipse(0, -128, 48, 62, 0.4)},
]


def club_idle(t):
    p = 3.2
    return {
        "club_top": {"rotate": 2.2 * wave(t, p), "sy": 1 + 0.015 * wave(t, p, 0.3)},
        "club_left": {"rotate": 3 * wave(t, p, 0.25)},
        "club_right": {"rotate": -3 * wave(t, p, 0.5)},
        "club_stem": {"rotate": 1.5 * wave(t, p, 0.1)},
    }


def club_win(t, d=0.6):
    """Petite acclamation : les feuilles latérales se lèvent deux fois, la feuille du haut s'étire."""
    s = settle(t, d)
    cheer = keys(t, [(0, 0), (0.08, 3), (0.2, -16), (0.3, -4), (0.4, -13), (0.52, 0)])
    return poses({
        "club_left": {"rotate": cheer},
        "club_right": {"rotate": -cheer},
        "club_top": {"sy": keys(t, [(0, 1), (0.08, 0.93), (0.2, 1.12), (0.32, 0.97), (0.44, 1.05), (0.54, 1)]), "rotate": spring(t, 0.2, 5, 3, 7)},
        "club_stem": {"sy": keys(t, [(0, 1), (0.08, 0.9), (0.2, 1.06), (0.36, 1)])},
    }, s)


def club_land(t, d=0.4):
    s = settle(t, d, 0.1)
    droop = spring(t, 0.04, 9, 3, 7)
    return poses({
        "symbol": land_body(t),
        "club_left": {"rotate": droop},
        "club_right": {"rotate": -droop},
        "club_top": {"sy": 1 - spring(t, 0.06, 0.06, 3, 8)},
    }, s)


def club_clear(t, d=0.36):
    return {
        "symbol": shrink_fade(t, d, spin=-40),
        "club_left": {"rotate": keys(t, [(0, 0), (0.08, -8), (d, 26)])},
        "club_right": {"rotate": keys(t, [(0, 0), (0.08, 8), (d, -26)])},
        "club_top": {"sy": keys(t, [(0.06, 1), (d, 0.7)])},
        "alpha": keys(t, [(0.16, 1), (d, 0)]),
    }


# ═════════════════════════════════════════════════════════════════════════════
# L3 — HEART : feuille en cœur, vrille enroulée au sommet, pointe en bas.
# ═════════════════════════════════════════════════════════════════════════════
HEART_PARTS = [
    {"bone": "heart_curl", "pivot": (14, 96), "mask": ellipse(44, 130, 52, 46, 0.35)},
    {"bone": "heart_tip", "pivot": (0, -76), "mask": ellipse(4, -122, 62, 58, 0.4)},
    {"bone": "heart_lobeL", "pivot": (-4, 0), "mask": ellipse(-74, 30, 72, 82, 0.35)},
    {"bone": "heart_lobeR", "pivot": (4, 0), "mask": ellipse(72, 34, 72, 82, 0.35)},
]


def heart_idle(t):
    p = 3.4
    return {
        "heart_curl": {"rotate": 6 * wave(t, p)},
        "heart_tip": {"rotate": 3 * wave(t, p, 0.35)},
        "heart_lobeL": {"sx": 1 + 0.018 * wave(t, p, 0.2)},
        "heart_lobeR": {"sx": 1 + 0.018 * wave(t, p, 0.2)},
    }


def heart_win(t, d=0.6):
    """Un battement « ba-boum » des deux lobes, la vrille fouette, la pointe frétille."""
    s = settle(t, d)
    beat = keys(t, [(0, 1), (0.06, 0.95), (0.14, 1.1), (0.2, 0.98), (0.27, 1.08), (0.4, 1)])
    return poses({
        "heart_lobeL": {"sx": beat, "sy": 1 + (beat - 1) * 0.6},
        "heart_lobeR": {"sx": beat, "sy": 1 + (beat - 1) * 0.6},
        "heart_curl": {"rotate": spring(t, 0.12, 18, 2.6, 6)},
        "heart_tip": {"rotate": spring(t, 0.16, -9, 3.4, 7)},
    }, s)


def heart_land(t, d=0.4):
    s = settle(t, d, 0.1)
    squash = spring(t, 0.05, 0.06, 3, 8)
    return poses({
        "symbol": land_body(t),
        "heart_lobeL": {"sx": 1 + squash},
        "heart_lobeR": {"sx": 1 + squash},
        "heart_curl": {"rotate": spring(t, 0.04, -12, 2.6, 6)},
        "heart_tip": {"rotate": spring(t, 0.08, 6, 3, 7)},
    }, s)


def heart_clear(t, d=0.36):
    return {
        "symbol": shrink_fade(t, d, spin=30),
        "heart_lobeL": {"rotate": keys(t, [(0.06, 0), (d, -22)])},
        "heart_lobeR": {"rotate": keys(t, [(0.06, 0), (d, 22)])},
        "heart_curl": {"rotate": keys(t, [(0, 0), (d, -40)])},
        "alpha": keys(t, [(0.16, 1), (d, 0)]),
    }


# ═════════════════════════════════════════════════════════════════════════════
# L4 — SPADE : feuille violette nervurée, pointe en haut, tige enroulée en bas.
# ═════════════════════════════════════════════════════════════════════════════
SPADE_PARTS = [
    {"bone": "spade_stem", "pivot": (2, -112), "mask": ellipse(-8, -150, 48, 46, 0.4)},
    {"bone": "spade_tip", "pivot": (0, 88), "mask": ellipse(0, 132, 52, 62, 0.4)},
    {"bone": "spade_lobeL", "pivot": (-4, -40), "mask": ellipse(-82, -8, 72, 92, 0.35)},
    {"bone": "spade_lobeR", "pivot": (4, -40), "mask": ellipse(82, -8, 72, 92, 0.35)},
]


def spade_idle(t):
    p = 3.4
    flex = wave(t, p)
    return {
        "spade_lobeL": {"rotate": -1.8 * flex},
        "spade_lobeR": {"rotate": 1.8 * flex},
        "spade_tip": {"rotate": 3.5 * wave(t, p, 0.3)},
        "spade_stem": {"rotate": 6 * wave(t, p, 0.55)},
    }


def spade_win(t, d=0.6):
    """La feuille prend le vent : les lobes se relèvent deux fois, la pointe ondule, la tige se détend."""
    s = settle(t, d)
    lift = keys(t, [(0, 0), (0.08, 2), (0.2, -10), (0.3, -2), (0.4, -8), (0.52, 0)])
    return poses({
        "spade_lobeL": {"rotate": lift},
        "spade_lobeR": {"rotate": -lift},
        "spade_tip": {"rotate": spring(t, 0.1, 9, 3, 6)},
        "spade_stem": {"rotate": spring(t, 0.14, 16, 2.6, 6)},
        "symbol": {"sy": keys(t, [(0, 1), (0.08, 0.95), (0.2, 1.05), (0.36, 1)])},
    }, s)


def spade_land(t, d=0.4):
    s = settle(t, d, 0.1)
    droop = spring(t, 0.04, 6, 3, 7)
    return poses({
        "symbol": land_body(t),
        "spade_lobeL": {"rotate": droop},
        "spade_lobeR": {"rotate": -droop},
        "spade_tip": {"rotate": spring(t, 0.08, -7, 3, 7)},
        "spade_stem": {"rotate": spring(t, 0.03, -12, 2.6, 6)},
    }, s)


def spade_clear(t, d=0.36):
    return {
        "symbol": shrink_fade(t, d, spin=-28),
        "spade_lobeL": {"rotate": keys(t, [(0.06, 0), (d, 24)]), "sx": keys(t, [(0.06, 1), (d, 0.7)])},
        "spade_lobeR": {"rotate": keys(t, [(0.06, 0), (d, -24)]), "sx": keys(t, [(0.06, 1), (d, 0.7)])},
        "spade_stem": {"rotate": keys(t, [(0, 0), (d, 40)])},
        "alpha": keys(t, [(0.16, 1), (d, 0)]),
    }


# ═════════════════════════════════════════════════════════════════════════════
# W — WILD : champignon renfrogné sous son chapeau, dans un cadre de lianes,
# lettrage WILD en bas. Cadre et lettrage restent fixes : seul le personnage vit.
# ═════════════════════════════════════════════════════════════════════════════
WILD_PARTS = [
    {"bone": "wild_sprig", "parent": "wild_cap", "pivot": (30, 132), "mask": ellipse(56, 150, 46, 34, 0.4)},
    {"bone": "wild_cap", "parent": "wild_body", "pivot": (0, 42), "mask": ellipse(-6, 86, 136, 62, 0.28)},
    {"bone": "wild_body", "pivot": (0, -46), "mask": both(ellipse(0, 4, 54, 58, 0.35), halfplane(0, 1, -40, 14))},
]


def wild_idle(t):
    p = 3.0
    return {
        "wild_body": {"sy": 1 + 0.02 * wave(t, p), "sx": 1 - 0.01 * wave(t, p)},
        "wild_cap": {"rotate": 1.6 * wave(t, p, 0.3), "y": 1.5 * wave(t, p, 0.1)},
        "wild_sprig": {"rotate": 7 * wave(t, p, 0.5)},
    }


def wild_win(t, d=0.62):
    """Le champignon se tasse, jaillit vers le haut, le chapeau retombe en rebondissant."""
    s = settle(t, d)
    return poses({
        "wild_body": {
            "sy": keys(t, [(0, 1), (0.1, 0.88), (0.22, 1.14), (0.32, 0.95), (0.44, 1)]) + spring(t, 0.44, 0.02, 3, 8),
            "sx": keys(t, [(0, 1), (0.1, 1.08), (0.22, 0.94), (0.32, 1.03), (0.44, 1)]),
        },
        "wild_cap": {
            "sy": keys(t, [(0, 1), (0.22, 1), (0.3, 0.9), (0.4, 1.04), (0.5, 1)]),
            "sx": keys(t, [(0, 1), (0.22, 1), (0.3, 1.07), (0.4, 0.98), (0.5, 1)]),
            "rotate": spring(t, 0.24, 5, 3, 7),
        },
        "wild_sprig": {"rotate": spring(t, 0.2, 20, 2.6, 6)},
    }, s)


def wild_land(t, d=0.4):
    s = settle(t, d, 0.1)
    return poses({
        "symbol": land_body(t),
        "wild_cap": {"sy": 1 - spring(t, 0.06, 0.08, 3, 8), "sx": 1 + spring(t, 0.06, 0.06, 3, 8)},
        "wild_sprig": {"rotate": spring(t, 0.05, -14, 2.6, 6)},
    }, s)


def wild_clear(t, d=0.36):
    return {
        "symbol": shrink_fade(t, d, spin=20),
        "wild_body": {"sy": keys(t, [(0, 1), (0.08, 1.08), (d, 0.7)])},
        "wild_cap": {"sy": keys(t, [(0.08, 1), (d, 0.85)])},
        "alpha": keys(t, [(0.16, 1), (d, 0)]),
    }


# ── VIE AU REPOS — retour d'évaluation Stake : « symbols are static ». ─────
# Les boucles de repos ci-dessus étaient réglées pour un symbole vu de près :
# 1 à 3° et 2 %, invisibles à la taille d'une case. Elles sont AMPLIFIÉES
# (`IDLE_GAIN`) et tout le symbole se balance lentement (`IDLE_SWAY`, une
# rotation, jamais une respiration d'échelle). Mouvement CONTINU uniquement :
# le geste bref que chaque boucle portait (tassement, bond, frétillement toutes
# les 3 s sur chacune des 25 cases) donnait un plateau nerveux et saccadé — le
# geste appartient à la vitrine (`IdleShowcase`), un symbole à la fois. Chaque
# symbole lit sa boucle avec sa propre phase (`symbolRhythm`). La boucle
# commence et finit toujours sur la pose de repos.
IDLE_GAIN = 2.6
#: Balancement de tout le symbole, en degrés, sur la période de la boucle.
IDLE_SWAY = 2.4


def alive(idle, period):
    """Boucle de repos amplifiée + balancement, voir `IDLE_GAIN`."""

    def pose(t):
        out = poses(idle(t), IDLE_GAIN)
        root = dict(out.get("symbol", {}))
        root["rotate"] = root.get("rotate", 0) + IDLE_SWAY * wave(t, period)
        out["symbol"] = root
        return out

    return pose


def standard(prefix, idle_period, win_duration=0.6):
    g = globals()
    return {
        "idle": (idle_period, alive(g[f"{prefix}_idle"], idle_period)),
        "win": (win_duration, lambda t: g[f"{prefix}_win"](t, win_duration), ("win_peak", 0.24)),
        "land": (0.4, g[f"{prefix}_land"], ("contact", 0.0)),
        "clear": (0.36, g[f"{prefix}_clear"], ("cleared", 0.36)),
    }


SKINS = {
    "pod": {
        "parts": POD_PARTS,
        "animations": {
            "idle": (3.2, alive(pod_idle, 3.2)),
            "win": (0.62, pod_win, ("win_peak", 0.29)),
            "land": (0.4, pod_land, ("contact", 0.0)),
            "clear": (0.36, pod_clear, ("cleared", 0.36)),
        },
    },
    "orchid": {"parts": ORCHID_PARTS, "animations": standard("orchid", 3.6)},
    "moth": {"parts": MOTH_PARTS, "animations": standard("moth", 2.8)},
    "beetle": {"parts": BEETLE_PARTS, "animations": standard("beetle", 3.0)},
    "diamond": {"parts": DIAMOND_PARTS, "animations": standard("diamond", 3.0, 0.58)},
    "club": {"parts": CLUB_PARTS, "animations": standard("club", 3.2)},
    "heart": {"parts": HEART_PARTS, "animations": standard("heart", 3.4)},
    "spade": {"parts": SPADE_PARTS, "animations": standard("spade", 3.4)},
    "wild": {"parts": WILD_PARTS, "animations": standard("wild", 3.0, 0.62)},
}
