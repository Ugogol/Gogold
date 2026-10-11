import {Container,Sprite,Graphics,BitmapText} from 'pixi.js';
import {createVictoryCounter} from './victory-counter.js';
export function uiMotion(timeMs,{enterMs=460,loopMs=4000,reducedMotion=false}={}){
  if(reducedMotion)return {alpha:1,scale:1,y:0,rotation:0,pulse:1};
  const u=Math.max(0,Math.min(1,timeMs/enterMs));const ease=1-Math.pow(1-u,3),t=Math.max(0,timeMs-enterMs)/loopMs*2*Math.PI;
  return {alpha:Math.min(1,u*2),scale:.88+.12*ease+.02*Math.sin(Math.PI*u)**2,
    y:18*(1-ease)+2*(1-Math.cos(t)),rotation:.003*Math.sin(t),pulse:1+.004*(1-Math.cos(t))};
}
export function victoryLayout(width,height,panelAspect=0.5){
  const panelWidth=Math.min(width*.91,1030),panelHeight=panelWidth*panelAspect;
  return {panelWidth,panelHeight,maxTextWidth:panelWidth*.54,titleSize:Math.min(72,panelHeight*.105),amountSize:Math.min(96,panelHeight*.14),titleY:height/2-panelHeight*.045,amountY:height/2+panelHeight*.055};
}
// A reusable overlay attached to the existing app. It has no result or payout logic.
export function createWinPresenter({parent,ticker,textures,fontFamily='BiteBloomVictory',onEvent=()=>{}}){
  const root=new Container();parent.addChild(root);const dim=new Graphics();root.addChild(dim);
  const panel=new Sprite(textures['win-panel-blank']);panel.anchor.set(.5);root.addChild(panel);
  const title=new BitmapText({text:'BIG WIN',style:{fontFamily,fontSize:72,fill:0xffffff}});root.addChild(title);
  const amount=new BitmapText({text:'0,00',style:{fontFamily,fontSize:96,fill:0xffffff}});root.addChild(amount);
  const particles=[];let clock=0,elapsed=0,width=1000,height=700,visible=false,reduced=false,tier='big',exitAt=null,destroyed=false;
  const geometry=()=>victoryLayout(width,height,panel.texture.height/panel.texture.width);
  const counter=createVictoryCounter(text=>{amount.text=text;const g=geometry();fitText(amount,g.amountSize,g.maxTextWidth);},{now:()=>clock});
  function fitText(text,size,maxWidth){text.style.fontSize=size;const factor=Math.min(1,maxWidth/Math.max(1,text.width));text.style.fontSize=size*factor;text.pivot.set(text.width/2,text.height/2);}
  function layout(w,h){width=w;height=h;dim.clear().rect(0,0,w,h).fill({color:0x321e32,alpha:.50});panel.position.set(w/2,h/2);
    const g=geometry();panel.width=g.panelWidth;panel.height=g.panelHeight;
    title.position.set(w/2,g.titleY);amount.position.set(w/2,g.amountY);fitText(title,g.titleSize,g.maxTextWidth);fitText(amount,g.amountSize,g.maxTextWidth);}
  function prepareParticles(){for(const p of particles){p.removeFromParent();p.destroy();}particles.length=0;
    if(reduced)return;const n=['epic','max'].includes(tier)?22:14;
    for(let i=0;i<n;i++){const p=new Graphics().ellipse(0,0,3+(i%3),7+(i%4)).fill([0xf9bb91,0xa8d5c7,0xdca2c2][i%3]);p.seed=i/n;p.radius=.2+(i%5)*.065;root.addChild(p);particles.push(p);}}
  function show({kind='victory',tier:nextTier='big',label,amount:spec,formattedAmount,reducedMotion=false}={}){
    if(destroyed)return;counter.cancel();tier=nextTier;reduced=reducedMotion;elapsed=0;exitAt=null;visible=true;root.visible=true;
    panel.texture=textures[kind==='bonus'?'bonus-panel-blank':'win-panel-blank'];
    title.text=label||({small:'WIN',medium:'NICE WIN',big:'BIG WIN',epic:'EPIC WIN',max:'MAX WIN'}[tier]||'WIN');
    layout(width,height);prepareParticles();
    onEvent('win_count_stop');onEvent(kind==='bonus'?'bonus_entry':'win_'+tier);
    if(spec){const durationMs=reduced?0:spec.durationMs??1800;
      if(durationMs>0)onEvent('win_count_loop');
      counter.start({...spec,durationMs,onComplete:()=>onEvent('win_count_finish')});}
    else counter.setFormatted(formattedAmount??'');
  }
  function hide(){if(!visible)return;counter.finish();exitAt=elapsed;}
  function finish(){counter.finish();}
  function cancel(){counter.cancel();visible=false;root.visible=false;exitAt=null;onEvent('stop_presentation');}
  function update(tick){if(!visible||destroyed)return;const dt=typeof tick==='number'?tick:tick.deltaMS;clock+=Math.max(0,dt);elapsed+=Math.max(0,dt);counter.tick();
    const pose=uiMotion(elapsed,{reducedMotion:reduced});const fade=exitAt===null?1:Math.max(0,1-(elapsed-exitAt)/260);
    dim.alpha=pose.alpha*fade;panel.alpha=title.alpha=amount.alpha=pose.alpha*fade;
    const pw=Math.min(width*.91,1030);panel.scale.set(pw/panel.texture.width*pose.scale*pose.pulse);
    panel.position.set(width/2,height/2+pose.y);panel.rotation=pose.rotation;
    const g=geometry();title.y=g.titleY+pose.y;amount.y=g.amountY+pose.y;
    for(const p of particles){const phase=(elapsed/5500+p.seed)%1,angle=p.seed*Math.PI*2+phase*.65;
      p.position.set(width/2+Math.cos(angle)*width*p.radius,height/2+Math.sin(angle)*Math.min(height,width)*p.radius-40*phase);
      p.rotation=angle+.4*Math.sin(phase*Math.PI*2);p.alpha=.5*Math.sin(Math.PI*phase)**2*fade;}
    if(!fade){visible=false;root.visible=false;onEvent('stop_presentation');}}
  ticker.add(update);root.visible=false;
  function destroy(){if(destroyed)return;destroyed=true;counter.cancel();onEvent('win_count_stop');ticker.remove(update);root.removeFromParent();root.destroy({children:true});}
  return {root,layout,show,hide,finish,cancel,destroy};
}
