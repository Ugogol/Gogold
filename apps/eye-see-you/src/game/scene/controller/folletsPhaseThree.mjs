/** FACE-À-FACE presentation layer for the existing Spine 4.2 controller chain.
 * All time values are seconds; gameplay and the palette are owned by the game. */
export const stareDurations=Object.freeze({
  stareOpen:2,stareHold:3,stareCloseSlow:1,stareCloseSnap:.6
});
const aliases=Object.freeze({
  open:'stareOpen',hold:'stareHold',closeSlow:'stareCloseSlow',closeSnap:'stareCloseSnap',
  stareOpen:'stareOpen',stareHold:'stareHold',stareCloseSlow:'stareCloseSlow',stareCloseSnap:'stareCloseSnap'
});
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};

export function addFaceAFaceVisuals(existing,skeleton,spine){
  if(typeof existing?.update!=='function'||!skeleton?.data?.findAnimation)
    throw new TypeError('Expected existing controller and installed Phase 3 Spine skeleton.');
  const blend=spine?.MixBlend?.replace??2,direction=spine?.MixDirection?.mixIn??0;
  const clips={};
  for(const [name,seconds] of Object.entries(stareDurations)){
    const a=skeleton.data.findAnimation(name);
    if(!a||Math.abs(a.duration-seconds)>1e-5)throw new Error('Missing FACE-À-FACE clip: '+name);
    clips[name]=a;
  }
  // These are the only native fields authored in FACE-À-FACE; notches
  // are not reanimated (their opacity is gated with the relevant eye).
  const dest=[];
  for(const b of skeleton.bones){
    const name=b.data.name;
    if(/^(gauche|droit)_(haut|bas)_\d+$/.test(name))dest.push([b,'y']);
    if(/^(gauche|droit)_(iris|pupille)$/.test(name))for(const p of ['x','y','scaleX','scaleY'])dest.push([b,p]);
  }
  const opacityNames=/^(gauche|droit)_(blanc|iris|pupille|reflet|iris_notch_[123]_(on|off)|iris_flare)$/;
  const notch=[];
  for(const s of skeleton.slots)if(opacityNames.test(s.data.name)){
    dest.push([s.color,'a']);
    if(s.data.name.includes('_notch_')||s.data.name.endsWith('_flare'))notch.push(s);
  }

  const capture=()=>Float64Array.from(dest,([target,k])=>target[k]);
  const assign=values=>{dest.forEach(([target,k],i)=>{target[k]=values[i];});};
  let saved=null,active=null;
  function restore(){
    if(!saved)return;
    assign(saved);saved=null;
  }
  function apply(name,t){
    clips[name].apply(skeleton,-1,t,false,null,1,blend,direction);
  }
  function setPoseMix(from,weight){
    const to=capture();
    dest.forEach(([p,k],i)=>{p[k]=from[i]+(to[i]-from[i])*weight;});
  }
  function stare(mode, options={}){
    const m=mode==null || mode==='clear' ? null : aliases[mode];
    if(mode!=null&&mode!=='clear'&&!m)throw new RangeError('Unknown FACE-À-FACE cue: '+mode);
    if((!m&&!active)||active?.mode===m)return;
    const fallback=m==='stareOpen'?.11:m==='stareHold'?.12:m===null?.18:.10;
    const mix=options.mix??fallback;
    if(!Number.isFinite(mix)||mix<0)throw new RangeError('Mix duration must be non-negative.');
    if(!m&&mix===0){restore();active=null;return;}
    active={mode:m,time:0,age:0,mix,from:capture()};
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<0)throw new RangeError('Delta must be non-negative.');
    restore();
    const result=existing.update(dt);
    if(!active)return result;
    const a=active;a.age+=dt;a.time+=dt;
    if(a.mode===null&&a.age>=a.mix){active=null;return result;}
    if(a.mode==='stareOpen'&&a.time+1e-8>=stareDurations.stareOpen){
      a.mode='stareHold'; a.time=Math.max(0,a.time-stareDurations.stareOpen);
    }
    saved=capture();
    if(a.mode!==null){
      const dur=stareDurations[a.mode];
      if(a.mode==='stareHold')a.time%=dur;
      else a.time=a.time+1e-8>=dur?dur:a.time;
      apply(a.mode,a.time);
      for(const s of notch){
        const side=s.data.name.split('_')[0];
        const gate=skeleton.findSlot(side+'_blanc')?.color.a??1;
        s.color.a*=gate;
      }
    }
    if(a.mix>0&&a.age<a.mix)setPoseMix(a.from,smooth(a.age/a.mix));
    return result;
  }

  const fx=Object.create(null),bound=new Map();
  for(const key of ['activate','setPower','release','busy','time','react','look','notch','setEclipse','clearEyeReaction',...Reflect.ownKeys(existing)]){
    if(['update','stare','stareState'].includes(key)||!(key in existing)||Object.hasOwn(fx,key))continue;
    Object.defineProperty(fx,key,{enumerable:true,get(){
      if(typeof existing[key]!=='function')return existing[key];
      if(!bound.has(key))bound.set(key,(...args)=>{restore();return existing[key](...args);});
      return bound.get(key);
    }});
  }
  Object.assign(fx,{update,stare});
  Object.defineProperty(fx,'stareState',{enumerable:true,get(){
    const a=active;
    return a ? {clip:a.mode,time:a.time,terminal:a.mode!==null&&a.mode!=='stareHold'&&a.time>=stareDurations[a.mode]} : null;
  }});
  return fx;
}
