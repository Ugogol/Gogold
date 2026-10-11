import fs from 'node:fs';
import zlib from 'node:zlib';
import {once} from 'node:events';
import {Skeleton,AnimationState,AnimationStateData} from '@esotericsoftware/spine-core';
import {loadRig,pose,snapshot} from './poses.mjs';
import {createPlantAnimator} from '../pack/integration/spine-motion.js';
const vp=loadRig('vorax'),sy=loadRig('symbols'),sk=new Skeleton(vp.data),state=new AnimationState(new AnimationStateData(vp.data));state.data.defaultMix=.14;
const ctl=createPlantAnimator({skeleton:sk,state},JSON.parse(fs.readFileSync('pack/metadata/vorax-rig.json')));
const target=fs.createWriteStream('pack/validation/video-poses.jsonl.gz'),stream=zlib.createGzip();stream.pipe(target);
const write=async p=>{if(!stream.write(JSON.stringify(p)+'\n'))await once(stream,'drain')};
const fps=24;
for(let i=0;i<14*fps;i++){
 if(i===12*fps)ctl.play('attack',{contact:{x:-285,y:600}});
 state.update(1/fps);state.apply(sk);sk.updateWorldTransform(0);
 await write({scene:'plant',t:i/fps,pose:snapshot(sk,vp)});
}
for(let i=0;i<4*fps;i++)await write({scene:'symbols',t:i/fps,poses:['moth','drop','combius','wild'].map(id=>({id,pose:pose(sy,'idle_'+id,i/fps,id)}))});
for(let i=0;i<4*fps;i++)await write({scene:'victory',t:i/fps});
stream.end();await once(target,'finish');console.log('528 actual-runtime preview frames exported');
