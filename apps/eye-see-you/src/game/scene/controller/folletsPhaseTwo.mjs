import {createPaletteWeights, paletteOrder} from '../palette/materialPhaseTwo.mjs';
const CLIPS = Object.freeze({irisNotch1:.5, irisNotch2:.5, irisNotch3:.5, irisReset:.4, ascend:1.3});
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(from,to,n)=>from+(to-from)*n;
const RGB=['r','g','b'];
const REGEX=/^(gauche|droit)_iris_notch_([123])_(on|off)$/;

/** Decorate the actual Phase 1 (or local GOGOLD) controller. Seconds everywhere.
 * All inputs are presentation cues supplied by the existing game state. */
export function addPhaseTwoBonus(existing, skeleton, tones, spine) {
  if(typeof existing?.update!=='function')throw new TypeError('Expected existing game controller.');
  const blend=spine?.MixBlend??{replace:2};
  const direction=spine?.MixDirection??{mixIn:0};
  const readWeights=createPaletteWeights(skeleton);
  const clip={};
  for (const [name,d] of Object.entries(CLIPS)) {
    const c=skeleton.data.findAnimation(name);
    if(!c||Math.abs(c.duration-d)>1e-5)throw new Error('Missing or invalid phase 2 clip: '+name);
    clip[name]=c;
  }
  for(const name of paletteOrder)for(const kind of ['irisNotchOn','irisNotchOff','irisFlare']) {
    if(!Array.isArray(tones[name]?.[kind])||tones[name][kind].length!==3||
       !tones[name][kind].every(x=>Number.isFinite(x)&&x>=0&&x<=1)) throw new Error('Missing or invalid eye tone: '+name+'/'+kind);
  }
  const slots=skeleton.slots.filter(s=>REGEX.test(s.data.name));
  const arcs=slots.filter(s=>s.data.name.endsWith('_on'));
  const flares=skeleton.slots.filter(s=>/^(gauche|droit)_iris_flare$/.test(s.data.name));
  if(slots.length!==12||arcs.length!==6)throw Error('Expected three off/on pairs per iris.');
  const boardEclipse = skeleton.findSlot('fond_eclipse');
  const eclipseLids=skeleton.slots.filter(s=>/^(gauche|droit)_paupiere_(haute|basse)_eclipse$/.test(s.data.name));
  const halo=skeleton.findSlot('halo_eclipse');
  if(!boardEclipse||eclipseLids.length!==4||!halo)throw Error('Missing Eclipse eye/scene slots.');
  const lids = skeleton.bones.filter(b=>/^(gauche|droit)_(haut|bas)_\d+$/.test(b.data.name));
  const irisBase = skeleton.slots.filter(s=>/^(gauche|droit)_(iris|blanc|reflet)$/.test(s.data.name));
  let restoreFrame=null, notchCount=0, motion=null, eclipse=0, paletteChange=null;
  function restore() {
    if(!restoreFrame)return;
    for(const [b,y] of restoreFrame.lids)b.y=y;
    for(const [s,rgb] of restoreFrame.eyes)RGB.forEach((c,i)=>s.color[c]=rgb[i]);
    restoreFrame=null;
  }
  function applyClip(c,time) {
    c.apply(skeleton,-1,Math.min(time,c.duration),false,null,1,blend.replace,direction.mixIn);
  }
  function beginClip(name) {
    motion={name,time:0,from:arcs.map(s=>s.color.a)};
  }
  function notch(count, {instant=false}={}) {
    if(!Number.isInteger(count)||count<0||count>3)throw new RangeError('Notch count must be between 0 and 3.');
    if (instant) {
      notchCount=count;motion=null;
      for(const s of arcs)s.color.a=Number(+s.data.name.match(REGEX)[2]<=count);
      for(const s of flares)s.color.a=0;
      return;
    }
    if (count===notchCount && motion?.name!=='ascend')return;
    notchCount=count;
    beginClip(count===0?'irisReset':'irisNotch'+count);
  }
  function react(name) {
    if(name==='ascend') { notchCount=0;beginClip('ascend');return 1.3; }
    if(typeof existing.react!=='function')throw new Error('Wrap the phase-one eye reactions before phase two.');
    restore(); return existing.react(name);
  }
  function setEclipse(active, {duration=.36}={}) {
    if(!Number.isFinite(duration)||duration<0)throw RangeError('Invalid palette fade duration.');
    const to=active?1:0;
    if(duration===0){eclipse=to;paletteChange=null;applyPalette(0);return;}
    paletteChange={from:eclipse,to,time:0,duration};
  }
  function applyPalette(dt) {
    if(paletteChange){
      const p=paletteChange;
      p.time+=dt;
      eclipse=mix(p.from,p.to,ease(p.time/p.duration));
      if(p.time>=p.duration){eclipse=p.to;paletteChange=null;}
    }
    boardEclipse.color.a=eclipse;
    for(const s of eclipseLids)s.color.a=eclipse;
    const w=readWeights(),vis=w[2];
    halo.color.a=vis*(tones.eclipseHaloMax??.26);
    for(const s of [...slots,...flares]) {
      const kind=s.data.name.endsWith('_on')?'irisNotchOn':s.data.name.endsWith('_off')?'irisNotchOff':'irisFlare';
      for(let k=0;k<3;k++)s.color[RGB[k]]=paletteOrder.reduce((acc,name,i)=>acc+w[i]*tones[name][kind][k],0);
    }
    return vis;
  }
  function update(dt) {
    if(!Number.isFinite(dt)||dt<0)throw RangeError('Expected non-negative time in seconds.');
    restore();
    const ret=existing.update(dt);
    const vis=applyPalette(dt);
    const affectedLids=motion?.name==='ascend'?lids.map(b=>[b,b.y]):[];
    const affectedEyes=vis>0?irisBase.map(s=>[s,RGB.map(c=>s.color[c])]):[];
    restoreFrame={lids:affectedLids, eyes:affectedEyes};
    for(const [s,rgb] of affectedEyes) {
      const tint=s.data.name.endsWith('_iris')?[1,.90,.70]:[1,.89,.73];
      RGB.forEach((c,i)=>s.color[c]=rgb[i]*mix(1,tint[i],vis));
    }
    if(motion){
      const m=motion, c=clip[m.name];
      m.time=Math.min(m.time+dt,c.duration);
      applyClip(c,m.time);
      const blendIn=m.name==='irisReset'?ease(m.time/.13):ease(m.time/.19);
      arcs.forEach((s,i)=>s.color.a=mix(m.from[i],s.color.a,blendIn));
      if(m.name==='ascend') {
        const envelope=ease(m.time/.14)*ease((c.duration-m.time)/.20);
        for(const [b,base] of affectedLids)b.y=mix(base,b.y,envelope);
      }
      if(m.time>=c.duration){motion=null;}
    }
    return ret;
  }
  const extended=Object.create(null), forwarded=new Map();
  for(const key of ['activate','setPower','release','busy','time','look','clearEyeReaction','stare',...Reflect.ownKeys(existing)]){
    if(['react','notch','setEclipse','update'].includes(key)||!(key in existing)||Object.hasOwn(extended,key))continue;
    Object.defineProperty(extended,key,{
      enumerable:true,get(){
        if(typeof existing[key]!=='function')return existing[key];
        if(!forwarded.has(key))forwarded.set(key,(...args)=>{restore();return existing[key](...args);});
        return forwarded.get(key);
      }
    });
  }
  return Object.assign(extended,{react,notch,setEclipse,update});
}
