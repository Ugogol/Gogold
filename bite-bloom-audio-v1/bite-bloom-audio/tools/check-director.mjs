import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createAudioDirector} from '../pack/integration/audio-director.js';
const m=JSON.parse(fs.readFileSync('pack/metadata/audio-manifest.json'));
let t=0,serial=0;const timers=new Map(),calls=[];
const sound={players:Object.fromEntries(['once','loop','music'].map(p=>[p,{play:o=>calls.push({p,...o})}])),
 stop:o=>calls.push({p:'stop',...o}),fade:o=>{calls.push({p:'fade',...o});return Promise.resolve();}};
const director=createAudioDirector(sound,m,{now:()=>t,random:()=>0,setTimer:(fn,at)=>{const id=++serial;timers.set(id,{fn,at:t+at});return id;},clearTimer:id=>timers.delete(id)});
function advance(ms){t+=ms;for(const [id,timer]of [...timers])if(timer.at<=t){timers.delete(id);timer.fn();}}
const a=director.play('ui_click');assert.equal(director.play('ui_click'),null);advance(100);const b=director.play('ui_click');assert.notEqual(a,b);
for(let i=0;i<40;i++){advance(100);director.land('seed');assert.ok(director.debug().active<=3);}
assert.throws(()=>director.land('missing'));
director.play('spin_loop');director.play('spin_loop');assert.equal(director.debug().loops,1);director.stop('spin_loop');assert.equal(director.debug().loops,0);
await director.setMode('base');assert.equal(director.debug().music,'music_base');assert.equal(director.debug().ambient,'ambience_base');
const switchBonus=director.setMode('bonus');advance(200);assert.equal(director.debug().music,'music_base');advance(20);await switchBonus;
assert.equal(director.debug().music,'music_bonus');assert.equal(director.debug().ambient,'ambience_bonus');
const cancelledMode=director.setMode('base');await director.setMode('bonus');await cancelledMode;
assert.equal(director.debug().music,'music_bonus');assert.equal(timers.size,0);
director.schedule('bite');assert.ok(director.debug().pending>0);advance(400);director.stopPresentation();assert.equal(director.debug().pending,0);
const before=calls.length;advance(10000);assert.equal(calls.length,before,'A cancelled delayed bite fired');
director.onSpine('attack_peak');assert.ok(calls.at(-1).name.startsWith('vorax_bite'));
director.schedule('cluster','instant');assert.equal(director.debug().pending,0);
const abandonedFade=director.setMode('base');director.destroy();await abandonedFade;
assert.equal(director.debug().loops,0);assert.equal(director.debug().music,null);assert.equal(timers.size,0);
const result={passed:true,checks:['nonrepeating variants','cooldown','grid voice cap','idempotent loops','scene switch after fade duration','cancelled mode change restores current scene','cancelled scheduled cues never fire','attack_peak mapping','instant mode avoids cue pileup','cleanup including pending mode fade'],
 scope:'Injected documented SDK playback API. Target repository and browser audio playback are not exercised.'};
fs.writeFileSync('pack/metadata/director-validation.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
