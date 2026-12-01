import {Graphics} from 'pixi.js';
// Small additive animations driven by the existing game's ticker.
export function createFxMotion(ticker){
  const active=new Set();let destroyed=false;
  function add(duration,apply,finish,{loop=false,cancel=finish}={}){
    if(destroyed)throw new Error('FX motion destroyed');
    if(!Number.isFinite(duration)||duration<0)throw new Error('Invalid FX duration');
    if(!duration){apply(1);finish();return {finish(){},cancel(){}};}
    const entry={elapsed:0,duration,apply,finish,cancel,loop};active.add(entry);apply(0);
    return {finish(){if(active.delete(entry))finish();},cancel(){if(active.delete(entry))cancel();}};
  }
  function update(tick){const dt=typeof tick==='number'?tick:tick.deltaMS;
    for(const a of [...active]){a.elapsed+=Math.max(0,dt);const p=a.loop?(a.elapsed%a.duration)/a.duration:Math.min(1,a.elapsed/a.duration);a.apply(p);if(!a.loop&&p===1){active.delete(a);a.finish();}}}
  function pulse(node,{durationMs=2400,loop=true,amplitude=.018}={}){
    const sx=node.scale.x,sy=node.scale.y;const reset=()=>node.scale.set(sx,sy);
    return add(durationMs,p=>{const s=1+amplitude*(1-Math.cos(p*Math.PI*2));node.scale.set(sx*s,sy*s);},reset,{loop});}
  function pop(node,{durationMs=440}={}){
    const sx=node.scale.x,sy=node.scale.y,alpha=node.alpha;const reset=()=>{node.scale.set(sx,sy);node.alpha=alpha;};
    return add(durationMs,p=>{const e=1-Math.pow(1-p,3),s=.7+.3*e+.075*Math.sin(Math.PI*p)**2;node.scale.set(sx*s,sy*s);node.alpha=alpha*Math.min(1,p*4);},reset);}
  function fade(node,to,{durationMs=260}={}){const from=node.alpha;return add(durationMs,p=>{node.alpha=from+(to-from)*(p*p*(3-2*p));},()=>{node.alpha=to;},{cancel:()=>{node.alpha=from;}});}
  function move(node,to,{durationMs=420}={}){
    if(!Number.isFinite(to.x)||!Number.isFinite(to.y))throw new Error('Finite supplied destination required');
    const x=node.position.x,y=node.position.y;
    return add(durationMs,p=>{const e=p*p*(3-2*p);node.position.set(x+(to.x-x)*e,y+(to.y-y)*e);},()=>node.position.set(to.x,to.y),{cancel:()=>node.position.set(x,y)});
  }
  function charge(buds,value,{durationMs=440}={}){
    if(!Number.isInteger(value)||value<0||value>buds.length)throw new Error('Charge outside supplied bud range');
    return buds.map((pair,i)=>{
      const from=pair.open.alpha,to=i<value?1:0,sx=pair.open.scale.x,sy=pair.open.scale.y;
      const finish=()=>{pair.open.alpha=to;pair.closed.alpha=1-to;pair.open.scale.set(sx,sy);};
      return add(durationMs,p=>{const e=p*p*(3-2*p),a=from+(to-from)*e;pair.open.alpha=a;pair.closed.alpha=1-a;
        const s=1+.045*Math.sin(Math.PI*p)**2;pair.open.scale.set(sx*s,sy*s);},finish,{cancel:()=>{pair.open.alpha=from;pair.closed.alpha=1-from;pair.open.scale.set(sx,sy);}});
    });
  }
  function petals(parent,{x=0,y=0,count=18,durationMs=850}={}){
    const nodes=Array.from({length:Math.min(32,Math.max(0,count))},(_,i)=>{const n=new Graphics().ellipse(0,0,2+i%3,6+i%4).fill([0xf9bb91,0xa8d5c7,0xdca2c2][i%3]);parent.addChild(n);return n;});
    const cleanup=()=>{for(const n of nodes){n.removeFromParent();n.destroy();}};
    return add(durationMs,p=>{nodes.forEach((n,i)=>{const a=i*Math.PI*2/nodes.length,r=(35+(i%5)*18)*p;n.position.set(x+Math.cos(a)*r,y+Math.sin(a)*r-55*p+45*p*p);n.rotation=a+p*1.5;n.alpha=Math.sin(Math.PI*p);});},cleanup);
  }
  function clear(){for(const a of [...active]){active.delete(a);a.cancel();}}
  function destroy(){clear();destroyed=true;ticker.remove(update);}
  ticker.add(update);return {pulse,pop,fade,move,charge,petals,clear,destroy,get active(){return active.size}};
}
