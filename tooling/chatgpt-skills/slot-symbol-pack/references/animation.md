# Animating a slot symbol

## How the rig works

`build` lays a fine grid over the painting and binds each grid point to bones.
The bone `symbol` carries the whole drawing; each entry of `PARTS` adds a bone
at a joint and a soft mask saying which points follow it. The drawing bends
like one continuous material — nothing is cut out, so nothing can leave a hole.

Consequences:

- a part rotates around its **pivot**: put the pivot where the part is attached
  in the drawing (base of the ear, hinge of the jaw, root of the leaf), not at
  its centre;
- the **mask** fades from 1 on the part to 0 on the body. A hard mask creases
  the drawing at its border; a mask that reaches too far drags the body. Check
  `_rig.png`;
- list **children first** in `PARTS`: a jaw before the head it belongs to, and
  give the jaw `"parent": "head"` so it follows the head;
- large rotations (beyond about 20°) of a part welded to a body stretch the
  material between them. Prefer two moderate moves (rotate plus a little scale)
  to one large one.

## The four states

Every animation except `clear` starts and ends exactly on the rest pose, so the
game can chain them in any order without a visible jump. Multiply non-looping
poses by `settle(t, duration)` to guarantee the return.

| State | When the game plays it | Duration | Movement (share of the symbol's size) | Event |
| --- | --- | --- | --- | --- |
| `idle` | always, on every visible symbol | 2.4–6 s loop (3–4 s typical) | 5–12 % total, never faster than 0.5 % per frame | — |
| `land` | when the symbol stops on the board | 0.3–0.5 s | 4–12 %, strongest in the first 0.1 s | `contact` at 0 |
| `win` | when the symbol is part of a win | 0.5–2 s (lows 0.5–0.7, highs up to 1.8) | 10–25 % | `win_peak` at the strongest frame |
| `clear` | when it is removed (cascade, collect) | 0.3–0.45 s | free; ends at alpha 0 | `cleared` at the end |
| `anticipation` (scatter) | while the bonus may still trigger | 1.2–2.4 s loop | 6–15 %, tense, faster than idle | — |
| `trigger` (scatter) | when the bonus is won | 0.8–1.6 s | 15–30 % | `trigger_peak` |

`validate` measures all of this on the file and prints the numbers.

### idle

A board shows twenty or more idles at once. Each must be alive but calm; the
sum must not twitch.

- Build it only from `sway(t, period, phase)` terms sharing ONE period: it then
  starts on the rest pose and loops with no seam. `phase` (0 to 0.25) makes a
  light part lag behind a heavy one.
- Rotations and small local moves of parts. Do not scale the whole symbol up
  and down ("breathing"): on a full board it reads as a cheap pulse.
- No accent in the loop — no hop, blink-jump, shake or snap. A gesture repeated
  every three seconds on every cell is the most common reason a board looks
  amateur. Keep gestures for `win`.
- Give different symbols of a set different periods (3.0, 3.4, 3.8 s…) so the
  board never moves in unison.

### land

Weight arriving. Order: the body squashes on contact (`land_body`), heavy parts
arrive a few frames later, light parts (leaves, ears, chains) overshoot and
ring out with `spring`. All of it over by 0.3 s; the rest is settling.

### win

The symbol's one moment of personality. Structure it in four beats:

1. **anticipation** (15–20 % of the time): a small move *against* the action —
   crouch, lean back, close up;
2. **action** (fast, 2–4 frames): the gesture itself — bite, flap, bloom, jump,
   flash open;
3. **overshoot**: go past the pose and come back (`spring`), with the light
   parts following late;
4. **settle** to rest.

Put the `win_peak` event on the frame of the action: the game hangs its sound
and effects on it. The action must be visible at 96 px: if the strip shows
eight nearly identical frames, the win is too timid.

Low symbols: one clear beat, 0.5–0.7 s. High symbols and the Wild: a fuller
performance, up to 1.8 s.

### clear

A last tiny gesture (0.1 s), then out: `shrink_fade` on `symbol` plus
`"alpha": fade_out(t, d)`. Fast and clean; the board is waiting for the next
symbols. It does not return to rest.

## Recipes by subject

| Subject | Parts | Idle | Win |
| --- | --- | --- | --- |
| Creature with a face | head, jaw or beak, ears / horns, tail | head tilts, ears and tail lag | leans back, lunges or bites, ears whip |
| Winged creature | wing L, wing R, body, antennae | wings open and close a few degrees in opposition | two fast beats, body lifts, lands |
| Plant, flower | each leaf or petal group, stem, core | leaves sway out of phase | closes (anticipation), blooms wide, leaves ring |
| Object with a lid or hinge | lid, handle, lock, body | lid breathes, hanging parts swing | shuts tight, springs open, rattles |
| Gem, coin, card suit, letter | top, bottom, left, right lobes (use `sector`) | slow rocking, lobes flex in sequence | squash, pop taller, lobes ripple outward, rock back |
| Weapon, tool | blade or head, grip, tassel | slow tilt around the grip | wind up, swing through, rebound |
| Emblem (scatter) | inner motif, outer ring, ornaments | motif turns a few degrees against the ring | ring contracts, motif bursts forward |

Simple shapes are not an excuse for a transform-only animation: a diamond has
four points that can flex one after another. `validate` rejects an idle or win
that moves only the `symbol` bone.

## Layered symbols

When the symbol was cut with the `slot-symbol-layers` skill, add
`LAYERS = "layers/<name>"` to the spec. The rest pose is still the delivered
still; `validate` checks that the layers rebuild it.

```python
LAYERS = "layers/wildChest"
PARTS = [
    {"bone": "lock", "pivot": (385, 655)},                 # a layer: rigid, no mask
    {"bone": "lid", "pivot": (880, 500)},                  # a layer: rigid, no mask
    {"bone": "strap", "pivot": (300, 560), "mask": ellipse(260, 600, 80, 60)},  # bends the body layer
]
```

- A part named like a layer moves that whole layer around its pivot (use the
  pivots printed by `layers.py check`). A layer cut over another names it as
  `parent` (`{"bone": "jaw", "parent": "head", ...}`).
- A part with a mask and no layer bends the `body` layer, or the layer named in
  `"layer": "..."`.
- Now a lid can lift 20-30 degrees and a jaw can drop: the gesture shows the
  paint behind. Keep it inside the cell all the same - `validate` warns when
  the drawing travels far beyond its canvas.

## Helpers (import from `slotsym`)

- masks: `ellipse(cx, cy, rx, ry, soft)`, `halfplane(nx, ny, offset, soft)`,
  `sector(cx, cy, direction_deg, width_deg)`, `both(...)`, `either(...)`,
  `outside(mask)`;
- motion: `sway`, `wave`, `keys(t, [(time, value), …])`, `spring(t, t0, amp,
  freq, damping)`, `settle`, `scaled(table, s)`, `land_body`, `shrink_fade`,
  `fade_out`.

Poses: `rotate` in degrees, positive = counter-clockwise on screen; `x` right,
`y` UP; `sx`, `sy` scale. Pivots and masks: pixels of the canvas, Y DOWN, as
printed on the guide.

## Faults `validate` cannot see — look for them on the strips

- a face stretched like rubber: the mask of a moving part covers the eyes;
  shrink the mask or move the pivot;
- a crease or kink where a part meets the body: mask edge too hard (raise
  `soft`) or rotation too large;
- a part that seems to slide instead of hinge: pivot not on the joint;
- left and right moving in perfect mirror, all at once: add `phase` or a few
  hundredths of a second between them;
- the win reads as "the picture wobbles": no anticipation, or the action is
  spread evenly over the duration instead of being fast.
