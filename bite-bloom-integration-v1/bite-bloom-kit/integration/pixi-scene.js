import {Container, Sprite, Text, Graphics, Assets} from 'pixi.js';
import {Spine} from '@esotericsoftware/spine-pixi-v8';
import {cellPosition, chargeStates, amountText, validateOutcome, contain} from './geometry.js';

// Presentation container only. Use the existing Stake application's stage/ticker.
export async function loadVisualAssets(base,manifest,{includeOptional=false}={}) {
  const aliases=[];
  for(const [key,a] of Object.entries(manifest.assets)) {
    if(!includeOptional&&['interface-template','lobby'].includes(a.role))continue;
    if(a.atlas)continue;
    const alias='bb:'+key;
    Assets.add({alias,src:base+a.path});aliases.push(alias);
  }
  for(const key of ['symbols','controls']){
    Assets.add({alias:'bb:'+key+'-sheet',src:base+`runtime/atlases/${key}.json`});aliases.push('bb:'+key+'-sheet');
  }
  Assets.add({alias:'bb:symbol-rig',src:base+'runtime/spine/symbols/symbols.json'});
  Assets.add({alias:'bb:symbol-atlas',src:base+'runtime/spine/symbols/symbols.atlas'});
  Assets.add({alias:'bb:vorax-rig',src:base+'runtime/spine/vorax/vorax.json'});
  Assets.add({alias:'bb:vorax-atlas',src:base+'runtime/spine/vorax/vorax-attack.atlas'});
  await Assets.load([...aliases,'bb:symbol-rig','bb:symbol-atlas','bb:vorax-rig','bb:vorax-atlas']);
  return key=>manifest.assets[key]?.atlas?Assets.get(key):Assets.get('bb:'+key);
}

const ease=t=>1-(1-t)**3;
export class BiteBloomScene {
  constructor({app,texture,manifest,layouts,symbolIds}) {
    this.app=app;this.texture=texture;this.manifest=manifest;this.layouts=layouts;this.symbolIds=symbolIds;
    this.root=new Container();this.root.sortableChildren=true;app.stage.addChild(this.root);
    this.bg=this.sprite('world',0,0,1600);this.bg.anchor.set(0);this.bg.zIndex=-20;
    this.boardRoot=new Container();this.boardRoot.zIndex=0;this.root.addChild(this.boardRoot);
    this.fx=new Container();this.fx.zIndex=20;this.root.addChild(this.fx);
    this.symbols=[];this.tiles=[];this.tweens=[];this.particles=[];this.time=0;this.token=0;
    this.frame=this.sprite('frame',0,0,750);this.frame.zIndex=5;
    this.buds=Array.from({length:4},()=>this.sprite('bud-closed',0,0,100));
    this.buds.forEach(b=>b.anchor.set(.5,440/512));
    this.vorax=Spine.from({skeleton:'bb:vorax-rig',atlas:'bb:vorax-atlas',autoUpdate:false});
    this.vorax.zIndex=6;this.root.addChild(this.vorax);this.vorax.state.setAnimation(0,'vorax_idle',true);
    this.counter=this.makePanel('bonus-panel-blank',240);this.counter.zIndex=8;
    this.winPanel=this.makePanel('win-panel-blank',390);this.winPanel.zIndex=35;this.winPanel.visible=false;
    this.spin=this.sprite('spin-idle',0,0,130);this.spin.zIndex=10;
    this.hud=new Container();this.hud.zIndex=10;this.root.addChild(this.hud);
    const rail=new Graphics().roundRect(-330,-30,660,60,25).fill({color:0xf5eee7,alpha:.94}).stroke({color:0x7b2854,width:2});
    this.hud.addChild(rail);this.hudText=this.text('CRÉDIT 1 000     MISE 1     GAIN 0.00',19);this.hud.addChild(this.hudText);
    this.pending=null;
    this.tick=ticker=>this.update(ticker.deltaMS/1000);app.ticker.add(this.tick);
  }
  sprite(key,x,y,width,parent=this.root) {
    const s=new Sprite(this.texture(key));s.anchor.set(.5);s.position.set(x,y);s.width=width;
    s.height=width*this.texture(key).height/this.texture(key).width;parent.addChild(s);return s;
  }
  text(value,size=30) {
    const t=new Text({text:value,style:{fontFamily:'BiteBloomNumbers',fontSize:size,fill:'#531936',fontWeight:'bold',align:'center'}});
    t.anchor.set(.5);return t;
  }
  makePanel(key,width) {
    const p=new Container();p.addChild(this.sprite(key,0,0,width,p));
    const t=this.text('',29);t.y=key==='win-panel-blank'?width*.012:width*.004;p.addChild(t);
    p.label=t;p.panelKey=key;p.panelWidth=width;this.root.addChild(p);return p;
  }
  panelText(panel,label) {
    panel.label.text=label;panel.label.scale.set(1);
    const zone=this.manifest.textZones?.[panel.panelKey]?.contentRect;
    const maxWidth=panel.panelWidth*(zone?.[2]??.53);
    panel.label.scale.set(Math.min(1,maxWidth/Math.max(1,panel.label.width)));
  }
  setLayout(mode,width,height) {
    this.layout=this.layouts[mode];this.mode=mode;
    const l=this.layout, fit=contain(width,height,l);this.root.scale.set(fit.scale);this.root.position.set(fit.x,fit.y);
    const tex=this.bg.texture,bscale=Math.max(l.width/tex.width,l.height/tex.height);
    this.bg.scale.set(bscale);this.bg.position.set((l.width-this.bg.width)/2,(l.height-this.bg.height)/2);
    this.frame.position.set(l.board.x+l.board.size/2,l.board.y+l.board.size/2);this.frame.width=this.frame.height=l.board.size;
    this.buds.forEach((b,i)=>{b.position.set(l.charge.x+(i-1.5)*l.charge.spacing,l.charge.y+l.charge.budSize*.8);
      b.width=l.charge.budSize;b.height=l.charge.budSize;});
    this.vorax.position.set(l.vorax.x,l.vorax.y);this.vorax.scale.set(l.vorax.width/1024);
    this.counter.position.set(l.counter.x,l.counter.y);
    this.winPanel.position.set(mode==='portrait'?l.width/2:210,mode==='portrait'?l.height*.84:590);
    this.hud.position.set(l.hud.x,l.hud.y);if(mode==='portrait')this.hud.scale.set(.76);else this.hud.scale.set(1);
    this.spin.position.set(l.spin.x,l.spin.y);this.spin.width=this.spin.height=mode==='portrait'?125:140;
    if(this.outcome){this.cancel(false);this.setBoard(this.displayBoard??this.outcome.board);this.applyMultipliers(this.outcome.multipliers??[]);}
  }
  setBoard(board) {
    this.displayBoard=board.map(r=>[...r]);this.boardRoot.removeChildren().forEach(c=>c.destroy({children:true}));
    this.symbols=[];this.tiles=[];
    board.forEach((row,r)=>row.forEach((key,c)=>{
      const p=cellPosition(this.layout.board,r,c);
      this.tiles.push(this.sprite('cell',p.x,p.y,p.size*.97,this.boardRoot));
      const host=new Container();host.position.set(p.x,p.y);this.boardRoot.addChild(host);
      const spine=Spine.from({skeleton:'bb:symbol-rig',atlas:'bb:symbol-atlas',autoUpdate:false});
      spine.skeleton.setSkinByName(key);spine.skeleton.setSlotsToSetupPose();spine.state.setAnimation(0,'idle',true);
      spine.state.timeScale=1/(this.speed||1);
      spine.state.update((r*5+c)*.08);spine.scale.set(p.size/384);host.addChild(spine);
      this.symbols.push({row:r,col:c,host,spine,size:p.size,key});
    }));
  }
  setOutcome(outcome) {
    validateOutcome(outcome,this.symbolIds);this.cancel(false);this.outcome=structuredClone(outcome);
    this.bg.texture=this.texture(outcome.bonus?'bonus-world':'world');
    this.setBoard(outcome.board);this.setCharge(outcome.charge??0,false);
    this.panelText(this.counter,`${outcome.freeSpins??15}\nFREE SPINS`);this.counter.visible=!!outcome.bonus;
    this.hudText.text=`CRÉDIT 1 000     MISE 1     GAIN ${amountText(outcome.amount??'0.00')}`;
    this.setLayout(this.mode,this.app.screen.width,this.app.screen.height);
  }
  setCharge(count,animate=true) {
    chargeStates(count).forEach((key,i)=>{const b=this.buds[i],next=this.texture(key),previous=b.texture;
      b.texture=next;b.alpha=1;
      if(animate&&previous!==next){
        const ghost=new Sprite(previous);ghost.anchor.set(.5,440/512);ghost.position.copyFrom(b.position);
        ghost.width=b.width;ghost.height=b.height;this.fx.addChild(ghost);b.alpha=0;
        this.tween(.32,t=>{ghost.alpha=1-t;b.alpha=t;},()=>{b.alpha=1;ghost.destroy();});
      }
      if(animate){const b=this.buds[i],base=this.layout.charge.budSize;
        this.tween(.4,t=>{b.width=base*(1+.12*Math.sin(Math.PI*t));b.height=b.width;});}});
  }
  applyMultipliers(items) {
    for(const m of items) {
      const p=cellPosition(this.layout.board,m.row,m.col);const host=new Container();host.position.set(p.x+p.size*.29,p.y+p.size*.29);
      const ring=this.sprite('multiplier-ring-blank',0,0,p.size*.6,host);
      const label=this.text('×'+amountText(m.value),p.size*.18);label.scale.set(Math.min(1,p.size*.27/label.width));host.addChild(label);
      this.fx.addChild(host);
    }
  }
  frameCells(cells) {
    for(const c of cells) {
      const p=cellPosition(this.layout.board,c.row,c.col),s=this.sprite('cell-win-frame',p.x,p.y,p.size*1.02,this.fx);
      this.tween(.65,t=>{s.alpha=.62+.38*Math.sin(Math.PI*t);s.rotation=Math.sin(t*Math.PI*2)*.014;});
      const symbol=this.symbols.find(s=>s.row===c.row&&s.col===c.col);symbol?.spine.state.setAnimation(0,'win',false);
      if(symbol)symbol.spine.state.addAnimation(0,'idle',true,0);
    }
  }
  pollen(cells) {
    for(const c of cells) {
      const p=cellPosition(this.layout.board,c.row,c.col);
      for(let i=0;i<12;i++){
        const dot=new Graphics().ellipse(0,0,2.5+(i%3),1.8+(i%2)).fill(i%2?0xef7a96:0xb6dfc3);
        dot.position.set(p.x,p.y);this.fx.addChild(dot);
        const angle=(i/12)*Math.PI*2,dist=p.size*(.25+(i%4)*.1);
        this.tween(.55,t=>{dot.x=p.x+Math.cos(angle)*dist*t;dot.y=p.y+Math.sin(angle)*dist*t+20*t*t;dot.alpha=1-t;},()=>dot.destroy());
      }
    }
  }
  tween(seconds,draw,done) {
    this.tweens.push({seconds:Math.max(seconds*this.speed,.0001),elapsed:0,draw,done,token:this.token});
  }
  delay(seconds) {
    const token=this.token;
    return new Promise(resolve=>this.tween(seconds,()=>{},()=>resolve(token===this.token)));
  }
  async play(kind, speed='normal') {
    this.cancel(false);this.speed=speed==='turbo'?.45:speed==='instant'?0:1;this.pending=kind;
    for(const s of this.symbols)s.spine.state.timeScale=1/(this.speed||1);
    const o=this.outcome,token=this.token,cells=o.targets??[];
    if(speed==='instant'){this.finish();return;}
    this.spin.texture=this.texture('spin-disabled');
    if(kind==='cluster'){
      this.frameCells(cells);this.winPanel.visible=true;this.panelText(this.winPanel,`WIN ${amountText(o.amount)}`);
      await this.delay(.85);
    } else if(kind==='cascade') {
      cells.forEach(c=>this.symbols.find(s=>s.row===c.row&&s.col===c.col)?.spine.state.setAnimation(0,'clear',false));
      this.pollen(cells);await this.delay(.32);if(token!==this.token)return;
      this.setBoard(o.finalBoard??o.board);
      for(const m of o.moves??[]){const s=this.symbols.find(s=>s.row===m.to.row&&s.col===m.to.col),end=cellPosition(this.layout.board,m.to.row,m.to.col);
        const start=m.from.row<0?{x:end.x,y:end.y+(m.from.row-m.to.row)*end.size}:cellPosition(this.layout.board,m.from.row,m.from.col);
        this.tween(.55,t=>{s.host.x=start.x+(end.x-start.x)*ease(t);s.host.y=start.y+(end.y-start.y)*ease(t);},()=>s.spine.state.setAnimation(0,'land',false));}
      await this.delay(.95);
    } else if(kind==='charge') {this.setCharge(o.charge,true);this.pollen(cells);await this.delay(.55);
    } else if(kind==='split') {
      const source=o.source??{row:2,col:2},p=cellPosition(this.layout.board,source.row,source.col);
      const cap=this.sprite('split-start',p.x,p.y,p.size*1.15,this.fx);
      this.tween(.3,t=>{cap.rotation=Math.sin(t*Math.PI*4)*.1;});await this.delay(.3);if(token!==this.token)return;
      for(const c of cells){const dest=cellPosition(this.layout.board,c.row,c.col),wild=this.sprite('wild',p.x,p.y,p.size*.7,this.fx);
        this.tween(.45,t=>{wild.x=p.x+(dest.x-p.x)*ease(t);wild.y=p.y+(dest.y-p.y)*ease(t)-Math.sin(t*Math.PI)*p.size*.8;wild.alpha=.3+.7*t;});}
      await this.delay(.5);
    } else if(kind==='root') {
      const trail=new Graphics();this.fx.addChild(trail);
      this.tween(.9,t=>{trail.clear();const active=cells.slice(0,Math.max(1,Math.ceil(t*cells.length)));
        if(!active.length)return;active.forEach((c,i)=>{const p=cellPosition(this.layout.board,c.row,c.col);if(!i)trail.moveTo(p.x,p.y);else trail.lineTo(p.x,p.y);});
        trail.stroke({width:9,color:0xd95188,cap:'round',join:'round'});});
      await this.delay(.9);if(token!==this.token)return;this.frameCells(cells);this.pollen(cells);await this.delay(.25);
    } else if(kind==='rage') {
      const p=cellPosition(this.layout.board,2,2),s=this.sprite('rage-start',p.x,p.y,p.size*1.8,this.fx);
      this.tween(.65,t=>{this.boardRoot.x=Math.sin(t*70)*8*(1-t);s.rotation=Math.sin(t*35)*.035;},()=>this.boardRoot.x=0);
      this.frameCells(cells);this.pollen(cells);await this.delay(.85);
    } else if(kind==='bite') {
      this.vorax.state.setAnimation(0,'vorax_attack',false);this.vorax.state.addAnimation(0,'vorax_idle',true,0);
      this.vorax.state.timeScale=1/this.speed;
      await this.delay(.72);if(token!==this.token)return;this.frameCells(cells);this.pollen(cells);await this.delay(1.1);
    } else if(['bonus-entry','retrigger','bonus-total','big-win','max-win','confirm'].includes(kind)) {
      this.winPanel.visible=true;
      const titles={'bonus-entry':`${o.freeSpins??15} FREE SPINS`,retrigger:`+${o.retrigger??5} FREE SPINS`,
        'bonus-total':`TOTAL ${amountText(o.amount)}`,'big-win':`BIG WIN ${amountText(o.amount)}`,
        'max-win':`MAX WIN ${amountText(o.amount)}`,confirm:`BUY BONUS?  ${amountText(o.cost??'39.18')}`};
      this.panelText(this.winPanel,titles[kind]);this.pollen(cells);
      this.tween(.55,t=>this.winPanel.scale.set(1+.06*Math.sin(t*Math.PI)));await this.delay(1);
    } else throw new Error('Unknown presentation '+kind);
    if(token===this.token)this.finish();
  }
  finish() {
    const o=this.outcome;this.cancel(false);
    if(o?.finalBoard)this.setBoard(o.finalBoard);else if(o)this.setBoard(o.board);
    if(o)this.applyMultipliers(o.multipliers??[]);
  }
  cancel(reset=true) {
    this.token++;for(const t of this.tweens)t.done?.();this.tweens=[];
    this.fx.removeChildren().forEach(c=>c.destroy({children:true}));this.boardRoot.x=0;this.winPanel.visible=false;this.winPanel.scale.set(1);
    this.spin.texture=this.texture('spin-idle');this.vorax.state.timeScale=1;this.vorax.skeleton.setToSetupPose();
    for(const b of this.buds??[])b.alpha=1;
    this.vorax.state.setAnimation(0,'vorax_idle',true);this.pending=null;this.speed=1;
    if(reset&&this.outcome)this.setBoard(this.outcome.board);
  }
  update(dt) {
    this.time+=dt;this.vorax.update(dt);
    for(const s of this.symbols)s.spine.update(dt);
    for(const t of [...this.tweens]){
      if(t.token!==this.token)continue;t.elapsed+=dt;const p=Math.min(1,t.elapsed/t.seconds);t.draw(p);
      if(p===1){this.tweens=this.tweens.filter(x=>x!==t);t.done?.();}
    }
  }
  destroy() {this.cancel(false);this.app.ticker.remove(this.tick);this.root.destroy({children:true});}
}
