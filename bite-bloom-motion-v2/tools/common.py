from pathlib import Path
import json, os, math
from io import BytesIO
ROOT=Path(__file__).resolve().parents[1];PACK=ROOT/'pack';RT=PACK/'runtime'
def write(path, data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    data=data.encode() if isinstance(data,str) else data
    with open(path,'wb')as f:f.write(data);f.flush();os.fsync(f.fileno())
def dump(path,data):write(path,json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def save_png(path,image,**options):
    buffer=BytesIO();image.save(buffer,format='PNG',**options);write(path,buffer.getvalue())
def timeline(duration, functions, samples=24):
    keys=[];dt=duration/samples;h=1e-5
    names=list(functions)
    for i in range(samples+1):
        t=duration*i/samples;k={'time':round(t,7)};curve=[]
        for name,fn in functions.items():k[name]=round(fn(t),7)
        if i<samples:
            t2=duration*(i+1)/samples
            for name,fn in functions.items():
                d1=(fn(t+h)-fn(t-h))/(2*h);d2=(fn(t2+h)-fn(t2-h))/(2*h)
                curve.extend([round(t+dt/3,7),round(fn(t)+d1*dt/3,7),round(t2-dt/3,7),round(fn(t2)-d2*dt/3,7)])
            k['curve']=curve
        keys.append(k)
    return keys
def points(values,names):
    # Smooth pose-to-pose interpolation with zero speed at intentional beats.
    result=[]
    for i,row in enumerate(values):
        t,*vals=row;k={'time':t,**dict(zip(names,vals))}
        if i+1<len(values):
            t2,*nextvals=values[i+1];dt=t2-t;k['curve']=[]
            for v,v2 in zip(vals,nextvals):k['curve'].extend([t+dt/3,v,t2-dt/3,v2])
        result.append(k)
    return result
def wave(t,period,amplitude=1,phase=0):return amplitude*(math.cos(2*math.pi*t/period+phase)-math.cos(phase))
def mesh_grid(width,height,nx,ny,weights):
    uvs=[];vertices=[];triangles=[]
    perimeter=[(i,0)for i in range(nx+1)]+[(nx,j)for j in range(1,ny+1)]+[(i,ny)for i in range(nx-1,-1,-1)]+[(0,j)for j in range(ny-1,0,-1)]
    order=perimeter+[(i,j)for j in range(1,ny)for i in range(1,nx)]
    remap={j*(nx+1)+i:k for k,(i,j)in enumerate(order)}
    for i,j in order:
        u=i/nx;v=j/ny;x=(u-.5)*width;y=(.5-v)*height;uvs.extend([u,v])
        merged={}
        for bone,lx,ly,w in weights(x,y):
            if bone in merged:merged[bone][2]+=w
            else:merged[bone]=[lx,ly,w]
        vertices.append(len(merged))
        for bone,(lx,ly,weight) in merged.items():vertices.extend([bone,round(lx,6),round(ly,6),round(weight,7)])
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i;b=a+1;c=a+nx+1;d=c+1;triangles.extend(remap[k]for k in [a,c,b,b,c,d])
    return {'type':'mesh','uvs':uvs,'vertices':vertices,'triangles':triangles,'hull':2*(nx+ny),'width':width,'height':height}
