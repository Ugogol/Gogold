import {createEyeReactionLayer} from './oraclePosePhaseOne.mjs';

/**
 * Decorate the currently deployed GOGOLD controller without copying its code.
 * The exact controller passed in is still responsible for activation,
 * release, update, motion, charge and any ignition callbacks.
 */
export function addPhaseOneEyeReactions(existing, skeleton, spine) {
  if (!existing || typeof existing.update !== 'function') {
    throw new TypeError('Pass in your existing GOGOLD controller instance.');
  }
  const layer = createEyeReactionLayer(skeleton, spine);
  const wrapped = Object.create(null);
  const forwarded = new Map();
  function method(name) {
    if (!forwarded.has(name)) forwarded.set(name, (...args) => {
      layer.restore();
      return existing[name](...args);
    });
    return forwarded.get(name);
  }
  // Forward live getters and preserve the original method receiver.
  for (const name of ['activate','setPower','release','busy','time','notch','stare', ...Reflect.ownKeys(existing)]) {
    if (name==='update'||name==='look'||name==='react'||name==='clearEyeReaction'||name in wrapped || !(name in existing)) continue;
    Object.defineProperty(wrapped,name,{enumerable:true,
      get:()=>typeof existing[name]==='function' ? method(name) : existing[name],
      set:v=>{existing[name]=v;}});
  }
  Object.assign(wrapped, {
    update(dt) {
      if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Delta must be a non-negative number of seconds.');
      layer.restore();
      const ret = existing.update(dt);
      layer.applyAfterBase(dt);
      return ret;
    },
    react:layer.react,
    look:layer.look,
    clearEyeReaction:layer.clear,
  });
  return wrapped;
}
