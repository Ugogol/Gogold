# Squelette du prompt ChatGPT

Recopier ce squelette, remplacer CHAQUE `{{…}}` par le contenu tiré de la fiche
méca et de l'inventaire, ne retirer aucune section. Les blocs « Technical
specification », « Spine specification » et « Do not produce » se recopient
tels quels : ils viennent des reprises de BITE BLOOM.

````text
You are the art director and asset producer for "{{GAME_NAME}}", an HTML5 slot
game by the studio GoGold, published on Stake Engine. You will produce EVERY
visual asset and Spine animation of the game, plus the audio brief, so that the
game can be integrated without redrawing anything.

## 1. The game

{{THEME_PARAGRAPH: setting, mood, era, references — 4 to 6 sentences}}

Mechanic, as the player experiences it:
{{MECHANIC_SUMMARY: grid, how wins form, what the Wild does, features, Bonus,
multipliers, meters, paid modes — one bullet per rule, concrete}}

Each asset below exists because of one of these rules. Keep that link visible:
an asset must make its rule readable at a glance.

## 2. Work in phases — stop after each phase

Phase 1. Style bible: palette (8 to 12 hex colours), lighting, materials, line
weight, how creatures and objects are rendered, plus three test symbols
({{TEST_SYMBOLS}}). STOP and wait for my approval.
Phase 2. Symbols (static poses), then their Spine animations.
Phase 3. Board, backgrounds (layered), key art, logo.
Phase 4. Mechanic assets, Bonus assets, win presentation, win font.
Phase 5. Buy menu images, rules illustrations, cover tile.
Phase 6. Audio brief (text only).
At the end of every phase: list what you produced, update `manifest.csv`, and
wait for "next". Re-use the approved style bible images as reference for every
later image so the whole game looks like one hand made it.

## 3. Asset list

{{ASSET_TABLE: one row per asset from the inventory — file name (camelCase),
size in px, transparent yes/no, purpose (which rule it serves), animations with
exact names and durations}}

## 4. Technical specification (all raster assets)

- PNG 32-bit, sRGB, STRAIGHT alpha (not premultiplied). Opaque backgrounds may
  be PNG at maximum quality. Never WebP, never JPG for anything transparent.
- Sizes are the sizes listed above. Never smaller. Masters can be larger.
- Every symbol uses the SAME canvas (1024 × 1024); the drawing fills about 86 %
  of it, centred. Do not crop to the drawing.
- Every frame of one animation uses the SAME canvas, same origin; plan the
  canvas for the largest pose from frame 0.
- Silhouettes are fully painted: no transparent holes inside a body that would
  show the background when parts move.
- NO TEXT in any image except the logo: no "BIG WIN", no "FREE SPINS", no
  numbers, no button labels, no watermark, no signature. Panels and plates are
  delivered blank; the game writes the words.
- NO generic effects: no particles, sparkles, lens flares, glow halos, bokeh,
  speed lines or smoke unless the asset list names them. An effect is a drawn
  object of this world, or nothing.
- Symbols must be told apart by SHAPE, not only by colour, and stay readable at
  90 px. Low symbols are simpler than high symbols; special symbols have a
  distinct silhouette.
- Composition: keep the bottom 16 % of every 16:9 screen free of important
  detail (a control bar sits there) and the top right corner empty. Every 16:9
  background must still read when cropped to the centre in 9:16.
- File names in camelCase, no spaces, no "final", "v2", "test". Animation
  frames: `name_000.png`, `name_001.png`… at 60 fps.

## 5. Spine specification (every animated asset)

- Deliver per animated asset: the separated part PNGs, the Spine skeleton JSON,
  the atlas and its page PNG(s), in `spine/<assetName>/`.
- Skeleton JSON for Spine 4.2: `"skeleton": { "spine": "4.2.120", … }`.
  Rotation keys use `"value"` (never `"angle"`). Constraints, if any, go in the
  separate `ik`, `transform`, `path`, `physics` sections, NEVER in a single
  `constraints` section (that is 4.3 and is lost at runtime).
- Atlas: `pma: false`, pages at most 2048 × 2048, `filter: Linear, Linear`.
- Paint every part at least TWICE its on-screen size. A part shown at 300 px is
  painted at 600 px or more.
- Animation names and durations are exactly those of the asset list. Loops
  (`idle`) end on the exact pose they start with.
- Movement serves the rule: `land` lands, `win` is the big readable moment,
  `clear` empties the cell. Idle stays subtle (10 to 15 % amplitude).
- Before delivering, check your own JSON: version string, `value` keys, no
  `constraints` section, every attachment present in the atlas.
- If a valid Spine file cannot be produced for one asset, say so for that
  asset and deliver a 60 fps PNG sequence instead, same canvas on every frame.

## 6. Do not produce

The control bar, Spin button, BUY plate, Auto / Turbo / sound / menu / full
screen buttons, bet selector, menus, rules and win-table window frames, buy
menu cards, prices, volatility bars and all dialog boxes. GoGold provides them.

## 7. Delivery

A zip per phase with this structure:
`styleBible/ logo/ keyArt/ backgrounds/ board/ symbols/ spine/ mechanics/
bonus/ wins/ font/ buyMenu/ rules/ cover/ audioBrief.md manifest.csv`
`manifest.csv` columns: file, category, width, height, transparent, purpose,
animations.

## 8. Audio brief (phase 6, text only)

{{AUDIO_TABLE: one row per cue from the inventory — name, role, duration, loop
yes/no, mood}}
Format for the composer: WAV 48 kHz 24 bit, loops seamless at the loop point,
musical stings 3 s maximum, every effect in 4 variants where listed.
````
