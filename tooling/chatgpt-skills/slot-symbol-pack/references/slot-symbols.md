# Slot symbols: roles, painting, art direction

## Why the rules exist

A symbol is seen at about 100 px, twenty to thirty at a time, for a fraction of
a second between spins. The player must tell at a glance *which* symbol it is
and *how much it matters*. Everything below serves those two readings.

## Roles

| Role | Typical ids | What it must say | Shape and detail | Animations |
| --- | --- | --- | --- | --- |
| `low` | L1…L5 | "common, small pay" | simplest forms of the set (card ranks or suits, small objects of the theme); one material, one accent colour; smallest visual mass | idle, land, win, clear |
| `high` | H1…H5 | "valuable" | a character or a rich object of the theme; more mass, more materials, a face or focal point; each high is a different silhouette family (round, tall, wide, spiky) | idle, land, win, clear — the win is the symbol's signature |
| `wild` | W | "I replace anything" | the most recognisable symbol on the board; own colour family not used by the pays; may fill its cell more than the others | idle, land, win, clear |
| `scatter` | S | "collect me for the bonus" | unlike every pay symbol in shape AND colour; often framed or emblem-like | idle, land, win, clear, anticipation, trigger |
| `special` | M, SW, C… | whatever its rule is (multiplier, collector, mystery, Super Wild) | a visible sign of its rule; a variant of the Wild keeps the Wild's family but changes silhouette | idle, land, win, clear (+ any extra animation the user names) |

The ids come from the game's maths. Keep them exactly as given; put them in
`MATH_ID`. File names stay camelCase (`highOwl`), never `H1_final`.

Within one game:

- **Rank is visible.** Lows are plainer and lighter than highs; the top high is
  the richest. If two symbols look equally important, one of them is wrong.
- **Shape before colour.** Squint, or look at the 96 px row of the sheet: every
  symbol must still be identifiable in grey. `validate` warns when two packs
  share most of their silhouette.
- **One hue family per symbol**, spread around the wheel across the set, so the
  board is readable by colour as a second cue.

## Painting rules

- Square canvas, transparent background, the whole subject inside with margin
  on four sides. Nothing cropped by the frame.
- One subject, centred, three-quarter or front view, slightly from above — the
  same camera for the whole set.
- Compact silhouette: the subject fills its square (`validate` warns under 30 %
  coverage). Long thin parts (antennae, whiskers, a sword held sideways)
  disappear at 100 px and waste the cell.
- Fully painted body: no transparent holes inside the silhouette, no parts
  floating away from it. A hole shows the board through the symbol and tears
  when the mesh bends.
- Rest pose made for animation: mouth slightly open if it will bite, wings half
  spread if they will flap, limbs clear of the body. A pose that is already at
  the extreme of its gesture has nowhere to go.
- Light from one direction, the same for the set (default: upper left), with a
  clear dark side. A dark outline or rim, consistent in weight, keeps the
  symbol off any board colour.
- NOT in the painting: drop shadow or ground shadow, outer glow, halo, sparkles,
  particles, lens flare, motion lines, a frame or tile behind the subject,
  watermark, signature, or text. Lettering such as "WILD" or "BONUS" only when
  the user asks for it — most studios add it in the game so it can be
  translated.
- Texture detail sized for the final display: features smaller than 1/40 of the
  subject turn to noise. Fewer, larger shapes.

## Matching an art direction

When references are attached, they are the brief. Before generating, write down
what you see in them (five lines, for yourself and in the final report):

1. palette: the six to ten dominant colours, and which are reserved (for the
   Wild, for the background);
2. rendering: flat / cel / painterly / 3D-like; how hard the shading edges are;
3. outline: colour, weight, inside lines or outside only;
4. lighting: direction, highlight shape, rim light or not;
5. proportions and attitude: chunky or slender, cute or menacing, how much the
   shapes are exaggerated.

Then:

- give the reference images to the image generation as inputs, with a prompt
  that names the subject and repeats those five points;
- compare on `preview/<name>_sheet.png`, where the references sit under the new
  symbol with both palettes. Ask: would a player believe the same artist drew
  both? Check outline weight and highlight shape first — they drift most;
- the manifest's `paletteMatch` is a rough number (share of the symbol's
  colours close to the reference palette). Low is a reason to look again, high
  is not proof. A new symbol legitimately brings its own accent colour;
- when the user attached the symbol itself, the match is already perfect: do
  not repaint it. If `normalize` refuses it (no transparency, too small,
  cropped), report exactly that and ask for a better file instead of redrawing
  it in "the same style".

## Image prompt

Adapt, do not paste blindly:

```text
A single slot-game symbol: <subject, with its pose and expression>.
Role: <low / high / wild / scatter> symbol of a <theme> game.
Style: <the five points from the references, or the agreed direction>.
Front three-quarter view, centred, the whole subject visible with free margin
on all sides, filling about 85 % of a square frame. Compact, bold silhouette
readable at 100 px. Fully painted body, no holes. Light from the upper left.
Transparent background. No shadow on the ground, no glow, no particles, no
frame, no text, no watermark.
```

Generate at the largest square size available. `normalize` needs the drawing to
be at least about 770 px on its long side.
