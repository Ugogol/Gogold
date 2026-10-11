// Presentation only. The game supplies its exact integer amount in minor units.
// BigInt interpolation never computes or rounds the game result.
export function formatMinor(value,{decimals=2,prefix='',suffix='',decimalSeparator=',',groupSeparator='\u202f'}={}) {
  if(!Number.isInteger(decimals)||decimals<0||decimals>8)throw new Error('decimals must be 0..8');
  let n=BigInt(value),sign=n<0n?'−':'';if(n<0n)n=-n;
  let digits=n.toString().padStart(decimals+1,'0');
  const integer=decimals?digits.slice(0,-decimals):digits;
  const grouped=integer.replace(/\B(?=(\d{3})+(?!\d))/g,groupSeparator);
  return prefix+sign+grouped+(decimals?decimalSeparator+digits.slice(-decimals):'')+suffix;
}
export function createVictoryCounter(render,{now=()=>performance.now()}={}) {
  let active=null,current=0n;
  const ease=x=>1-Math.pow(1-x,3);
  function tick(){if(!active)return false;const p=Math.max(0,Math.min(1,(now()-active.start)/active.duration));
    const q=BigInt(Math.round(ease(p)*1_000_000));current=active.from+(active.target-active.from)*q/1_000_000n;
    if(p===1)current=active.target;render(formatMinor(current,active.format));
    if(p===1){const done=active.onComplete;active=null;done?.();}return true;}
  function start({minorUnits,fromMinorUnits='0',durationMs=1800,onComplete,...format}){
    if(!/^-?\d+$/.test(String(minorUnits))||!/^-?\d+$/.test(String(fromMinorUnits)))throw new Error('Pass exact integer minor units as strings');
    if(!Number.isFinite(durationMs)||durationMs<0)throw new Error('Invalid count duration');
    active=null;current=BigInt(fromMinorUnits);
    if(!durationMs){current=BigInt(minorUnits);render(formatMinor(current,format));onComplete?.();return;}
    active={from:current,target:BigInt(minorUnits),start:now(),duration:durationMs,format,onComplete};render(formatMinor(current,format));
  }
  function finish(){if(!active)return;const a=active;active=null;current=a.target;render(formatMinor(current,a.format));a.onComplete?.();}
  function setFormatted(text){active=null;render(String(text));}
  function cancel(){active=null;}
  return {start,tick,finish,setFormatted,cancel,get active(){return !!active},get minorUnits(){return current}};
}
export function measureBitmap(text,metrics){
  let width=0;for(const char of String(text)){const g=metrics.glyphs[String(char.codePointAt(0))];if(!g)throw new Error('Victory font has no glyph: '+char);width+=g.xadvance;}
  return {width,height:metrics.lineHeight};
}
