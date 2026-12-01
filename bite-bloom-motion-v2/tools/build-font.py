from common import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
import numpy as np, shutil, xml.etree.ElementTree as ET
directory=RT/'fonts';source=directory/'LilitaOne-Regular.ttf';tt=TTFont(source)
cmap=tt.getBestCmap();chars=sorted(set(c for c in cmap if c>=32 and c<0xE000)|{0xA0,0x2009,0x202F})
font=ImageFont.truetype(str(source),112);ascent,descent=font.getmetrics();base=128;line=160
page=Image.new('RGBA',(2048,2048));frames={};x=y=4;rowh=0;digitAdvance=82
for code in chars:
    char=chr(code)
    if char.isspace():
        w=h=1;bbox=(0,0,1,1);art=Image.new('RGBA',(1,1));advance=24 if code in [0x2009,0x202F]else 32;xo=yo=0
    else:
        bx=font.getbbox(char,anchor='ls');pad=10;bbox=(bx[0]-pad,bx[1]-pad,bx[2]+pad,bx[3]+pad+5)
        w=bbox[2]-bbox[0];h=bbox[3]-bbox[1];pos=(-bbox[0],-bbox[1])
        fill=Image.new('L',(w,h));d=ImageDraw.Draw(fill);d.text(pos,char,font=font,fill=255,anchor='ls')
        outline=Image.new('L',(w,h));ImageDraw.Draw(outline).text(pos,char,font=font,fill=255,stroke_width=7,stroke_fill=255,anchor='ls')
        coral=Image.new('L',(w,h));ImageDraw.Draw(coral).text(pos,char,font=font,fill=255,stroke_width=4,stroke_fill=255,anchor='ls')
        art=Image.new('RGBA',(w,h));shadow=Image.new('RGBA',(w,h),(64,23,51,0))
        sm=Image.new('L',(w,h));sm.paste(outline,(0,4));shadow.putalpha(sm);art.alpha_composite(shadow)
        dark=Image.new('RGBA',(w,h),(101,28,66,255));dark.putalpha(outline);art.alpha_composite(dark)
        edge=Image.new('RGBA',(w,h),(225,117,125,255));edge.putalpha(coral);art.alpha_composite(edge)
        rgba=np.zeros((h,w,4),dtype=np.uint8)
        for j in range(h):
            u=j/max(h-1,1);rgba[j,:,:3]=[round(255-12*u),round(246-47*u),round(224-54*u)]
        rgba[:,:,3]=np.asarray(fill);art.alpha_composite(Image.fromarray(rgba))
        advance=digitAdvance if char.isascii()and char.isdigit()else round(font.getlength(char))+2
        xo=bbox[0]+(round((digitAdvance-font.getlength(char))/2)if char.isascii()and char.isdigit()else 0)
        yo=base+bbox[1]
    if x+w+4>2048:x=4;y+=rowh+6;rowh=0
    if y+h+4>2048:raise ValueError('Bitmap font page overflow')
    page.alpha_composite(art,(x,y))
    frames[str(code)]={'char':char,'x':x,'y':y,'width':w,'height':h,'xoffset':xo,'yoffset':yo,'xadvance':advance,'page':0}
    x+=w+6;rowh=max(rowh,h)
save_png(directory/'BiteBloomVictory.png',page,optimize=True)
xml=ET.Element('font');ET.SubElement(xml,'info',face='BiteBloomVictory',size='112',bold='0',italic='0',charset='',unicode='1',stretchH='100',smooth='1',aa='1',padding='10,10,10,10',spacing='6,6')
ET.SubElement(xml,'common',lineHeight=str(line),base=str(base),scaleW='2048',scaleH='2048',pages='1',packed='0')
pages=ET.SubElement(xml,'pages');ET.SubElement(pages,'page',id='0',file='BiteBloomVictory.png')
glyphs=ET.SubElement(xml,'chars',count=str(len(frames)))
for id,frame in frames.items():ET.SubElement(glyphs,'char',id=id,**{k:str(v)for k,v in frame.items()if k!='char'},chnl='15')
ET.SubElement(xml,'kernings',count='0');ET.indent(xml)
write(directory/'BiteBloomVictory.fnt',ET.tostring(xml,encoding='utf-8',xml_declaration=True))
dump(directory/'BiteBloomVictory.metrics.json',{'family':'BiteBloomVictory','sourceTypeface':'Lilita One','size':112,'lineHeight':line,'base':base,'digitAdvance':digitAdvance,'page':'BiteBloomVictory.png','glyphs':frames,'unknownCharacterPolicy':'Throw / localize explicitly; never silently omit a currency.'})
for flavor in ['woff','woff2']:
    f=TTFont(source);f.flavor=flavor;f.save(directory/f'LilitaOne-Regular.{flavor}')
dump(PACK/'metadata/victory-font.json',{'family':'BiteBloomVictory','sourceTypeface':'Lilita One','bitmap':'runtime/fonts/BiteBloomVictory.fnt','bitmapMetrics':'runtime/fonts/BiteBloomVictory.metrics.json','texture':'runtime/fonts/BiteBloomVictory.png','vectorFallback':'runtime/fonts/LilitaOne-Regular.woff2','license':'runtime/fonts/OFL-LilitaOne.txt',
    'glyphCount':len(frames),'supportedCharacters':''.join(chr(c)for c in chars),'tabularBitmapDigits':True,
    'purpose':'Animated amounts, multipliers, free-spin counters and victory titles. Amounts are supplied by the game.',
    'note':'The bitmap includes the painted cream/coral/burgundy treatment. The unchanged vector font provides the same letter shapes, with colors/outlines applied by the renderer.'})
assert len({frames[str(ord(c))]['xadvance']for c in '0123456789'})==1
print('Victory font:',len(frames),'glyphs, one 2048 px bitmap page, tabular digits, TTF/WOFF/WOFF2')
