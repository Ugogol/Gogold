from common import *
from PIL import Image
from fontTools.ttLib import TTFont
import xml.etree.ElementTree as ET,hashlib
images=[]
for p in RT.rglob('*.png'):
    with Image.open(p)as im:
        im.load();assert im.mode=='RGBA',(p,im.mode);assert im.getchannel('A').getextrema()[0]==0,p
        images.append({'path':str(p.relative_to(PACK)),'width':im.width,'height':im.height})
for p in (RT/'spine').rglob('*.atlas'):
    lines=p.read_text().splitlines();page=lines[0].strip();assert (p.parent/page).is_file(),p
    with Image.open(p.parent/page)as im:
        declared=next(x for x in lines if x.startswith('size:')).split(':',1)[1].split(',');assert tuple(map(int,declared))==im.size,p
    assert 'pma: false' in lines,p
f=ET.parse(RT/'fonts/BiteBloomVictory.fnt').getroot();m=json.loads((RT/'fonts/BiteBloomVictory.metrics.json').read_text())
assert f.find('info').attrib['face']=='BiteBloomVictory';chars=f.find('chars');assert len(chars)==len(m['glyphs'])==226
for g in chars:
    a={k:int(v)for k,v in g.attrib.items()};assert 0 <= a['x'] and 0 <= a['y'] and a['x'] + a['width'] <= 2048 and a['y'] + a['height'] <= 2048
    assert a['xadvance']==m['glyphs'][str(a['id'])]['xadvance']
for ext in ['ttf','woff','woff2']:
    font=TTFont(RT/f'fonts/LilitaOne-Regular.{ext}');assert all(ord(c)in font.getBestCmap()for c in '0123456789É€');font.close()
assets=json.loads((PACK/'integration/stake-assets-motion.json').read_text())
for a in assets.values():
    paths=a['src'].values()if isinstance(a['src'],dict)else[a['src']]
    for p in paths:assert (PACK/p.removeprefix('/bite-bloom-motion/')).is_file(),p
assert len(list((RT/'spine/vorax/parts').glob('*.png')))==21
original=PACK/'source/original-symbols/symbols.png';assert hashlib.sha256(original.read_bytes()).digest()==hashlib.sha256((RT/'spine/symbols/symbols.png').read_bytes()).digest()
files=[]
for directory in ['runtime','integration','metadata','source']:
    for p in sorted((PACK/directory).rglob('*')):
        if p.is_file():files.append({'path':str(p.relative_to(PACK)),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
report={'passed':True,'pngFiles':len(images),'glyphs':226,'artParts':21,'checks':['RGBA PNGs decode and include transparency','Atlas pages exist and dimensions match','Bitmap XML and metrics agree','Vector font formats open and have essential characters','SDK declaration resolves every path','Original symbol atlas remains byte-identical'],'images':images,'files':files}
dump(PACK/'validation/file-validation.json',report);print(json.dumps({k:v for k,v in report.items()if k not in ['images','files']},ensure_ascii=False))
