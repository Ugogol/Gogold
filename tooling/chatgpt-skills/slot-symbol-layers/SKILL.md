---
name: slot-symbol-layers
description: Cut a slot-game symbol into animation layers and inpaint what each moving part hides (the inside of a mouth, the body behind a wing, the chest under its lid), so parts can open, lift and swing without holes — original pixels kept untouched, studio-quality joins, stress-tested. Use when a symbol animation must reveal something that is not painted, when the user asks for layers, cut-out parts, separated parts, inpainting or a "real" rig of a symbol, or when slot-symbol-pack reports that a gesture needs separately painted layers.
---

# Slot symbol layers

A single painted image can only bend. For a jaw that opens, a lid that lifts or
a wing that sweeps across the body, the part must be its own layer and the
paint it was hiding must exist. This skill produces those layers.

The bundled script enforces the one rule that separates studio work from a
quick cut-out: **a pixel the player could already see is never replaced by a
generated one.** Generated paint is only kept where the original showed
nothing of that layer. You paint the hidden areas with image generation; the
script realigns your result on the original, matches its colours, keeps only
the hidden area, rebuilds the layers and tests them in motion.

Layers that fail `check` are not delivered. Layers you have not looked at, at
full size, moved, are not delivered.

## What the user gets

```text
layers/<name>/
  body.png, <part>.png …   one PNG per layer, all on the symbol's canvas
  layers.json              draw order (back to front), pivots, how each was made
  preview/exploded.png     every layer side by side
  preview/stress_<part>.png  each part rotated and shifted, as an animation will
  preview/cut.png, rest_difference_x8.png
```

The folder plugs straight into the `slot-symbol-pack` skill (`LAYERS =
"layers/<name>"` in its spec) to become a Spine rig, and is equally usable by
an animator in any 2D tool.

## Workflow

Read `references/layering.md` before the first cut: it says what to separate
for each kind of subject, what belongs behind it, and what a clean result looks
like.

### 1. Decide what to cut — as little as possible

Start from the gesture, not from the drawing: "the jaw drops and snaps shut",
"the lid springs open". Cut only the parts that gesture moves **across other
paint**. One to three parts is normal; every extra layer is another join that
can show. Parts that merely sway (ears, leaves, tails sticking out) need no
layer: `slot-symbol-pack` bends them in place.

For each part decide:

- **over** what it sits (`--over body`, or `--over head` for a jaw on a head) —
  the layer underneath needs paint behind it; or
- **behind** what it goes (`--behind body`, a far wing or a tail root) — the
  part itself needs its hidden end painted.

Use the normalized 1024 still of the symbol (output of `slot-symbol-pack`'s
`normalize`) so the layers and the rig share one canvas.

### 2. Cut

```bash
python scripts/layers.py guide work/<name>.png
python scripts/layers.py cut work/<name>.png --out layers/<name> --name lid \
    --pivot 880,500 --polygon "40,300 60,120 300,40 … 50,420"
```

Read the coordinates on the guide. Trace the polygon generously **outside** the
silhouette (transparent pixels cost nothing) and carefully along the line where
the part meets the rest of the drawing — 12 to 30 points. The script pulls that
line onto the painted edge (`--snap`). The pivot is the drawn joint (hinge,
shoulder, jaw corner).

Open `preview/cut.png` after every cut. The tint must cover the whole part,
stop on its painted edge, and take nothing of its neighbour. A sliver left
behind or taken in excess becomes a fragment that floats when the part moves:
redo the cut (same `--name` replaces it) until it is right.

### 3. Paint what is hidden

`cut` prints which layers need paint. For each:

```bash
python scripts/layers.py request work/<name>.png --out layers/<name> --target body
```

It writes the image to edit (the hidden area erased) and prints a prompt. Call
image generation in edit mode with that image — plus the whole symbol and any
art-direction references as extra inputs — and the prompt, **completed by you**
with what is actually there: "the inside of the chest: dark wood planks and
the back row of teeth", "the moth's furry flank and the root of the far wing".
A generic fill produces a generic smear.

```bash
python scripts/layers.py merge work/<name>.png --out layers/<name> --target body \
    --generated <result.png>
```

`merge` puts the result back on the original (scale, shift, colour) and
refuses it when the generation redrew the symbol instead of filling the area,
left the area empty, or came back on an opaque background. When it refuses,
regenerate — tighten the prompt, do not edit the result by hand and do not
loosen the script.

### 4. Check, then look

```bash
python scripts/layers.py check work/<name>.png --out layers/<name>
```

It rebuilds every layer, verifies that the layers at rest give back the
original still, that no layer is in pieces, that every pivot sits on its part,
and moves each part (±14°, ±5 % in four directions) looking for gaps. Fix every
ERROR. Answer every WARN: fix it, or say in the report why it is right for this
symbol.

Then open at full size, every time:

- `preview/stress_<part>.png` — the part moved six ways. Judge the revealed
  paint with the "Studio checklist" of `references/layering.md`.
- `preview/exploded.png` — each layer alone: complete shapes, no fragments, no
  rim of the neighbour.
- `preview/rest_difference_x8.png` — must be black except hair-thin lines on
  the cuts.

Regenerate the paint and re-merge until the moved part looks as if the artist
had painted the symbol in layers from the start.

### 5. Deliver

Either hand the folder to `slot-symbol-pack` (see `references/layering.md`,
"Into a rig"), or zip `layers/<name>/` and reply with: the exploded view and one
stress sheet inline, the zip, the `check` output verbatim, and two lines on
what was painted behind each part and anything the user must decide.

## Limits — say them

- Generated paint is only as good as the generation. If after three attempts a
  fill still reads as a patch, say so and show it; do not deliver it as done.
- A part that turns to show its other side (a card flipping, a head turning
  away) is a new drawing, not a hidden area: that is frame-by-frame work.
- Cast shadows are not painted into the layers: a shadow baked under a lid
  stays behind when the lid lifts. The game or the animation adds them.

## Files

- `scripts/layers.py` — `guide`, `cut`, `request`, `merge`, `check`. Needs
  Pillow and numpy.
- `references/layering.md` — what to cut and what to paint by subject, cutting
  technique, the studio checklist, faults and fixes, handing over to the rig.
