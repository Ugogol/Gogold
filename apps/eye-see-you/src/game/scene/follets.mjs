import { createOracleController } from './oracle-pose.mjs';

export const PALETTES = ['violet', 'menthe', 'corail', 'bleu_or'];

const TONES = [[.32,1,.90],[.35,1,.78],[1,.39,.18],[1,.80,.25]];
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x*x*(3-2*x); };
const mix = (a,b,t) => a+(b-a)*t;
const blend = (a,b,t) => a.map((v,i)=>mix(v,b[i],t));
const unit = index => PALETTES.map((_,i)=>Number(i===index));
const TAU = Math.PI*2;
const rad = Math.PI/180;
const angle = (x,y) => Math.atan2(y,x)/rad;
const nearAngle = (a,b) => a + ((b-a+540)%360-180);
const addRotation = (a,b,t) => mix(a,nearAngle(a,b),t);

const FLAME_STATIONS = 5;
const FIRE_RGB = [[.2,1,.76],[.09,1,.52],[1,.16,.09],[.21,.55,1]];
const REST_FIRE = Object.freeze({mode:0,energy:0,travel:0,landing:0,heading:90,speed:0});
function hover(w,i,t) {
  const phase=t*TAU/8,offset=i*1.63;
  const wave=(n,p)=>Math.sin(n*phase+offset+p);
  return {x:w.home[0]+2.9*wave(2,.3)+1.2*wave(3,1.1),
    y:w.home[1]+6.4*wave(3,0)+1.35*wave(2,.86),
    r:1.55*wave(2,1.8),sx:1+.018*wave(4,1.1),sy:1-.014*wave(4,1.1),
    bend:4.3*wave(5,-.4),middle:5.7*wave(5,-1.35)+1.6*wave(3,.3),
    tip:8.1*wave(5,-2.36)+2.5*wave(7,-.8),alpha:1,glow:0,fire:REST_FIRE};
}

function makeFlight(w,i,t,order,eyes,initialWeights) {
  const start=hover(w,i,t),dx=order.x-start.x,dy=order.y-start.y,dist=Math.hypot(dx,dy);
  const ux=dist>.01?dx/dist:(w.eye==='gauche'?1:-1),uy=dist>.01?dy/dist:0;
  const back=Math.min(11,dist*.06),ax=start.x-ux*back,ay=start.y-uy*back;
  const side=w.id.endsWith('haut')?-1:1,arc=Math.min(67,dist*.11)*side;
  const nx=-uy*Math.sign(ux||1),ny=ux*Math.sign(ux||1);
  const wind=[0,.40,.32,.36][order.mode]+.038*(order.index%3);
  const fly=.37+Math.min(dist,1100)*.00014;
  return {start,time:t,order,initialWeights,wind,fly,hit:t+wind+fly,end:t+wind+fly+.52,
    ax,ay,bx:ax+dx*.32+nx*arc,by:ay+dy*.32+ny*arc,
    cx:order.x-dx*.26+nx*arc*.44,cy:order.y-dy*.26+ny*arc*.44,ux,uy};
}

function path(f,u) {
  u=clamp(u);
  // Cubic acceleration leaves the held anticipation with zero velocity.
  const k=u*u*(2.25-1.25*u),q=1-k;
  const {ax,ay,bx,by,cx,cy,order}=f;
  return {x:q*q*q*ax+3*q*q*k*bx+3*q*k*k*cx+k*k*k*order.x,
    y:q*q*q*ay+3*q*q*k*by+3*q*k*k*cy+k*k*k*order.y,
    r:angle(q*q*(bx-ax)+2*q*k*(cx-bx)+k*k*(order.x-cx),
      q*q*(by-ay)+2*q*k*(cy-by)+k*k*(order.y-cy))};
}

function flightPose(w,i,t,f,eyes,ambient){
  const age=t-f.time,after=t-f.hit,u=(age-f.wind)/f.fly;
  const base=hover(w,i,t),target=unit(f.order.mode);
  let weights=blend(f.initialWeights,target,ease(age/(f.wind*.72)));
  if(after>=.17){
    const k=ease((after-.17)/.35);
    return {...base,sx:base.sx*(.58+.42*k),sy:base.sy*(.58+.42*k),alpha:k,weights:blend(target,ambient,k)};
  }
  const charging=u<0,charge=ease(age/f.wind),travel=ease(u/.39);
  const source=charging?{x:mix(base.x,f.ax,charge),y:mix(base.y,f.ay,charge)}:path(f,u);
  const heat=ease(age/(f.wind*.66))*(1-ease(after/.155));
  const squash=charge*(1-travel);
  const late=ease(u/.31);
  const fire={mode:f.order.mode,energy:heat,travel,landing:ease(after/.16),
    heading:path(f,u).r,speed:Math.sin(Math.PI*clamp(u)*.7),age,u};
  return {...base,x:source.x,y:source.y,
    r:base.r+4.3*squash*(w.eye==='gauche'?1:-1),
    sx:base.sx*(1+.085*squash)*(1-.60*late),sy:base.sy*(1-.12*squash)*(1-.60*late),
    bend:base.bend*(1+charge*.55),middle:base.middle*(1+charge*.6),tip:base.tip*(1+.75*charge),
    alpha:1-late,glow:heat,fire,weights};
}

const tone=weights=>[0,1,2].map(c=>weights.reduce((sum,w,i)=>sum+w*TONES[i][c],0));
const white=[1,1,1];
const shape=(x,y,r,sx,sy,alpha,rgb=white)=>({x,y,r,sx,sy,alpha:clamp(alpha),rgb});
const off=()=>shape(0,0,0,1,1,0);

function flamePose(w,i,t,p,f){
  const fire=p.fire,mode=fire.mode,rgb=FIRE_RGB[mode],heat=fire.energy;
  const crown=shape(p.x,p.y,p.r,p.sx,p.sy,heat*p.alpha*.95,rgb);
  const glow=shape(p.x,p.y,0,1.65,1.28,heat*(.25+.06*Math.sin(t*21+i)),rgb);
  const spare=off(),rails=[];
  if(!mode){
    return {mode,crown,glow,rails,spare,alpha:0};
  }
  // Buoyancy lifts an igniting flame. As the head accelerates, its wake turns
  // downstream, each subsequent section responding later than the previous one.
  const u=fire.u,rot=90+(w.eye==='gauche'?6:-6),charge=ease(fire.age/f.wind);
  const life=1-fire.landing, length=(.13+.34*charge+.49*fire.travel+.13*fire.speed)*life;
  const width=(.28+.46*charge-.26*fire.travel)*life;
  let cx=p.x,cy=p.y;
  for(let n=0;n<FLAME_STATIONS;n++){
    const s=n/(FLAME_STATIONS-1),lag=s*.105,backU=u-lag/f.fly;
    const turn=ease((u+.105-lag/f.fly)/.45);
    const bearing=addRotation(rot,path(f,backU).r,turn);
    const wv=t*19+i*.91-s*5.7;
    const flick=(Math.sin(wv)*5.5+Math.sin(wv*1.6-.28*s)*2.1)*s;
    const a=(bearing+flick)*rad,co=Math.cos(a),si=Math.sin(a);
    if(n){const span=186/(FLAME_STATIONS-1)*length;cx-=co*span;cy-=si*span;}
    for(const sign of [-1,1]){
      const ripple=(2.3*Math.sin(wv+sign*.8)+1.5*Math.sin(wv*1.4-sign))*s*width;
      const side=sign*(26*width+ripple)+(2.4*Math.sin(wv-.45)*s*width);
      const drift=4.2*s*width*Math.sin(wv+sign*1.7);
      rails.push(shape(cx-si*side+co*drift,cy+co*side+si*drift,bearing+flick*.4,
        Math.max(.02,length),Math.max(.02,width),1));
    }
  }
  // A second short tongue peels off the painted body only during ignition.
  const posAngle=(w.heading+p.r)*rad,baseOffset=39*p.sx;
  const wake=1-ease((u+.012)/.26),tilt=81+(i%2?12:-9)+11*Math.sin(t*13+i);
  Object.assign(spare,shape(p.x-Math.cos(posAngle)*baseOffset,p.y-Math.sin(posAngle)*baseOffset,
    tilt,(.12+.17*charge)*wake,(.13+.20*charge)*wake,heat*.72*wake));
  return {mode,crown,glow,rails,spare,alpha:heat};
}

function sampleWisp(w,i,t,f,eyes,ambient){
  const p=f?flightPose(w,i,t,f,eyes,ambient):{...hover(w,i,t),weights:ambient};
  const flame=flamePose(w,i,t,p,f);
  let flash=off(),ring=off(),sparkA=off(),sparkB=off();
  if(f){
    const after=t-f.hit;
    if(after>=0 && after<=.41){
      const u=clamp(after/.41),s=ease(u),{x,y}=f.order,bloom=(1-u)**1.85,col=FIRE_RGB[f.order.mode];
      flash=shape(x,y,5+8*s,.55*(1-.73*s),.62*(1-.73*s),bloom,blend(col,white,.84));
      ring=shape(x,y,0,.22+1.00*s,.22+1.00*s,.73*bloom,col);
      const mote=(delay,dir,dy)=>{
        const v=clamp((after-delay)/.30),d=ease(v),scale=.18*(1-.70*d);
        return shape(x+dir*(10+20*d),y+dy*(10+22*d),-8+29*d,scale,scale,Math.sin(Math.PI*v)**.80,blend(col,white,.5));
      };
      sparkA=mote(.026,1,-1);sparkB=mote(.055,-.78,.76);
    }
  }
  return {id:w.id,body:p,flame,glow:flame.glow,flash,ring,sparkA,sparkB};
}

function targetList(name,cells) {
  const mode=PALETTES.indexOf(name);
  if(mode<1)throw new RangeError('Pouvoir inconnu : '+name);
  if(!Array.isArray(cells))throw new TypeError('Une liste de cibles est requise.');
  const result=cells.map((cell,index)=>{
    const x=cell?.x,y=cell?.y,eye=cell?.eye;
    if(!Number.isFinite(x)||!Number.isFinite(y))throw new TypeError('Chaque cible a un centre x, y fini.');
    if(eye!==undefined && eye!=='gauche' && eye!=='droit')throw new TypeError('eye doit être gauche ou droit.');
    return {x,y,eye,id:cell.id??index,index,mode,power:name};
  });
  const sorted=result.slice().sort((a,b)=>a.x-b.x);
  for(const [rank,o] of sorted.entries()) {
    o.eye??=mode===1?'gauche':mode===2?'droit':(sorted.length===1 ? o.x<835 : rank<Math.ceil(sorted.length/2))?'gauche':'droit';
  }
  return result;
}

export function createWispMotion(config,{onImpact=()=>{}}={}) {
  const {wisps,eyes}=config, jobs=wisps.map(()=>null), queue=[];
  const lastUse=wisps.map(()=>-1);
  let useCount=0;
  let time=0, batch=0, mood={from:unit(0),to:unit(0),time:0,duration:1},mode=0;
  const weights=(t=time)=>blend(mood.from,mood.to,ease((t-mood.time)/mood.duration));
  function color(next,duration){mood={from:weights(),to:unit(next),time,duration};mode=next;}
  function dispatch() {
    for(const i of wisps.map((_,i)=>i).sort((a,b)=>lastUse[a]-lastUse[b])){
      if(jobs[i])continue;
      const at=queue.findIndex(q=>q.eye===wisps[i].eye);
      if(at>=0){jobs[i]=makeFlight(wisps[i],i,time,queue.splice(at,1)[0],eyes,weights());lastUse[i]=++useCount;}
    }
  }
  function activate(name,cells) {
    const orders=targetList(name,cells), ticket=++batch;
    color(PALETTES.indexOf(name),config.timings[name].enter);
    for(const o of orders)queue.push({...o,batch:ticket});
    dispatch();
    return {ticket,orders};
  }
  function release(){if(mode)color(0,config.timings[PALETTES[mode]].release);}
  function update(dt) {
    if(!Number.isFinite(dt)||dt<0)throw new RangeError('Delta attendu en secondes positives ou nulles.');
    const end=time+dt, signals=[];
    while(true){
      let next=Infinity;
      for(const f of jobs)if(f)next=Math.min(next,f.signaled?f.end:f.hit);
      if(next>end)break;
      time=next;
      for(let i=0;i<jobs.length;i++){
        const f=jobs[i];if(!f)continue;
        if(!f.signaled && f.hit<=time){f.signaled=true;signals.push({...f.order,wisp:wisps[i].id,time:f.hit});}
        if(f.end<=time)jobs[i]=null;
      }
      dispatch();
    }
    time=end;
    for(const signal of signals)onImpact(signal);
  }
  function sample(){const w=weights();return wisps.map((item,i)=>sampleWisp(item,i,time,jobs[i],eyes,w));}
  return {activate,release,update,sample,get time(){return time;},get busy(){return jobs.some(Boolean)||queue.length>0;}};
}

export function bindWisps(skeleton,config){
  const bone=name=>{const b=skeleton.findBone(name);if(!b)throw Error('Os absent : '+name);return b;};
  const slot=name=>{const s=skeleton.findSlot(name);if(!s)throw Error('Slot absent : '+name);return s;};
  const groups=config.wisps.map(({id})=>{
    const prefix='follet_'+id;
    const part=suffix=>({bone:bone(prefix+'_'+suffix),slot:slot(prefix+'_'+suffix)});
    return {body:bone(prefix),flex:bone(prefix+'_flex'),middle:bone(prefix+'_milieu'),tip:bone(prefix+'_pointe'),skins:PALETTES.map(k=>slot(prefix+'_'+k)),
      glow:part('lueur'),crown:slot(prefix+'_halo_contour'),spare:bone(prefix+'_langue'),
      rails:Array.from({length:FLAME_STATIONS*2},(_,j)=>bone(prefix+'_feu_'+j)),
      mainFire:PALETTES.slice(1).map(k=>slot(prefix+'_jet_'+k)),
      secondFire:PALETTES.slice(1).map(k=>slot(prefix+'_langue_'+k)),
      flash:part('etoile'),ring:part('onde'),sparkA:part('eclat_a'),sparkB:part('eclat_b')};
  });
  function place(b,p){b.x=p.x;b.y=-p.y;b.rotation=-p.r;b.scaleX=p.sx;b.scaleY=p.sy;}
  function fx(part,p){place(part.bone,p);part.slot.color.set(p.rgb[0],p.rgb[1],p.rgb[2],p.alpha);}
  return function apply(frames){
    for(let i=0;i<groups.length;i++){
      const g=groups[i],v=frames[i],b=v.body;
      place(g.body,b);g.flex.rotation=-b.bend;g.middle.rotation=-b.middle;g.tip.rotation=-b.tip;
      // Back-to-front straight-alpha coverage for the four palette layers.
      let front=0;
      for(let k=3;k>=0;k--){
        const a=b.weights[k]*b.alpha;
        g.skins[k].color.a=front>=1-1e-8?0:clamp(a/(1-front));
        front+=a;
      }
      fx(g.glow,v.glow);fx(g.flash,v.flash);fx(g.ring,v.ring);fx(g.sparkA,v.sparkA);fx(g.sparkB,v.sparkB);
      const flame=v.flame,c=flame.crown;
      g.crown.color.set(c.rgb[0],c.rgb[1],c.rgb[2],c.alpha);
      for(let j=0;j<flame.rails.length;j++)place(g.rails[j],flame.rails[j]);
      place(g.spare,flame.spare);
      for(let k=0;k<3;k++){
        g.mainFire[k].color.a=flame.mode===k+1?flame.alpha:0;
        g.secondFire[k].color.a=flame.mode===k+1?flame.spare.alpha:0;
      }
    }
  };
}

// A separate overlay can share the backdrop's local transform while rendering above the reels.
export function createStareBackController(background,config,{overlay=null,onImpact=()=>{},spine}={}){
  const oracle=createOracleController(background,config,spine);
  const motion=createWispMotion(config,{onImpact});
  const apply=bindWisps(overlay??background,config);
  const hidden=overlay?background.slots.filter(s=>s.data.name.startsWith('follet_')):[];
  function sync(){for(const s of hidden)s.color.a=0;apply(motion.sample());}
  function activate(name,cells=[]){
    const {ticket,orders}=motion.activate(name,cells);
    const aim={};
    for(const o of orders)aim[o.eye]??=[o.x,o.y];
    oracle.setPower(name,aim);
    sync();return ticket;
  }
  function setPower(name,targets={}){
    const cells=[];
    for(const eye of ['gauche','droit']){
      const point=targets[eye];
      if(point)cells.push({x:point[0],y:point[1],eye});
    }
    if(targets.commun && (!targets.gauche || !targets.droit)){
      const [x,y]=targets.commun;
      const eye=targets.gauche?'droit':targets.droit?'gauche':undefined;
      cells.push({x,y,eye});
    }
    // Preserve the original aim behavior, including a common gaze target.
    oracle.setPower(name,targets);
    const {ticket}=motion.activate(name,cells);
    sync();return ticket;
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<0)throw new RangeError('Delta attendu en secondes positives ou nulles.');
    oracle.update(dt);motion.update(dt);sync();
  }
  function release(){oracle.release();motion.release();}
  sync();
  return {activate,setPower,release,update,get busy(){return motion.busy;}};
}
