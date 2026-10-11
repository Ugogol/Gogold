import {TextureAtlas,AtlasAttachmentLoader,SkeletonJson,Skeleton,AnimationState,AnimationStateData,Physics,MeshAttachment,RegionAttachment,ClippingAttachment} from '@esotericsoftware/spine-core';
import {createPlantAnimator,createSymbolAnimator} from '../pack/integration/spine-motion.js';
import {createVictoryCounter,measureBitmap} from '../pack/integration/victory-counter.js';
import {uiMotion,victoryLayout} from '../pack/integration/ui-motion.js';
const data=window.BB_DATA,$=id=>document.getElementById(id),canvas=$('stage'),ctx=canvas.getContext('2d'),status=$('status');
const images={},rigs={};let tab='plant',time=0,playing=true,last=0,cycle=0,target=null,amount='',plantMode='idle';
function load(name){const r=data.rigs[name],atlas=new TextureAtlas(r.atlas),source=new SkeletonJson(new AtlasAttachmentLoader(atlas)).readSkeletonData(r.json);
 const skeleton=new Skeleton(source),state=new AnimationState(new AnimationStateData(source));state.data.defaultMix=.14;return {name,atlas,skeleton,state};}
function triangle(texture,uv,xy,k,x,y,scale){
 const s=k.map(j=>({x:uv[j*2]*texture.width,y:uv[j*2+1]*texture.height})),d=k.map(j=>({x:x+xy[j*2]*scale,y:y-xy[j*2+1]*scale}));
 const den=s[0].x*(s[1].y-s[2].y)+s[1].x*(s[2].y-s[0].y)+s[2].x*(s[0].y-s[1].y);if(Math.abs(den)<1e-6)return;
 const coef=v=>[(v[0]*(s[1].y-s[2].y)+v[1]*(s[2].y-s[0].y)+v[2]*(s[0].y-s[1].y))/den,
   (v[0]*(s[2].x-s[1].x)+v[1]*(s[0].x-s[2].x)+v[2]*(s[1].x-s[0].x))/den,
   (v[0]*(s[1].x*s[2].y-s[2].x*s[1].y)+v[1]*(s[2].x*s[0].y-s[0].x*s[2].y)+v[2]*(s[0].x*s[1].y-s[1].x*s[0].y))/den];
 const X=coef(d.map(p=>p.x)),Y=coef(d.map(p=>p.y)),cx=d.reduce((n,p)=>n+p.x,0)/3,cy=d.reduce((n,p)=>n+p.y,0)/3;
 ctx.save();ctx.beginPath();d.forEach((p,j)=>{const dx=p.x-cx,dy=p.y-cy,len=Math.hypot(dx,dy)||1,px=p.x+dx/len*.25,py=p.y+dy/len*.25;j?ctx.lineTo(px,py):ctx.moveTo(px,py)});
 ctx.closePath();ctx.clip();ctx.transform(X[0],Y[0],X[1],Y[1],X[2],Y[2]);ctx.drawImage(texture,0,0);ctx.restore();
}
function polygon(xy,x,y,scale){ctx.beginPath();for(let i=0;i<xy.length;i+=2){const px=x+xy[i]*scale,py=y-xy[i+1]*scale;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();}
function drawRig(r,x,y,scale){
 const sk=r.skeleton;sk.updateWorldTransform(Physics.none);let clip=null;
 for(const slot of sk.drawOrder){const a=slot.getAttachment();if(!a)continue;const xy=[];
  if(a instanceof ClippingAttachment){a.computeWorldVertices(slot,0,a.worldVerticesLength,xy,0,2);clip={xy,end:a.endSlot.name};continue;}
  const ending=clip?.end===slot.data.name;
  if(slot.color.a<.001){if(ending)clip=null;continue;}
  if(a instanceof MeshAttachment)a.computeWorldVertices(slot,0,a.worldVerticesLength,xy,0,2);else if(a instanceof RegionAttachment)a.computeWorldVertices(slot,xy,0,2);else continue;
  const texture=images[r.name+'/'+a.region.page.name],tri=a instanceof MeshAttachment?a.triangles:[0,1,2,2,3,0];
  ctx.save();ctx.globalAlpha=slot.color.a*a.color.a;if(clip){polygon(clip.xy,x,y,scale);ctx.clip();}
  for(let i=0;i<tri.length;i+=3)triangle(texture,a.uvs,xy,[tri[i],tri[i+1],tri[i+2]],x,y,scale);
  ctx.restore();if(ending)clip=null;
 }
 if($('bones').checked){ctx.save();ctx.strokeStyle='#496c6688';ctx.fillStyle='#567d6b';ctx.lineWidth=1;
  for(const b of sk.bones){const bx=x+b.worldX*scale,by=y-b.worldY*scale;ctx.beginPath();ctx.arc(bx,by,2.3,0,7);ctx.fill();if(b.parent){ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(x+b.parent.worldX*scale,y-b.parent.worldY*scale);ctx.stroke();}}
  const b=sk.findBone('mouth_contact');if(b){ctx.strokeStyle='#f16b86';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+b.worldX*scale,y-b.worldY*scale,7,0,7);ctx.stroke();}ctx.restore();}
}
const counter=createVictoryCounter(text=>amount=text,{now:()=>time});
function text(value,x,y,size,maxWidth){const m=data.font,measurement=measureBitmap(value,m),s=Math.min(size/m.size,maxWidth/Math.max(1,measurement.width));let pen=x-measurement.width*s/2;const top=y-m.lineHeight*s/2;
 for(const char of value){const g=m.glyphs[char.codePointAt(0)];if(g.width>1)ctx.drawImage(images.font,g.x,g.y,g.width,g.height,pen+g.xoffset*s,top+g.yoffset*s,g.width*s,g.height*s);pen+=g.xadvance*s;}}
function drawVictory(){const pose=uiMotion(time),w=canvas.width,h=canvas.height,panel=images[$('kind').value==='bonus'?'bonus-panel-blank':'win-panel-blank'],g=victoryLayout(w,h,panel.height/panel.width),pw=g.panelWidth,ph=g.panelHeight;
 ctx.fillStyle='#e9ddd2';ctx.fillRect(0,0,w,h);ctx.save();ctx.globalAlpha=pose.alpha;ctx.translate(w/2,h/2+pose.y);ctx.rotate(pose.rotation);ctx.scale(pose.scale*pose.pulse,pose.scale*pose.pulse);ctx.drawImage(panel,-pw/2,-ph/2,pw,ph);ctx.restore();
 ctx.save();ctx.globalAlpha=pose.alpha;text($('title').value,w/2,g.titleY+pose.y,g.titleSize,g.maxTextWidth);text(amount,w/2,g.amountY+pose.y,g.amountSize,g.maxTextWidth);ctx.restore();
 for(let i=0;i<18;i++){const p=(time/5500+i/18)%1,a=i/18*Math.PI*2+p*.65;ctx.save();ctx.translate(w/2+Math.cos(a)*w*(.25+i%4*.035),h/2+Math.sin(a)*h*.35-40*p);ctx.rotate(a+p);ctx.globalAlpha=.4*Math.sin(Math.PI*p)**2;ctx.fillStyle=['#efad90','#a8cfbe','#d7a0bc'][i%3];ctx.beginPath();ctx.ellipse(0,0,3,8,0,0,7);ctx.fill();ctx.restore();}
}
function playPlant(){plantMode=$('plant-animation').value;time=cycle=0;plantMode in data.plant.loops?rigs.plant.animator.idle(plantMode):rigs.plant.animator.play(plantMode,{contact:target||undefined});}
function playSymbol(){rigs.symbol.animator.setSymbol($('symbol').value);const action=$('symbol-action').value;if(action!=='idle')rigs.symbol.animator.play(action);time=cycle=0;}
function playCounter(){time=0;counter.start({minorUnits:$('minor').value,decimals:Number($('decimals').value),suffix:$('currency').value,durationMs:2200});}
function selectTab(next){tab=next;time=cycle=0;for(const n of ['plant','symbols','victory']){$('controls-'+n).hidden=n!==next;$('tab-'+n).classList.toggle('active',n===next);}canvas.style.cursor=next==='plant'?'crosshair':'default';next==='plant'?playPlant():next==='symbols'?playSymbol():playCounter();}
function render(dt){ctx.fillStyle='#faf3e9';ctx.fillRect(0,0,canvas.width,canvas.height);
 if(tab==='plant'){const r=rigs.plant;r.state.update(dt/1000);r.state.apply(r.skeleton);
  if(!(plantMode in data.plant.loops)&&plantMode!=='blink'&&$('repeat').checked&&Math.floor(time/3400)>cycle){cycle=Math.floor(time/3400);r.animator.play(plantMode,{contact:target||undefined});}
  const s=Math.min(canvas.height*.87/990,canvas.width*.84/750),x=canvas.width*.49,y=canvas.height*.94;drawRig(r,x,y,s);
  if(target){ctx.strokeStyle='#9c4566';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+target.x*s,y-target.y*s,10,0,7);ctx.stroke();}
 }else if(tab==='symbols'){const r=rigs.symbol;r.state.update(dt/1000);r.state.apply(r.skeleton);const action=$('symbol-action').value;
  if(['land','win','appear','clear'].includes(action)&&$('repeat').checked&&Math.floor(time/2400)>cycle){cycle=Math.floor(time/2400);r.animator.finish();r.animator.play(action);}
  drawRig(r,canvas.width/2,canvas.height/2,Math.min(canvas.width*.66,canvas.height*.66)/384);
 }else{counter.tick();drawVictory();}}
function frame(stamp){const dt=Math.min(50,stamp-last||0);last=stamp;if(playing){const speed=Number($('speed').value);time+=dt*speed;try{render(dt*speed)}catch(e){status.textContent=e.message}}requestAnimationFrame(frame);}
async function init(){await Promise.all(Object.entries(data.images).map(([k,url])=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{images[k]=image;resolve()};image.onerror=reject;image.src=url;})));
 rigs.plant=load('vorax');rigs.symbol=load('symbols');rigs.plant.animator=createPlantAnimator(rigs.plant,data.plant,{onEvent:e=>status.textContent='Événement : '+e});rigs.symbol.animator=createSymbolAnimator(rigs.symbol,'diamond',data.symbols);
 for(const id of Object.keys(data.symbols.skins)){const o=document.createElement('option');o.value=id;o.textContent=id;$('symbol').append(o);const b=document.createElement('button');b.className='thumb';b.title=id;const image=new Image();image.src=data.images['symbol/'+id];image.alt=id;b.append(image);b.onclick=()=>{$('symbol').value=id;playSymbol()};$('gallery').append(b);}
 for(const n of [...Object.keys(data.plant.loops),...Object.keys(data.plant.oneShots)]){const o=document.createElement('option');o.value=n;o.textContent=n;$('plant-animation').append(o);}
 $('plant-animation').onchange=playPlant;$('symbol').onchange=playSymbol;$('symbol-action').onchange=playSymbol;
 $('restart').onclick=()=>{try{tab==='plant'?playPlant():tab==='symbols'?playSymbol():playCounter();status.textContent='Lecture relancée';}catch(e){status.textContent=e.message}};
 $('pause').onclick=()=>{playing=!playing;$('pause').textContent=playing?'Pause':'Reprendre'};
 $('skip').onclick=()=>{tab==='victory'?counter.finish():tab==='plant'?rigs.plant.animator.finish():rigs.symbol.animator.finish();status.textContent='État final appliqué';render(0)};
 for(const n of ['plant','symbols','victory'])$('tab-'+n).onclick=()=>selectTab(n);
 $('title').oninput=()=>{if(!playing)render(0)};for(const id of ['minor','currency','decimals','kind'])$(id).onchange=()=>{try{playCounter()}catch(e){status.textContent=e.message}};
 canvas.onclick=e=>{if(tab!=='plant')return;const b=canvas.getBoundingClientRect(),px=(e.clientX-b.left)*canvas.width/b.width,py=(e.clientY-b.top)*canvas.height/b.height,s=Math.min(canvas.height*.87/990,canvas.width*.84/750);
  target={x:(px-canvas.width*.49)/s,y:(canvas.height*.94-py)/s};const a=rigs.plant.animator.play('attack',{contact:target});status.textContent=a.reachable?'Cible atteignable':'Cible hors de portée : déplacement limité';plantMode='attack';$('plant-animation').value='attack';time=cycle=0;};
 $('clear-target').onclick=()=>{target=null;playPlant()};$('bones').onchange=()=>render(0);document.addEventListener('visibilitychange',()=>{last=performance.now()});
 window.BB_PREVIEW={ready:true,rigVersion:'4.2.120',selectTab,render,plant:rigs.plant,symbol:rigs.symbol,counter};selectTab('plant');render(0);status.textContent='Prêt · ressources locales · aucune installation';requestAnimationFrame(frame);
}
init().catch(e=>{console.error(e);status.textContent='Erreur : '+e.message});
