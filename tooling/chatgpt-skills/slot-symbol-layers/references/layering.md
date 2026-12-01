# Layering a symbol for animation

## What to cut, what to paint behind

| Subject | Cut (over →) | Paint behind it | Leave to bending |
| --- | --- | --- | --- |
| Creature that bites | lower jaw (over head) | inside of the mouth: dark throat, tongue, back teeth, inner cheek | ears, whiskers, tail |
| Creature that roars / turns its head | head (over body) | neck and shoulders continuing under the head | limbs, tail |
| Winged creature | near wing (over body); far wing (behind body) | flank fur or shell under the near wing; the far wing's root | antennae, legs |
| Chest, book, shell, pod | lid or upper half (over body) | the interior: contents, inner walls, hinge side | lock, straps |
| Flower, carnivorous plant | front petal or upper lip (over body) | the heart of the flower, the inner side of the far petals | leaves, stem |
| Character holding an object | arm + object (over body) | torso and clothing under the arm | hair, cloth ends |
| Gem, coin, card suit, letter | nothing | — | everything |
| Emblem with a rotating centre (scatter) | centre motif (over ring) | the plate under the motif | ornaments |

Rules of thumb:

- **Nested parts**: cut the parent first, then the child with `--over <parent>`
  (head, then jaw `--over head`). The child follows the parent.
- **Two symmetric parts** (two wings in front of the body) are two cuts over
  the same layer; one `request` covers both.
- A part **behind** another needs only its hidden end extended, by a short
  length — enough for the rotation it will make, not a whole new limb.
- If the area that would be revealed is larger than about a third of the
  symbol, the gesture is too big for a cell: reduce the gesture, not the
  quality.

## Cutting technique

- Trace outside the silhouette freely, precisely along the join. The join is
  where the part's paint meets the neighbour's paint: follow the painted
  outline of the part, on its outer side, so the outline travels with the part.
- Where the part *merges* into the body with no painted edge (a neck into
  shoulders, a petal into the heart), cut through the middle of the blend and
  raise `--feather` (3–5): the soft edge hides the join, and the paint behind
  continues it.
- `--snap 0` turns edge snapping off when it grabs the wrong edge (busy
  texture, two outlines close together).
- Pivot on the drawn joint, never the part's centre. `check` prints all pivots
  for the animation spec.

## What to ask the image generation for

Give it: the request image (the area erased), the whole symbol, the art
direction references if any. Complete the printed prompt with:

1. **what is there**, concretely and in the symbol's own vocabulary ("the
   beetle's amber shell continues, with two darker ridges");
2. **how it is lit**: the area was covered, so it is in the cover's shade —
   darker and less saturated than the surface around it, darkest at the back,
   with the same light direction on anything that sticks out;
3. **the technique of the original**: same outline colour and weight, same
   brush or cel edges, same grain. No new highlights brighter than the
   existing ones.

Ask for nothing outside the area, and for a transparent background.

## Studio checklist — judge on the stress sheets, at full size

A fill is accepted when every line is true:

- **Continuity**: lines, planks, stripes and outlines that enter the area from
  outside continue through it at the same angle and thickness.
- **Material**: the revealed surface has the same grain and brush scale as its
  surroundings — not smoother, not noisier, not blurrier.
- **Depth**: the revealed area is in shadow, darker toward the back; it reads
  as *inside* or *under*, not as a sticker on the surface.
- **No ghost**: no faint copy or rim of the moved part remains where it was.
- **No halo**: no light or dark fringe around the moved part's edge.
- **Clean edges**: the moved part has its complete painted outline; nothing of
  the neighbour came with it; nothing of it stayed behind.
- **No gap**: the board never shows through inside the symbol, in any of the
  six poses, unless the design wants it (`--see-through <part>`).
- **Rest pose identical**: at rest the symbol is the original still. Flip
  between the two: nothing may move or change colour.
- **Reads at 96 px**: the revealed content is simple enough to be understood
  small — two or three shapes, not a detailed scene.

## Faults and fixes

| What you see | Cause | Fix |
| --- | --- | --- |
| `merge` refuses: "it was redrawn" | the generation repainted the whole symbol | regenerate; insist on keeping everything outside the erased area; send fewer extra images |
| `merge` refuses: opaque background | the generation filled the background | regenerate asking for a transparent background |
| `merge` refuses: area left empty | the prompt did not say what is behind | name the content explicitly |
| WARN flat fill | a smooth gradient where the surroundings have grain | ask for the material by name, with its texture |
| WARN much lighter / darker | either a correct dark interior, or a mismatch | look at the stress sheet; keep it if it reads as depth |
| ERROR layer in pieces | the polygon missed a bit of the part or bit into the neighbour | redo that cut; check `cut.png` |
| ERROR see-through gap | the paint does not reach as far as the part travels | regenerate asking the hidden surface to extend further under the part |
| a bright line along the cut at rest | feather too wide on a high-contrast edge | lower `--feather`, or cut along the outer side of the outline |
| the revealed paint looks pasted on | no shading from the cover | regenerate with the lighting sentence above |

## Into a rig (with the `slot-symbol-pack` skill)

In the symbol's spec:

```python
LAYERS = "layers/<name>"          # the folder `check` passed
PARTS = [
    {"bone": "jaw", "parent": "head", "pivot": (412, 598)},   # a layer: no mask
    {"bone": "head", "pivot": (500, 640)},                     # a layer: no mask
    {"bone": "tail", "pivot": (760, 800), "mask": ellipse(840, 820, 120, 80)},  # bends the body layer
]
```

- A part whose name is a layer rides its bone rigidly: give it the pivot
  printed by `check` and no mask. A child layer names its parent bone.
- Parts without a layer still bend the paint with a mask; they act on the
  `body` layer unless `"layer": "<layer name>"` says otherwise.
- With real layers the gestures can be real: a jaw opening 20–30°, a lid
  lifting, a wing sweeping across the body. Keep the amplitudes of the
  animation reference; what changes is what the movement shows.
