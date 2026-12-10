/**
 * Decorative overlay for Spine 4.2 (time in seconds).
 * Never changes the power controller's setup pose, timing or callbacks.
 * Call restore before the base controller samples its current pose, then
 * applyAfterBase immediately after base update and before Spine renders.
 */
export const phaseOneClips = Object.freeze({
  blink:       { duration: .25, hold: false, mixIn: .026, mixOut: .04,  blend: 'replace' },
  widen:       { duration: .6,  hold: false, mixIn: .05,  mixOut: .13,  blend: 'replace' },
  dilate:      { duration: .8,  hold: false, mixIn: .05,  mixOut: .14,  blend: 'add' },
  stareCamera: { duration: 1,   hold: true,  mixIn: .10,  mixOut: 0,    blend: 'replace' },
  eclipse:     { duration: 1.2, hold: true,  mixIn: .10,  mixOut: 0,    blend: 'replace' },
  lookColumn3: { duration: .4,  hold: true,  mixIn: .07,  mixOut: 0,    blend: 'replace' },
  lookColumn4: { duration: .4,  hold: true,  mixIn: .07,  mixOut: 0,    blend: 'replace' },
  lookColumn5: { duration: .4,  hold: true,  mixIn: .07,  mixOut: 0,    blend: 'replace' },
});
const rx = {...phaseOneClips};
for (const name of ['lookColumn3','lookColumn4','lookColumn5']) delete rx[name];
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x*x*(3-2*x); };
const boneKeys = ['x','y','rotation','scaleX','scaleY','shearX','shearY'];
const rgba = ['r','g','b','a'];

export function createEyeReactionLayer(skeleton, spine) {
  if (!skeleton?.data?.findAnimation) throw new TypeError('Expected a Spine 4.2 eye skeleton.');
  const blender = spine?.MixBlend ?? { replace: 2, add: 3 };
  const direction = spine?.MixDirection ?? { mixIn: 0 };
  const clips = new Map(Object.entries(phaseOneClips).map(([name, spec]) => {
    const animation = skeleton.data.findAnimation(name);
    if (!animation || Math.abs(animation.duration - spec.duration) > 1e-5) {
      throw new Error('Missing or incorrect-duration eye reaction: ' + name);
    }
    return [name, { ...spec, animation }];
  }));
  // Snapshot only the groups owned by the extension. The current patch's look
  // calculations and callbacks always see the unmodified base pose.
  const bones = skeleton.bones.filter(b => /^(gauche|droit)_/.test(b.data.name));
  const slots = skeleton.slots.filter(s => /^(gauche|droit)_/.test(s.data.name));
  const saved = new Float64Array(bones.length*boneKeys.length + slots.length*rgba.length);
  let snapshotValid = false;
  function snapshot() {
    let i=0;
    for (const b of bones) for (const k of boneKeys) saved[i++] = b[k];
    for (const s of slots) for (const k of rgba) saved[i++] = s.color[k];
    snapshotValid = true;
  }
  function restore() {
    if (!snapshotValid) return;
    let i=0;
    for (const b of bones) for (const k of boneKeys) b[k] = saved[i++];
    for (const s of slots) for (const k of rgba) s.color[k] = saved[i++];
    snapshotValid = false;
  }
  let live = null, previous = null;
  const start = name => ({ name, time: 0, fade: 0, ...clips.get(name) });
  function clear(duration=.12, onlyLook=false) {
    if (onlyLook && !live?.name.startsWith('lookColumn')) return;
    if (!Number.isFinite(duration) || duration<0) throw new RangeError('Fade must be a non-negative number of seconds.');
    previous = duration && live ? { ...live, fade:0, fadeDuration:duration } : null;
    live = null;
  }
  // GOGOLD (2026-12-07) : d'un regard de colonne à un autre (bait qui passe à
  // la colonne suivante), le nouveau clip repartait de 0 — paupières au repos —
  // pendant que l'ancien s'effaçait : les yeux se refermaient à moitié puis se
  // rouvraient. Ici l'ancien est tenu et le nouveau entre directement dans sa
  // pose tenue (paupières ouvertes) : seul le regard glisse.
  const LOOK_GLIDE = .35;
  function play(name) {
    if (live?.name === name && live.hold) return;
    if (live?.name.startsWith('lookColumn') && name.startsWith('lookColumn')) {
      previous = { ...live, fade:0, fadeDuration:LOOK_GLIDE, held:true };
      live = { ...start(name), time:clips.get(name).duration, glide:0 };
      return;
    }
    clear(.11);
    live = start(name);
  }
  function react(name) {
    if (name == null) { clear(); return; }
    if (!Object.hasOwn(rx, name)) throw new RangeError('Unknown phase-one eye reaction: ' + name);
    play(name);
  }
  function look(column) {
    if (column == null) { clear(.13, true); return; }
    if (![3,4,5].includes(column)) throw new RangeError('Look target must be column 3, 4, 5 or null.');
    play('lookColumn' + column);
  }
  function pose(entry, alpha) {
    if (alpha <= 0) return;
    entry.animation.apply(skeleton, -1, Math.min(entry.time, entry.duration),
      false, null, alpha, blender[entry.blend], direction.mixIn);
  }
  function applyAfterBase(dt) {
    if (!Number.isFinite(dt) || dt<0) throw new RangeError('Delta must be a non-negative number of seconds.');
    if (snapshotValid) throw new Error('Eye base pose must be restored before updating the overlay.');
    if (previous) {
      previous.fade += dt;
      if (previous.fade >= previous.fadeDuration) previous=null;
    }
    if (live) {
      live.time += dt;
      if (!live.hold && live.time>=live.duration) live=null;
    }
    if (!live && !previous) return;
    snapshot();
    if (previous) pose(previous, previous.held ? 1 : 1-smooth(previous.fade/previous.fadeDuration));
    if (live) {
      if (live.glide !== undefined) live.glide += dt;
      const attack = live.glide !== undefined ? smooth(live.glide/LOOK_GLIDE)
        : live.mixIn ? smooth(live.time/live.mixIn) : 1;
      const release = live.mixOut ? smooth((live.duration-live.time)/live.mixOut) : 1;
      pose(live, attack*release);
    }
  }
  return { react, look, clear, restore, applyAfterBase };
}
