// Thin presentation adapter around Stake's existing utils-sound instance.
// No game logic or payout thresholds: callers supply the presentation events.
export function createAudioDirector(sound,manifest,{now=()=>performance.now(),random=Math.random,
  setTimer=setTimeout,clearTimer=clearTimeout}={}) {
  const lastVariant=new Map(),lastTime=new Map(),loops=new Map(),timers=new Set();
  let active=[],music=null,ambient=null,modeToken=0,sequence=0,transition=null;
  function cancelTransition(){if(transition){clearTimer(transition.timer);const resolve=transition.resolve;transition=null;resolve();}}
  function fadeDelay(ms){return new Promise(resolve=>{const timer=setTimer(()=>{transition=null;resolve();},ms);transition={timer,resolve};});}
  function pick(cue){const variants=manifest.cues[cue]?.variants;if(!variants)throw new Error('Unknown audio cue '+cue);
    const choices=variants.filter(v=>v!==lastVariant.get(cue));const pool=choices.length?choices:variants;
    const id=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];lastVariant.set(cue,id);return id;}
  function play(cue,{force=false}={}){
    const c=manifest.cues[cue];if(!c)throw new Error('Unknown audio cue '+cue);
    const t=now();if(!force&&t-(lastTime.get(cue)??-Infinity)<c.cooldownMs)return null;
    if(c.player==='loop'){if(loops.has(cue))return loops.get(cue);const id=pick(cue);sound.players.loop.play({name:id});loops.set(cue,id);return id;}
    if(c.player==='music')throw new Error('Use setMode for music');
    active=active.filter(v=>v.until>t);const bus=active.filter(v=>v.bus===c.bus);
    if(bus.length>=c.maxVoices){const oldest=bus.sort((a,b)=>a.priority-b.priority||a.started-b.started)[0];
      if(oldest.priority>c.priority&&!force)return null;sound.stop({name:oldest.id});active=active.filter(v=>v!==oldest);}
    const id=pick(cue);sound.players.once.play({name:id,forcePlay:true});lastTime.set(cue,t);
    active=active.filter(v=>v.id!==id);active.push({id,bus:c.bus,priority:c.priority,started:t,until:t+manifest.files[id].durationMs});return id;
  }
  function stop(cue){const id=loops.get(cue);if(id){sound.stop({name:id});loops.delete(cue);}
    for(const v of active.filter(v=>manifest.cues[cue]?.variants.includes(v.id)))sound.stop({name:v.id});
    active=active.filter(v=>!manifest.cues[cue]?.variants.includes(v.id));}
  async function setMode(mode){
    if(!['base','bonus','anticipation'].includes(mode))throw new Error('Unknown audio mode '+mode);
    const nextMusic='music_'+mode,nextAmbient=mode==='bonus'?'ambience_bonus':'ambience_base';
    if(music===nextMusic&&ambient===nextAmbient&&!transition)return;
    const token=++modeToken;cancelTransition();const previousMusic=music,previousAmbient=ambient;
    const fades=[];
    if(previousMusic&&previousMusic!==nextMusic)fades.push(sound.fade({name:previousMusic,from:1,to:0,duration:220}));
    if(previousAmbient&&previousAmbient!==nextAmbient)fades.push(sound.fade({name:previousAmbient,from:1,to:0,duration:220}));
    // The SDK fade() promise starts the fade; it does not wait for its duration.
    if(previousMusic===nextMusic)sound.fade({name:nextMusic,from:0,to:1,duration:220}).catch(()=>{});
    if(previousAmbient===nextAmbient)sound.fade({name:nextAmbient,from:0,to:1,duration:220}).catch(()=>{});
    const waiting=fades.length?fadeDelay(220):Promise.resolve();
    await Promise.all([...fades,waiting]);if(token!==modeToken)return;
    if(previousMusic&&previousMusic!==nextMusic)sound.stop({name:previousMusic});
    if(previousAmbient&&previousAmbient!==nextAmbient)stop(previousAmbient);
    if(previousMusic!==nextMusic){music=nextMusic;sound.players.music.play({name:nextMusic});
      sound.fade({name:nextMusic,from:0,to:1,duration:360}).catch(()=>{});}
    if(previousAmbient!==nextAmbient){ambient=nextAmbient;play(nextAmbient);
      sound.fade({name:nextAmbient,from:0,to:1,duration:360}).catch(()=>{});}
  }
  function stopPresentation(){sequence++;for(const timer of timers)clearTimer(timer);timers.clear();
    for(const v of active)sound.stop({name:v.id});active=[];
    for(const [cue,id]of [...loops])if(!cue.startsWith('ambience_')){sound.stop({name:id});loops.delete(cue);}}
  function schedule(recipe,timing='normal'){
    stopPresentation();const scale=timing==='turbo'?.45:timing==='instant'?0:1;
    const steps=manifest.recipes?.[recipe];if(!steps)throw new Error('Unknown audio recipe '+recipe);
    // Instant mode avoids playing all cues simultaneously; the caller may play a result cue.
    if(!scale)return;const token=sequence;
    for(const step of steps){const timer=setTimer(()=>{timers.delete(timer);if(token===sequence)play(step.cue);},step.atMs*scale);timers.add(timer);}
  }
  function onSpine(event){const cue=manifest.spineEvents?.[event];if(cue)play(cue);}
  function land(visualId){const cue=manifest.symbolLanding?.[visualId];if(!cue)throw new Error('Unknown visual symbol '+visualId);return play(cue);}
  function destroy(){stopPresentation();modeToken++;cancelTransition();if(music)sound.stop({name:music});for(const id of loops.values())sound.stop({name:id});loops.clear();music=null;ambient=null;}
  return {play,stop,setMode,stopPresentation,schedule,onSpine,land,destroy,
    debug:()=>({active:active.length,loops:loops.size,pending:timers.size,music,ambient})};
}
