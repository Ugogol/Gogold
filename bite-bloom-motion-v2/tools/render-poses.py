from common import *
from PIL import Image,ImageDraw,ImageFont
import numpy as np
data=json.loads((PACK/'validation/preview-poses.json').read_text());textures={}
def render(pose,size=(650,850),scale=.77,origin=(320,795),background=True,factor=2):
    canvas=Image.new('RGBA',(size[0]*factor,size[1]*factor),(248,240,231,255)if background else(0,0,0,0))
    for item in pose['items']:
        key=item['texture']
        # Cache premultiplied pixels: Pillow otherwise converts the full atlas
        # once per triangle before each filtered affine transform.
        if key not in textures:textures[key]=Image.open(PACK/key).convert('RGBa')
        texture=textures[key];xy=np.array(item['xy']).reshape(-1,2);uv=np.array(item['uv']).reshape(-1,2)*np.array(texture.size)
        dst=np.column_stack(((origin[0]+xy[:,0]*scale)*factor,(origin[1]-xy[:,1]*scale)*factor))
        triangles=np.array(item['triangles']).reshape(-1,3)
        # Render regions as a single affine quadrilateral, avoiding a diagonal seam.
        groups=[triangles] if len(xy)==4 else [[tri]for tri in triangles]
        layer=Image.new('RGBA',canvas.size)
        for group in groups:
            indices=np.unique(group);points=dst[indices];box=[max(0,int(np.floor(points[:,0].min()))-1),max(0,int(np.floor(points[:,1].min()))-1),min(canvas.width,int(np.ceil(points[:,0].max()))+2),min(canvas.height,int(np.ceil(points[:,1].max()))+2)]
            if box[2]<=box[0]or box[3]<=box[1]:continue
            tri=group[0];matrix=np.column_stack((dst[tri],np.ones(3)))
            if abs(np.linalg.det(matrix))<1e-7:continue
            coeff=np.linalg.solve(matrix,uv[tri]);a,b,c=coeff[:,0];d,e,f=coeff[:,1]
            region=texture.transform((box[2]-box[0],box[3]-box[1]),Image.Transform.AFFINE,(a,b,c+a*box[0]+b*box[1],d,e,f+d*box[0]+e*box[1]),Image.Resampling.BICUBIC).convert('RGBA')
            mask=Image.new('L',region.size);draw=ImageDraw.Draw(mask)
            for t in group:draw.polygon([(float(dst[i,0]-box[0]),float(dst[i,1]-box[1]))for i in t],fill=255)
            alpha=np.asarray(region.getchannel('A')).astype(float)*np.asarray(mask)/255*item['alpha'];region.putalpha(Image.fromarray(np.clip(alpha,0,255).astype('uint8')))
            # Adjacent triangles replace rather than double-blend their shared edge.
            layer.paste(region,(box[0],box[1]),mask)
        if item.get('clip'):
            clip=np.array(item['clip']).reshape(-1,2);mask=Image.new('L',canvas.size);ImageDraw.Draw(mask).polygon([(float((origin[0]+p[0]*scale)*factor),float((origin[1]-p[1]*scale)*factor))for p in clip],fill=255)
            alpha=np.asarray(layer.getchannel('A')).astype(float)*np.asarray(mask)/255;layer.putalpha(Image.fromarray(np.clip(alpha,0,255).astype('uint8')))
        canvas.alpha_composite(layer)
    return canvas.resize(size,Image.Resampling.LANCZOS)
if __name__=='__main__':
    panels=[]
    for name,pose in data.items():
        if name.startswith('vorax'):
            im=render(pose);im.save(PACK/'preview'/f'{name}.png');panels.append((name,im))
    sheet=Image.new('RGB',(650*3,900*2),(248,240,231));draw=ImageDraw.Draw(sheet);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23)
    for i,(name,im)in enumerate(panels):
        x=(i%3)*650;y=(i//3)*900;sheet.paste(im,(x,y));draw.text((x+22,y+855),name.replace('vorax_',''),fill=(55,58,46),font=font)
    sheet.save(PACK/'preview/vorax-contact-sheet.jpg',quality=93)
    print('Pose previews rendered')
