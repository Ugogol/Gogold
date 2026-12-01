import fs from 'node:fs';import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import {BitmapFont,BitmapText,Cache,Texture,TextureSource,Container} from 'pixi.js';
import {bitmapFontXMLParser} from '../node_modules/pixi.js/lib/scene/text-bitmap/asset/bitmapFontXMLParser.mjs';
import {createWinPresenter} from '../pack/integration/ui-motion.js';
const xml=new DOMParser().parseFromString(fs.readFileSync('pack/runtime/fonts/BiteBloomVictory.fnt','utf8'),'text/xml');
// xmldom returns an empty string for absent attributes; browsers return null.
for(const node of Array.from(xml.getElementsByTagName('*'))){const get=node.getAttribute.bind(node);node.getAttribute=key=>node.hasAttribute(key)?get(key):null;}
assert.ok(bitmapFontXMLParser.test(xml));
const data=bitmapFontXMLParser.parse(xml),texture=(width,height)=>new Texture({source:new TextureSource({width,height})});
const font=new BitmapFont({data,textures:[texture(2048,2048)]});Cache.set('BiteBloomVictory-bitmap',font);assert.equal(Object.keys(font.chars).length,226);
const callbacks=new Set(),ticker={add:f=>callbacks.add(f),remove:f=>callbacks.delete(f)},parent=new Container(),events=[];
const presenter=createWinPresenter({parent,ticker,textures:{'win-panel-blank':texture(1536,768),'bonus-panel-blank':texture(1536,1024)},onEvent:e=>events.push(e)});
for(const width of [320,720,1600]){
 presenter.layout(width,900);presenter.show({tier:'big',amount:{minorUnits:'123456789',decimals:2,suffix:' €',durationMs:1000}});
 for(const tick of callbacks)tick({deltaMS:1100});presenter.finish();
 const [title,amount]=presenter.root.children.filter(c=>c instanceof BitmapText);assert.equal(amount.text,'1\u202f234\u202f567,89 €');assert.ok(amount.width<=Math.min(width*.91,1030)*.54+1);assert.equal(amount.style._fill.color,0xffffff);assert.equal(title.style._fill.color,0xffffff);
}
events.length=0;presenter.show({reducedMotion:true,amount:{minorUnits:'42',decimals:0}});assert.ok(!events.includes('win_count_loop'));assert.ok(events.includes('win_count_finish'));
presenter.hide();for(const tick of callbacks)tick({deltaMS:300});assert.equal(presenter.root.visible,false);presenter.destroy();assert.equal(callbacks.size,0);assert.equal(parent.children.length,0);
Cache.remove('BiteBloomVictory-bitmap');font.destroy();
const report={passed:true,scope:'Real Pixi BitmapFont/BitmapText and presenter instantiated with CPU texture dimensions; no GPU pixel render.',checks:['Official Pixi XML parser accepts 226 glyphs','Native BitmapText fits formatted amounts at three viewport widths','White tint preserves the painted font','Instant/reduced presentation starts no count loop','Hide and destroy remove owned nodes and ticker']};
fs.writeFileSync('pack/validation/win-presenter-validation.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
