from common import *
import importlib.util,gzip,subprocess
from PIL import Image,ImageDraw,ImageFont
spec=importlib.util.spec_from_file_location('poses_render',ROOT/'tools/render-poses.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
metrics=json.loads((RT/'fonts/BiteBloomVictory.metrics.json').read_text());glyphs=metrics['glyphs'];page=Image.open(RT/'fonts/BiteBloomVictory.png').convert('RGBA')
body=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
heading=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23)
def bitmap(value,size=96,maxwidth=900):
    width=sum(glyphs[str(ord(c))]['xadvance']for c in value);s=min(size/metrics['size'],maxwidth/max(1,width));im=Image.new('RGBA',(max(1,int(width*s)+2),int(metrics['lineHeight']*s)+2));pen=0
    for c in value:
        g=glyphs[str(ord(c))]
        if g['width']>1:
            part=page.crop((g['x'],g['y'],g['x']+g['width'],g['y']+g['height']));part=part.resize((max(1,round(g['width']*s)),max(1,round(g['height']*s))),Image.Resampling.LANCZOS)
            im.alpha_composite(part,(round((pen+g['xoffset'])*s),round(g['yoffset']*s)))
        pen+=g['xadvance']
    return im
def center(canvas,im,x,y):canvas.alpha_composite(im,(round(x-im.width/2),round(y-im.height/2)))
def victory(t,size=(960,720)):
    im=Image.new('RGBA',size,(236,224,212));u=min(1,t/.46);ease=1-(1-u)**3;phase=max(0,t-.46)/4*math.pi*2
    scale=.88+.12*ease+.02*math.sin(math.pi*u)**2;scale*=1+.004*(1-math.cos(phase));y=18*(1-ease)+2*(1-math.cos(phase))
    panel=Image.open(RT/'sprites/win-panel-blank.png').convert('RGBA');basewidth=min(size[0]*.91,1030);baseheight=basewidth*panel.height/panel.width;pw=round(basewidth*scale);ph=round(baseheight*scale);panel=panel.resize((pw,ph),Image.Resampling.LANCZOS);center(im,panel,size[0]/2,size[1]/2+y)
    # Same cubic progress as the exact integer presentation counter.
    progress=min(1,t/2.2);q=round((1-(1-progress)**3)*1000000);value=123456789*q//1000000;digits=f'{value//100:,}'.replace(',','\u202f')+f',{value%100:02d} €'
    center(im,bitmap('BIG WIN',min(72,baseheight*.105),basewidth*.54),size[0]/2,size[1]/2-baseheight*.045+y)
    center(im,bitmap(digits,min(96,baseheight*.14),basewidth*.54),size[0]/2,size[1]/2+baseheight*.055+y)
    return im
poster=Image.new('RGBA',(1280,850),(248,240,231));d=ImageDraw.Draw(poster);d.text((48,30),'Bite Bloom / Typographie de victoire',font=heading,fill='#654657')
for i,text in enumerate(['BIG WIN','1\u202f234\u202f567,89 €','EPIC WIN · MAX WIN','0123456789','+25 FREE SPINS','×128  —  99,00 $','Éclosion · Bonus · Récolte']):
    center(poster,bitmap(text,80,1180),640,120+i*102)
poster.convert('RGB').save(PACK/'preview/victory-font-preview.jpg',quality=95)
output=ROOT.parent/'deliverables/bite-bloom-apercu-animations.mp4';output.parent.mkdir(exist_ok=True)
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','960x720','-r','24','-i','-','-an','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(output)],stdin=subprocess.PIPE)
with gzip.open(PACK/'validation/video-poses.jsonl.gz','rt')as f:
    for i,line in enumerate(f):
        item=json.loads(line);scene=item['scene'];t=item['t']
        if scene=='plant':
            im=module.render(item['pose'],size=(960,720),scale=.62,origin=(490,665),factor=1)
            d=ImageDraw.Draw(im);d.text((30,26),'VORAX / '+('DEUX BOUCLES CONTINUES'if t<12 else'MORSURE ET RETOUR'),font=heading,fill='#654657')
            d.text((30,61),'Mâchoires · yeux · langue · feuilles · tige · liane · salive',font=body,fill='#887078')
        elif scene=='symbols':
            im=Image.new('RGBA',(960,720),(248,240,231));d=ImageDraw.Draw(im);d.text((30,26),'SYMBOLES / MOUVEMENTS DISCRETS',font=heading,fill='#654657')
            for j,v in enumerate(item['poses']):
                x=290+(j%2)*390;y=242+(j//2)*320;p=module.render(v['pose'],size=(310,310),scale=.70,origin=(155,155),background=False,factor=1);center(im,p,x,y);d.text((x-45,y+125),v['id'],font=body,fill='#887078')
        else:
            im=victory(t);ImageDraw.Draw(im).text((30,26),'VICTOIRE / MONTANT COMPOSÉ AVEC LA POLICE BITMAP',font=heading,fill='#654657')
        ff.stdin.write(im.convert('RGB').tobytes())
        if i%48==0:print(f'Rendered {i}/528 frames ({scene})',flush=True)
ff.stdin.close();rc=ff.wait();assert rc==0,rc
print(f'Video complete: {output}',flush=True)
