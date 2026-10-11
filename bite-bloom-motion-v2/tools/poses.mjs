import fs from 'node:fs';
import path from 'node:path';
import {TextureAtlas,AtlasAttachmentLoader,SkeletonJson,Skeleton,AnimationStateData,AnimationState,Physics,MeshAttachment,RegionAttachment,ClippingAttachment,MixBlend,MixDirection} from '@esotericsoftware/spine-core';
const root=path.resolve('pack');
export function loadRig(kind){
 const base=`runtime/spine/${kind}`,raw=JSON.parse(fs.readFileSync(path.join(root,base,`${kind}.json`))),text=fs.readFileSync(path.join(root,base,`${kind}.atlas`),'utf8');
 const atlas=new TextureAtlas(text);const data=new SkeletonJson(new AtlasAttachmentLoader(atlas)).readSkeletonData(raw);return {data,atlas,raw,base};
}
export function pose(rig,animation,time,skin='default',extras=[]){
 const sk=new Skeleton(rig.data);sk.setSkinByName(skin);sk.setToSetupPose();
 if(animation){const anim=rig.data.findAnimation(animation);if(!anim)throw new Error(animation);anim.apply(sk,-1,time,false,[],1,MixBlend.setup,MixDirection.mixIn);}
 for(const [name,t]of extras)rig.data.findAnimation(name).apply(sk,-1,t,false,[],1,MixBlend.replace,MixDirection.mixIn);
 sk.updateWorldTransform(Physics.none);return snapshot(sk,rig);
}
export function snapshot(sk,rig){
 const items=[];let clipping=null;
 for(const slot of sk.drawOrder){const a=slot.getAttachment();if(!a||slot.color.a<.001){if(clipping?.end===slot.data.name)clipping=null;continue;}const xy=[];
 if(a instanceof ClippingAttachment){a.computeWorldVertices(slot,0,a.worldVerticesLength,xy,0,2);clipping={xy,end:a.endSlot.name};continue;}
 if(a instanceof MeshAttachment)a.computeWorldVertices(slot,0,a.worldVerticesLength,xy,0,2);
 else if(a instanceof RegionAttachment)a.computeWorldVertices(slot,xy,0,2);else continue;
 const uv=Array.from(a.uvs),triangles=a instanceof MeshAttachment?Array.from(a.triangles):[0,1,2,2,3,0];
 items.push({name:slot.data.name,xy,uv,triangles,alpha:slot.color.a*a.color.a,texture:path.join(rig.base,a.region.page.name),clip:clipping?.xy});
 if(clipping?.end===slot.data.name)clipping=null;
 }
 return {items};
}
if(process.argv.includes('--export')){
 const vp=loadRig('vorax'),sy=loadRig('symbols');
 const samples={vorax_setup:pose(vp),vorax_idle:pose(vp,'idle',2.5,'default',[['blink_loop',2.5]]),vorax_closed:pose(vp,'idle',2.82,'default',[['blink_loop',2.82]]),vorax_open:pose(vp,'attack',.55),vorax_contact:pose(vp,'attack',.72),vorax_return:pose(vp,'attack',1.8)};
 for(const name of ['moth','drop','combius','wild'])samples['symbol_'+name]=pose(sy,'idle_'+name,1.5,name);
 fs.writeFileSync(path.join(root,'validation/preview-poses.json'),JSON.stringify(samples));console.log('Spine poses exported');
}
