import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
const base=path.resolve('pack'),read=p=>fs.readFileSync(path.join(base,p)),json=p=>JSON.parse(read(p));
const data={rigs:{},images:{},plant:json('metadata/vorax-rig.json'),symbols:json('metadata/symbol-motion.json'),font:json('runtime/fonts/BiteBloomVictory.metrics.json')};
const png=(id,p)=>data.images[id]='data:image/png;base64,'+read(p).toString('base64');
for(const id of ['vorax','symbols']){
 data.rigs[id]={json:json(`runtime/spine/${id}/${id}.json`),atlas:read(`runtime/spine/${id}/${id}.atlas`).toString()};
 const page=id==='vorax'?'vorax-parts.png':'symbols.png';png(id+'/'+page,`runtime/spine/${id}/${page}`);
}
png('font','runtime/fonts/BiteBloomVictory.png');
for(const name of ['win-panel-blank','bonus-panel-blank'])png(name,`runtime/sprites/${name}.png`);
for(const id of Object.keys(data.symbols.skins))png('symbol/'+id,`runtime/sprites/${id}.png`);
await build({entryPoints:['tools/preview-entry.js'],bundle:true,format:'iife',outfile:'pack/preview/preview.js',minify:true,legalComments:'eof',target:'es2020'});
const template=fs.readFileSync('tools/preview-template.html','utf8');
fs.writeFileSync('pack/preview/index.html',template.replace('/* DATA */',JSON.stringify(data).replace(/</g,'\\u003c')));
console.log('Offline inspector built');
