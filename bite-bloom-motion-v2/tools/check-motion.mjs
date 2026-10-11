import fs from 'node:fs';import assert from 'node:assert/strict';
import {Skeleton,AnimationState,AnimationStateData,Physics,MeshAttachment,ClippingAttachment,RegionAttachment,MixBlend,MixDirection} from '@esotericsoftware/spine-core';
import {loadRig} from './poses.mjs';
import {createSymbolAnimator,createPlantAnimator} from '../pack/integration/spine-motion.js';
import {createVictoryCounter,formatMinor,measureBitmap} from '../pack/integration/victory-counter.js';
import {uiMotion} from '../pack/integration/ui-motion.js';
const read=p=>JSON.parse(fs.readFileSync('pack/'+p));const vmeta=read('metadata/vorax-rig.json'),smeta=read('metadata/symbol-motion.json');
const rigs={symbols:loadRig('symbols'),vorax:loadRig('vorax')};const results=[];let minArea=Infinity;
function vertices(sk){const flat=[];for(const slot of sk.drawOrder){const a=slot.getAttachment();if(!a)continue;const xy=[];
 if(a instanceof MeshAttachment||a instanceof ClippingAttachment)a.computeWorldVertices(slot,0,a.worldVerticesLength,xy,0,2);else if(a instanceof RegionAttachment)a.computeWorldVertices(slot,xy,0,2);else continue;
 assert.ok(xy.every(Number.isFinite),'Nonfinite '+slot.data.name);flat.push(...xy);
 if(a instanceof MeshAttachment){for(let i=0;i<a.triangles.length;i+=3){const [a0,b,c]=a.triangles.slice(i,i+3).map(n=>n*2);const area=(xy[b]-xy[a0])*(xy[c+1]-xy[a0+1])-(xy[b+1]-xy[a0+1])*(xy[c]-xy[a0]);minArea=Math.min(minArea,area);assert.ok(area>1e-5,'Folded mesh '+slot.data.name);}}
 }
 assert.ok(sk.ikConstraints.every(c=>[c.mix,c.softness].every(Number.isFinite)),'Nonfinite IK settings');return flat;}
function evalPose(rig,anim,t,skin='default'){
 const sk=new Skeleton(rig.data);sk.setSkinByName(skin);sk.setToSetupPose();anim.apply(sk,-1,t,false,[],1,MixBlend.setup,MixDirection.mixIn);sk.updateWorldTransform(Physics.none);return vertices(sk);}
for(const [name,rig]of Object.entries(rigs)){
 const loops=name==='vorax'?Object.keys(vmeta.loops):[...Object.keys(smeta.skins).map(id=>smeta.skins[id].idle),'idle','win_loop','hover','anticipation'];
 for(const anim of rig.data.animations){
  const skins=name==='symbols'?(anim.name.startsWith('idle_')?[anim.name.slice(5)]:Object.keys(smeta.skins)):['default'];
  for(const skin of skins){let p0,p1;for(let i=0;i<=Math.ceil(anim.duration*120);i++){const t=Math.min(anim.duration,i/120);const p=evalPose(rig,anim,t,skin);if(!i)p0=p;if(t===anim.duration)p1=p;}
   if(!p1)p1=evalPose(rig,anim,anim.duration,skin);
   const delta=Math.max(...p0.map((v,i)=>Math.abs(v-p1[i])));const loop=loops.includes(anim.name);
   if(loop)assert.ok(delta<.001,`${name} ${anim.name} ${skin} loop seam ${delta}`);
   if(name==='vorax'&&['attack','vorax_attack','wake','gulp','settle'].includes(anim.name))assert.ok(delta<.001,`${anim.name} does not return to setup`);
   results.push({rig:name,animation:anim.name,skin,duration:anim.duration,loop,maxFirstLastVertexDelta:delta});
  }
 }
}
const plantRig=rigs.vorax;const sk=new Skeleton(plantRig.data),state=new AnimationState(new AnimationStateData(plantRig.data));state.data.defaultMix=.14;
const events=[];const plant=createPlantAnimator({skeleton:sk,state},vmeta,{onEvent:e=>events.push(e)});
plant.play('attack',{contact:{x:-285,y:600}});
for(let i=0;i<216;i++){state.update(1/120);state.apply(sk);sk.updateWorldTransform(Physics.none);vertices(sk);}
assert.ok(events.includes('attack_peak')&&events.includes('return_to_idle'));
let targetErrors=[];
for(const point of [{x:-285,y:600},{x:-460,y:450},{x:-120,y:450},{x:-1000,y:600}]){
 plant.finish();const target=plant.play('attack',{contact:point});state.update(.72);state.apply(sk);sk.updateWorldTransform(Physics.none);vertices(sk);
 const contact=sk.findBone(vmeta.contactBone);const err=Math.hypot(contact.worldX-target.actualContact.x,contact.worldY-target.actualContact.y);assert.ok(err<.05,'Target socket drift '+err);targetErrors.push({point,reachable:target.reachable,error:err});
}
plant.finish();assert.equal(state.getCurrent(0).animation.name,'idle');plant.destroy();assert.equal(state.getCurrent(0),null);
const symSk=new Skeleton(rigs.symbols.data),symState=new AnimationState(new AnimationStateData(rigs.symbols.data));const symbol=createSymbolAnimator({skeleton:symSk,state:symState},'moth',smeta);
assert.equal(symState.getCurrent(0).animation.name,'idle_moth');symbol.play('win');symbol.finish();assert.equal(symState.getCurrent(0).animation.name,'idle_moth');symbol.setSymbol('wild');assert.equal(symState.getCurrent(0).animation.name,'idle_wild');symbol.destroy();
const metrics=read('runtime/fonts/BiteBloomVictory.metrics.json');assert.equal(new Set('0123456789'.split('').map(c=>metrics.glyphs[c.codePointAt(0)].xadvance)).size,1);
for(const text of ['BIG WIN','MAX WIN','BONUS','1\u202f234\u202f567,89 €','99999999999999999999999.99','×10 000','$ 42.50','£ 0,00'])assert.ok(measureBitmap(text,metrics).width>0);
assert.throws(()=>measureBitmap('₹',metrics));assert.equal(formatMinor('123456789012345678901',{decimals:2,groupSeparator:''}),'1234567890123456789,01');
let now=0,shown='',complete=0;const counter=createVictoryCounter(s=>shown=s,{now:()=>now});counter.start({minorUnits:'999999999999999999999',decimals:2,groupSeparator:'',durationMs:1000,onComplete:()=>complete++});now=333;counter.tick();counter.finish();assert.equal(shown,'9999999999999999999,99');assert.equal(complete,1);
counter.start({minorUnits:'100',durationMs:1000});counter.cancel();now=2000;counter.tick();assert.equal(complete,1);counter.setFormatted('123,45 €');assert.equal(shown,'123,45 €');
const hold0=uiMotion(460),hold1=uiMotion(4460);for(const key of ['alpha','scale','y','rotation','pulse'])assert.ok(Math.abs(hold0[key]-hold1[key])<1e-9);
const result={passed:true,samplingHz:120,rigVersion:'4.2.120',testedAnimationSkinPairs:results.length,loopPairs:results.filter(r=>r.loop).length,minSignedTriangleDoubleArea:minArea,
 checks:['Official runtime parses weighted meshes and clipping','All sampled geometry and IK values finite','No flipped mesh triangles in tested poses','Loop endpoints coincide','Plant attack returns to setup','Native attack events fire','Targeting socket matches reachable/clamped contact','Skip returns to idle and cleanup clears tracks','Tabular digits and needed glyphs','Exact BigInt counter and finish/cancel','UI hold loop endpoint continuity'],
 scope:'CPU runtime geometry and exported files. Real target-game GPU rendering and Svelte typechecking are not exercised.',targetErrors,animations:results};
fs.writeFileSync('pack/validation/motion-validation.json',JSON.stringify(result,null,2));console.log(JSON.stringify({...result,animations:undefined},null,2));
