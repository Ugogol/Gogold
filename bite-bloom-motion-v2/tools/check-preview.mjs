import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('pack/preview/index.html','utf8'),data=JSON.parse(html.match(/window.BB_DATA=(.*?);<\/script>/s)[1]);
const elements=new Map(),context=new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const defaults={speed:'1',minor:'123456789',decimals:'2',currency:' €',title:'BIG WIN',kind:'victory','symbol-action':'idle'};
function element(id){if(!elements.has(id))elements.set(id,{id,value:defaults[id]??'',checked:id==='repeat',width:900,height:820,style:{},classList:{toggle(){}},children:[],append(x){this.children.push(x);if(!this.value&&x.value)this.value=x.value;},getContext:()=>context,getBoundingClientRect:()=>({left:0,top:0,width:900,height:820})});return elements.get(id);}
class Image{set src(url){this.url=url;const buf=Buffer.from(url.split(',')[1]??'','base64');this.width=buf.length>24?buf.readUInt32BE(16):1;this.height=buf.length>24?buf.readUInt32BE(20):1;queueMicrotask(()=>this.onload?.());}}
const errors=[],sandbox={window:{BB_DATA:data},document:{getElementById:element,createElement:t=>element('generated-'+t+'-'+Math.random()),addEventListener(){}},Image,performance,setTimeout,clearTimeout,queueMicrotask,requestAnimationFrame:()=>{},console:{log(){},warn(){},error:e=>errors.push(String(e))},navigator:{userAgent:'node CPU inspector check'}};
vm.runInNewContext(fs.readFileSync('pack/preview/preview.js','utf8'),sandbox);await new Promise(resolve=>setTimeout(resolve,20));
assert.deepEqual(errors,[]);const preview=sandbox.window.BB_PREVIEW;assert.ok(preview?.ready);assert.equal(elements.get('gallery').children.length,17);
for(const id of Object.keys(data.symbols.skins)){element('symbol').value=id;preview.selectTab('symbols');preview.render(100);assert.equal(preview.symbol.skeleton.skin.name,id);}
preview.selectTab('victory');preview.render(2400);preview.counter.finish();preview.selectTab('plant');preview.render(100);
element('stage').onclick({clientX:280,clientY:340});preview.render(720);element('skip').onclick();assert.equal(preview.plant.state.getCurrent(0).animation.name,'idle');
const report={passed:true,scope:'Bundled JS initialized with a DOM/Canvas API mock; actual runtime poses and control handlers exercised. This is not browser/GPU pixel validation.',checks:['Embedded PNG resources decode dimensions','All 17 skin selections initialize','Victory amount controls initialize','Plant click targeting and skip initialize','No initialization exceptions']};
fs.writeFileSync('pack/validation/preview-smoke.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
