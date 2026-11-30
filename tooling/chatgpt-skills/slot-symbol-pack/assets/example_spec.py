"""Example spec: a Wild drawn as a toothed treasure chest (a mimic).

Copy this file, rename it <name>_spec.py, and rewrite EVERYTHING below for the
symbol you painted. The numbers are read on the `guide` image of THAT drawing.

    python scripts/slotsym.py build wildChest_spec.py --out packs/
"""

from slotsym import (both, ellipse, fade_out, halfplane, keys, land_body, scaled,
                     settle, shrink_fade, spring, sway)

NAME = "wildChest"          # camelCase, also the file names
ROLE = "wild"               # low | high | wild | scatter | special
MATH_ID = "W"               # the id used by the game maths, if you were given one
IMAGE = "work/wildChest.png"  # output of `normalize`
REFERENCES = []             # art-direction images supplied by the user, if any
# LAYERS = "layers/wildChest"   # only when the symbol was cut with slot-symbol-layers
NOTES = "Lid hinged at the back right; the lock swings; the box stays planted."

# ── Parts: one bone per thing that can move, at its DRAWN joint ──────────────
# Pixels of the 1024 canvas, Y down. CHILDREN FIRST: a part listed earlier takes
# its vertices before the parts listed after it.
PARTS = [
    {   # the padlock plate swings from its top edge
        "bone": "lock",
        "pivot": (385, 655),
        "mask": ellipse(385, 730, 135, 105, 0.35),
    },
    {   # the lid and upper jaw: everything above the rim, hinged at the back
        "bone": "lid",
        "pivot": (880, 500),
        "mask": both(ellipse(520, 290, 520, 250, 0.25), halfplane(0, -1, -500, 50)),
    },
]


# ── Animations: functions of time returning {bone: pose} ─────────────────────
# pose keys: rotate (degrees, + = counter-clockwise), x, y (y UP), sx, sy.
# The bone `symbol` moves the whole drawing. `alpha` (0..1) fades the symbol.

def idle(t):
    """Continuous, slow, loops exactly: every term is a `sway` of the SAME period."""
    p = 3.6
    return {
        "symbol": {"rotate": 2.0 * sway(t, p)},
        "lid": {"rotate": 2.6 * sway(t, p, 0.12)},         # the lid breathes open
        "lock": {"rotate": 5.0 * sway(t, p, 0.2)},         # the lock lags behind
    }


def land(t, d=0.4):
    """Impact first (whole body), then the heavy lid arrives late and the lock rattles."""
    s = settle(t, d, 0.1)
    return scaled({
        "symbol": land_body(t),
        "lid": {"rotate": keys(t, [(0, 0), (0.07, -5), (0.17, 2.5), (0.28, 0)])},
        "lock": {"rotate": spring(t, 0.05, 12, 3.0, 7)},
    }, s)


def win(t, d=0.7):
    """Anticipation (lid shuts tight), release (jaws snap open), overshoot, settle."""
    s = settle(t, d)
    lid = keys(t, [(0, 0), (0.12, -3.5), (0.27, 13), (0.36, 9), (0.5, 0)]) + spring(t, 0.5, 1.5, 3.2, 8)
    body_sx = keys(t, [(0, 1), (0.12, 1.04), (0.27, 0.96), (0.4, 1.02), (0.52, 1)])
    body_sy = keys(t, [(0, 1), (0.12, 0.95), (0.27, 1.05), (0.4, 0.98), (0.52, 1)])
    return scaled({
        "symbol": {"sx": body_sx, "sy": body_sy, "y": keys(t, [(0, 0), (0.12, -8), (0.27, 14), (0.45, 0)])},
        "lid": {"rotate": lid},
        "lock": {"rotate": spring(t, 0.25, 16, 2.8, 6)},
    }, s)


def clear(t, d=0.36):
    """A last gesture of the character, then it shrinks away and fades to nothing."""
    return {
        "symbol": shrink_fade(t, d, spin=-12),
        "lid": {"rotate": keys(t, [(0, 0), (0.1, 10), (0.18, -3)])},
        "lock": {"rotate": keys(t, [(0.08, 0), (d, 24)])},
        "alpha": fade_out(t, d),
    }


# state: (duration in seconds, function, (event name, time), ...)
ANIMATIONS = {
    "idle": (3.6, idle),
    "land": (0.4, land, ("contact", 0.0)),
    "win": (0.7, win, ("win_peak", 0.27)),
    "clear": (0.36, clear, ("cleared", 0.36)),
}
