# What the pack contains, technically

Read this only when the user asks about the format or how to plug the pack in.

## Skeleton (`spine/<name>.json`)

- Spine JSON, declared `4.2.120`. Loads in Spine runtimes 4.2 (checked against
  `spine-core` 4.2.74, vertex for vertex).
- Bones: `root` → `symbol` → the parts of the spec. One slot `symbol`, one skin
  `default`, one weighted mesh attachment named `<name>` (same as the atlas
  region). A layered symbol has one slot and one mesh per layer, back to
  front, with regions named `<name>_<layer>` trimmed and packed on the page.
  Skeleton units = pixels of the 1024 canvas, origin at the centre, Y up.
- Animations named by state: `idle`, `land`, `win`, `clear` (`anticipation`,
  `trigger` for a scatter). Linear keys, sampled at 30 per second then thinned.
- Events: `contact`, `win_peak`, `cleared`, `trigger_peak`.
- Deliberately absent, because 4.2 runtimes mishandle them or the studio adds
  them itself: `"angle"` rotation keys (pre-4.1; a 4.2 runtime reads `value`
  and the rig silently freezes), a single `constraints` section (4.3; silently
  dropped), constraints, physics, clipping, premultiplied alpha.

## Atlas (`spine/<name>.atlas`, `spine/<name>.png`)

One page, `pma: false`, `filter: Linear, Linear`, regions unrotated. For a
single-image symbol the page is the rest pose itself (1024 × 1024, identical to
`static/<name>.png`); for a layered symbol it holds the layers (at most
2048 × 2048).

## For the studio

- Display size is set by scaling the skeleton in the game (the drawing is about
  880 units wide; a cell of 120 units needs a scale near 0.13).
- For the build: downsize the page to about twice the on-screen size, convert
  it to the format the game loads, and merge several symbols on one atlas if
  wanted. The mesh uses UVs, so resizing the page does not change the skeleton;
  merging pages requires remapping the UVs to the new region.
- Rest pose of every animation is the setup pose, so animations can be chained
  or cross-faded with any mix time.
- `manifest.json` lists durations, loops and events for the game's timing code.
