// Use the existing Stake/Pixi Spine instance; the host owns loading and ticking.
export function plantContactFromPixi(spine,worldPoint){
  const point={x:worldPoint.x,y:worldPoint.y};
  // Convert through the aim bone's parent. This accounts for Pixi's y-down
  // runtime as well as host position, rotation and scale.
  spine.pixiWorldCoordinatesToBone(point,spine.skeleton.findBone('aim'));
  return point;
}
export function createSymbolAnimator({skeleton,state},visualId,metadata,{onEvent}={}) {
  let id=visualId,destroyed=false;
  const listener={event:(_,event)=>onEvent?.(event.data.name,event)};state.addListener(listener);
  function idle(){if(destroyed)return;state.setAnimation(0,metadata.skins[id].idle,true);}
  function setSymbol(next){if(!metadata.skins[next])throw new Error('Unknown visual ID '+next);
    id=next;state.clearTracks();skeleton.setSkinByName(id);skeleton.setToSetupPose();idle();}
  function play(name){if(destroyed)return;const allowed=metadata.commonAnimations;if(!(name in allowed))throw new Error('Unknown symbol animation '+name);
    state.setAnimation(0,name,['hover','win_loop','anticipation'].includes(name));
    if(['land','win','appear'].includes(name))state.addAnimation(0,metadata.skins[id].idle,true,0);}
  function finish(){state.clearTracks();skeleton.setToSetupPose();idle();}
  function destroy(){destroyed=true;state.removeListener(listener);state.clearTracks();}
  setSymbol(id);return {setSymbol,idle,play,finish,destroy,get id(){return id}};
}
export function createPlantAnimator({skeleton,state},metadata,{onEvent}={}) {
  let destroyed=false;const aim=skeleton.findBone(metadata.aim.bone);
  const listener={event:(_,event)=>onEvent?.(event.data.name,event)};state.addListener(listener);
  function aimAt(contact){
    if(!Number.isFinite(contact.x)||!Number.isFinite(contact.y))throw new Error('Supply skeleton-local target coordinates');
    let x=contact.x-metadata.mouthContactLocal[0],y=contact.y-metadata.mouthContactLocal[1];
    const [sx,sy]=metadata.aim.stemOrigin;const dx=x-sx,dy=y-sy,dist=Math.hypot(dx,dy),max=metadata.aim.maxReach*metadata.aim.clampScale;
    const reachable=dist<=max;if(dist>max){x=sx+dx*max/dist;y=sy+dy*max/dist;}
    aim.x=x;aim.y=y;return {reachable,actualContact:{x:x+metadata.mouthContactLocal[0],y:y+metadata.mouthContactLocal[1]}};
  }
  function idle(mode='idle'){
    if(destroyed)return;if(!(mode in metadata.loops))throw new Error('Unknown plant loop '+mode);
    state.clearTracks();skeleton.setToSetupPose();state.setAnimation(0,mode,true);
    if(mode!=='sleep_loop'&&mode!=='blink_loop')state.setAnimation(1,'blink_loop',true);
    if(['idle','restless_loop'].includes(mode))state.setAnimation(2,'look_loop',true);
  }
  function play(name,{contact}={}){
    if(destroyed)return;if(!(name in metadata.oneShots))throw new Error('Unknown plant animation '+name);
    if(name==='blink'){state.setAnimation(1,'blink',false);state.addAnimation(1,'blink_loop',true,0);return;}
    state.clearTrack(1);state.clearTrack(2);skeleton.setSlotsToSetupPose();state.setAnimation(0,name,false);
    const targeting=name==='attack'?aimAt(contact||{x:-325,y:600}):null;
    state.addAnimation(0,'idle',true,0);state.addAnimation(1,'blink_loop',true,metadata.oneShots[name]);
    state.addAnimation(2,'look_loop',true,metadata.oneShots[name]);return targeting;
  }
  function finish(){idle();}
  function destroy(){destroyed=true;state.removeListener(listener);state.clearTracks();}
  idle();return {idle,play,aimAt,finish,destroy};
}
