---
name: slot-symbol-pack
description: Create a production-ready symbol for an HTML5 slot game — the painted still, a Spine 4.2 rig with idle, land, win and clear animations, paytable thumbnail, previews and manifest, zipped — matching a supplied art direction. Use whenever the user asks to create, draw, animate, rig or package a slot symbol (low, high, Wild, scatter, bonus), a set of symbols, or to turn an attached symbol image into an animated pack.
---

# Slot symbol pack

You deliver one folder per symbol that a slot studio can drop into its game
without redrawing or re-animating anything. The bundled script does the parts
that must be exact (canvas, Spine file, atlas, previews, validation); you do the
parts that need an eye (the painting, where the joints are, how it moves).

A pack that fails `validate` is not delivered. A pack you have not LOOKED at is
not delivered.

## What the user gets

```text
<name>/
  static/<name>.png        1024 x 1024, transparent — the rest pose
  paytable/<name>.png      256 x 256
  spine/<name>.json        Spine 4.2 skeleton: idle, land, win, clear (+ scatter extras)
  spine/<name>.atlas       pma: false
  spine/<name>.png         atlas page (the rest pose, or the packed layers)
  preview/                 one GIF and one strip per animation, rig map, size sheet
  manifest.json            role, durations, events, files
```

## Workflow

Work one symbol at a time through all seven steps. For a set, finish the first
symbol completely and show it before starting the others.

### 1. Read the request

Establish, from the message and attachments, before drawing anything:

- **name** (camelCase: `lowAcorn`, `highOwl`, `wild`, `scatter`) and **role**:
  `low`, `high`, `wild`, `scatter` or `special`. Read
  `references/slot-symbols.md` for what each role must look like and contain.
- **what each attachment is.** There are two cases and they are handled
  differently:
  - *the symbol itself* (the user wants THIS image animated): it is the art. Do
    not repaint, restyle or "improve" it. Go to step 3 with it.
  - *art direction* (other symbols of the game, a style board, a screenshot):
    it is the reference every new symbol must match. Go to step 2.
  If you cannot tell which, ask. This is the one question worth asking.
- the game's theme and the other symbols already in the set, if known (a new
  symbol must not share a silhouette with an existing one).

If no art direction exists at all, propose one in three lines (palette,
rendering, lighting), draw the first symbol, and get approval before the rest.

### 2. Paint the still

Follow "Painting rules" and "Matching an art direction" in
`references/slot-symbols.md`. Generate with a transparent background, square,
largest size available, the subject filling about 85 % of the frame with free
margin on all four sides. When references are attached, pass them to the image
generation as input images — never describe a style from memory when the
picture is available.

Then look at the result next to the references. Regenerate until it belongs to
the same game. Do not carry a "close enough" still into rigging: every later
file is built from it.

### 3. Normalize

```bash
python scripts/slotsym.py normalize <painted.png> --out work/<name>.png
python scripts/slotsym.py guide work/<name>.png
```

`normalize` removes cut-out residue, fits the drawing to 86 % of a 1024 canvas
and centres it. It refuses images with no real transparency, cropped drawings
and drawings too small to use. Fix the painting when it refuses; never work
around it (no background keying, no upscaling).

Open `work/<name>_guide.png`. It shows the symbol under a labelled pixel grid:
this is where you read every coordinate of the next step.

### 4. Write the spec

Copy `assets/example_spec.py` to `<name>_spec.py` and rewrite it for this
drawing. Read `references/animation.md` first: it gives the structure, the
durations and the amplitudes of each animation, and recipes by kind of subject.

- **Parts.** Name what can move in THIS drawing (a jaw, an ear, a wing, a
  petal, a lid, a flame). Two to five parts. Put each pivot on the drawn joint,
  read on the guide. Give each a soft mask covering only that part.
- **Animations.** Each one is a small performance of the character, not a
  transform of the picture: say in one sentence what the symbol *does* in its
  win before writing numbers.
- **Layers (optional).** If that sentence needs something to open, lift or
  cross over other paint, the symbol must first be cut into layers with the
  `slot-symbol-layers` skill. Then set `LAYERS = "layers/<name>"` in the spec:
  a part named like a layer rides its bone rigidly and needs no mask (see
  "Layered symbols" in `references/animation.md`).

### 5. Build and look

```bash
python scripts/slotsym.py build <name>_spec.py --out packs/
```

Open and inspect, every time:

- `preview/<name>_rig.png` — each part tinted with its bone colour, pivots as
  crosses. The tint must sit on the part and nothing else; the cross must sit
  on the joint. A tint that bleeds onto the body will drag the body.
- `preview/<name>_<anim>_strip.png` for each animation — look for tearing,
  stretched faces, a part detaching, the drawing leaving its cell.
- `preview/<name>_sheet.png` — the symbol at 384, 192 and 96 px on dark, mid
  and light boards, with the references underneath. It must read at 96 px on
  all three and belong with the references.

Change the spec and rebuild until all three are right.

### 6. Validate

```bash
python scripts/slotsym.py validate packs/<name>            # one symbol
python scripts/slotsym.py validate packs/*                 # the whole set
```

Fix every ERROR and rebuild. Treat every WARN as a question you must answer:
fix it, or state in the report why it is acceptable for this symbol. Never edit
the generated JSON by hand and never loosen the script to pass.

### 7. Deliver

Zip `packs/<name>/` (or the whole `packs/` for a set) and reply with:

1. the still and the win GIF shown inline;
2. the link to the zip;
3. the validator output, verbatim;
4. three lines: what the symbol does in idle / win, what you could not do (see
   limits below), and anything the user must decide.

## Limits — say them, do not hide them

- Without layers, the rig bends ONE painted image. It cannot show what was
  never painted: the inside of a mouth that opens wide, the body under a wing
  that lifts. Either design the gesture around this (the mouth is painted
  slightly open and *closes*), or cut the symbol into layers first with the
  `slot-symbol-layers` skill, which paints the hidden areas. If that skill is
  not available, say so instead of faking the reveal.
- Even with layers, a part cannot show its other side (a card flipping, a head
  turning away): that is frame-by-frame work, which neither skill produces.
- Glow, shine, shadow, particles and win frames are added by the game. Do not
  paint or animate them.
- The Spine page is delivered as PNG at master size. The studio downsizes,
  repacks and converts for its build; do not pre-shrink.
- The file plays in Spine runtimes 4.2. It is generated, not authored in the
  Spine editor, so it is not a `.spine` project file.

## Files

- `scripts/slotsym.py` — `normalize`, `guide`, `build`, `validate`. Needs
  Pillow and numpy.
- `assets/example_spec.py` — a complete, commented spec to copy.
- `references/slot-symbols.md` — roles, painting rules, matching an art
  direction, image prompt.
- `references/animation.md` — the four states, numbers, recipes, common faults.
- `references/integration.md` — what the pack contains technically and how a
  studio plugs it in; read only if the user asks about format or integration.
