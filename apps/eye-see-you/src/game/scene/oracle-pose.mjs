const fields = ['x', 'y', 'scaleX', 'scaleY'];

// Spine 4.2 enum values. Pass the exported enums as the third argument when available.
const spine42 = { MixBlend: { setup: 0 }, MixDirection: { mixIn: 0 } };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const ease = value => {
  const x = clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, weight) => a + (b - a) * weight;

export function createOracleController(skeleton, config, spine = spine42) {
  const [idleName, ...powerNames] = config.states;
  const bones = skeleton.bones.filter(({ data: { name } }) =>
    /^(gauche|droit)_(haut_\d+|bas_\d+|iris|pupille)$/.test(name)
  );
  const eyeSlots = skeleton.slots.filter(({ data: { name } }) =>
    /^(gauche|droit)_(blanc|iris|pupille|reflet)$/.test(name)
  );
  const paletteSlots = config.palettes.map(group => group.map(name => skeleton.findSlot(name)));
  const haloSlots = config.halos.map(name => skeleton.findSlot(name));
  const eyeOffsets = Object.fromEntries(Object.entries(config.eyes).map(([name, eye]) =>
    [name, bones.findIndex(bone => bone.data.name === eye.aim) * fields.length]
  ));
  if (!bones.length || !eyeSlots.length ||
      [...paletteSlots.flat(), ...haloSlots].some(slot => !slot) ||
      Object.values(eyeOffsets).some(index => index < 0)) {
    throw new Error('Oracle skeleton and configuration do not match.');
  }

  function requiredAnimation(name) {
    const animation = skeleton.data.findAnimation(name);
    if (!animation) throw new Error(`Missing oracle animation: ${name}`);
    return animation;
  }

  const idle = requiredAnimation('idle');

  function sample(animation, time) {
    animation.apply(skeleton, -1, time, false, null, 1,
      spine.MixBlend.setup, spine.MixDirection.mixIn);
  }

  function capture() {
    return {
      bones: bones.flatMap(bone => fields.map(field => bone[field])),
      eyes: eyeSlots.map(slot => slot.color.a),
    };
  }

  function applyPose(pose) {
    for (let i = 0; i < bones.length; i++) {
      for (let j = 0; j < fields.length; j++) bones[i][fields[j]] = pose.bones[i * fields.length + j];
    }
    for (let i = 0; i < eyeSlots.length; i++) eyeSlots[i].color.a = pose.eyes[i];
  }

  skeleton.setToSetupPose();
  const presets = new Map(powerNames.map(name => {
    applyPose(captureSetup());
    sample(requiredAnimation(`pose_${name}`), 0);
    return [name, capture()];
  }));

  function captureSetup() {
    return {
      bones: bones.flatMap(bone => fields.map(field => bone.data[field])),
      eyes: eyeSlots.map(slot => slot.data.color.a),
    };
  }

  applyPose(captureSetup());
  sample(idle, 0);
  const rest = capture();
  const restWeights = config.states.map((_, index) => Number(index === 0));
  let weights = restWeights.slice();
  let haloLevels = powerNames.map(() => 0);
  let mode = idleName;
  let transition = null;
  let clock = 0;
  let idleTime = 0;

  function applyColors() {
    // Layering normalized weights on opaque textures gives the same mix on every
    // backdrop and every lid, including a third power activated in mid-transition.
    let cumulative = 0;
    const alphas = weights.map(weight => {
      cumulative += weight;
      return cumulative > 0 ? weight / cumulative : 0;
    });
    for (const group of paletteSlots) {
      for (let i = 0; i < group.length; i++) group[i].color.a = alphas[i];
    }
    for (let i = 0; i < haloSlots.length; i++) {
      haloSlots[i].color.a = haloLevels[i];
    }
  }

  function begin(next, destination, duration) {
    const input = {
      fromPose: capture(),
      fromWeights: weights.slice(),
      fromHalos: haloLevels.slice(),
      toPose: destination,
      toWeights: config.states.map(name => Number(name === next)),
      toHalos: powerNames.map(name => Number(name === next)),
      next, duration, time: 0,
    };
    transition = input;
  }

  function setPower(name, targets = {}) {
    const preset = presets.get(name);
    if (!preset) throw new RangeError(`Unknown oracle power: ${name}`);
    const destination = { bones: preset.bones.slice(), eyes: preset.eyes };
    for (const [label, { origin }] of Object.entries(config.eyes)) {
      const target = targets[label] ?? targets.commun;
      if (!target) continue;
      if (!Array.isArray(target) || !target.every(Number.isFinite) || target.length !== 2) {
        throw new TypeError('An aim target must be an [x, y] point in oracle coordinates.');
      }
      const offset = eyeOffsets[label];
      destination.bones[offset] = 62 * Math.tanh((target[0] - origin[0]) / 245);
      destination.bones[offset + 1] = -47 * Math.tanh((target[1] - origin[1]) / 150);
    }
    begin(name, destination, config.timings[name].enter);
  }

  function release() {
    const previous = transition?.next ?? mode;
    if (previous === idleName) return;
    begin(idleName, rest, config.timings[previous].release);
  }

  function update(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
      throw new RangeError('Elapsed time must be a non-negative number of seconds.');
    }
    clock += seconds;
    if (transition) {
      const change = transition;
      change.time = Math.min(change.time + seconds, change.duration);
      const t = change.time / change.duration;
      const directed = change.next !== idleName;
      const lids = ease(t);
      const color = directed ? ease((t - .18) / .82) : lids;
      const aim = directed ? ease(t / .70) : lids;
      const next = {
        bones: change.fromPose.bones.map((x, i) => {
          const field = i % fields.length;
          const bone = bones[Math.floor(i / fields.length)];
          const iris = field < 2 && bone.data.name.endsWith('_iris');
          return lerp(x, change.toPose.bones[i], iris ? aim : lids);
        }),
        eyes: change.fromPose.eyes.map((x, i) => lerp(x, change.toPose.eyes[i], lids)),
      };
      applyPose(next);
      weights = change.fromWeights.map((x, i) => lerp(x, change.toWeights[i], color));
      haloLevels = change.fromHalos.map((x, i) => {
        const to = change.toHalos[i] * (.93 + .07 * Math.cos(clock * 5 + i));
        return lerp(x, to, color);
      });
      if (t === 1) {
        mode = change.next;
        idleTime = 0;
        transition = null;
      }
    } else if (mode === idleName) {
      idleTime = (idleTime + seconds) % idle.duration;
      sample(idle, idleTime);
    } else {
      haloLevels = powerNames.map((name, i) =>
        name === mode ? .93 + .07 * Math.cos(clock * 5 + i) : 0
      );
    }
    applyColors();
  }

  applyColors();
  return { setPower, release, update };
}
