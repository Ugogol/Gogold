from common import *
from PIL import Image
import numpy as np
from scipy.ndimage import label,find_objects

# Bounding boxes are measured on the two generated separation sheets. Cropping
# is export preparation only: no generated paint, silhouettes or alpha are edited.
struct=PACK/'source/vorax-structure-sheet.png';face=PACK/'source/vorax-face-sheet.png'
mouth=PACK/'source/vorax-mouth-correction-sheet.png'
boxes={
 'jaw_upper':(struct,[16,69,553,310]),'jaw_lower':(struct,[440,34,884,404]),
 'mouth_back':(mouth,[42,1004,983,1375]),'stem':(struct,[120,394,383,886]),
 'leaf_left':(struct,[416,486,822,814]),'leaf_right':(struct,[853,482,1245,840]),
 'roots':(struct,[11,984,587,1204]),'tendril':(struct,[563,872,864,1208]),
 'tongue':(struct,[896,948,1231,1183]),
 'teeth_upper':(mouth,[32,201,988,460]),'teeth_lower':(mouth,[45,612,984,874]),
 'eye_left':(face,[870,121,1226,289]),'eye_right':(face,[38,436,422,595]),
 'iris_left':(face,[584,444,684,598]),'iris_right':(face,[996,444,1096,598]),
 'brow_left':(face,[21,693,414,853]),'brow_right':(face,[434,693,833,855]),
 'lid_left':(face,[859,686,1219,887]),'lid_right':(face,[37,975,430,1186]),
 'saliva_big':(face,[535,894,753,1233]),'saliva_small':(face,[1003,975,1077,1175])
}
out=RT/'spine/vorax';partsdir=out/'parts';partsdir.mkdir(parents=True,exist_ok=True)
images={};sources={};sheets={}
for name,(path,box)in boxes.items():
    if path not in sheets:
        im=Image.open(path).convert('RGBA');labels,_=label(np.asarray(im)[:,:,3]>0);objects=find_objects(labels);candidates=[]
        for i,s in enumerate(objects,1):
            if s and np.count_nonzero(labels[s]==i)>1000:candidates.append((i,[s[1].start,s[0].start,s[1].stop,s[0].stop]))
        sheets[path]=(im,labels,candidates)
    im,labels,candidates=sheets[path]
    component,actual=min(candidates,key=lambda item:sum(abs(a-b)for a,b in zip(item[1],box)))
    box=[max(0,actual[0]-3),max(0,actual[1]-3),min(im.width,actual[2]+3),min(im.height,actual[3]+3)]
    crop=np.asarray(im.crop(box)).copy();componentMask=labels[box[1]:box[3],box[0]:box[2]]==component
    crop[:,:,3][~componentMask]=0
    crop=Image.fromarray(crop);save_png(partsdir/f'{name}.png',crop,optimize=True);images[name]=crop
    sources[name]={'sourceSheet':str(path.relative_to(PACK)),'sourceRect':box,'width':crop.width,'height':crop.height,'alpha':'straight'}
page=Image.new('RGBA',(2048,2048));atlas=['vorax-parts.png','size: 2048, 2048','format: RGBA8888','filter: Linear, Linear','repeat: none','pma: false']
x=y=4;rowh=0;pixi={}
for name in sorted(images,key=lambda k:-images[k].height):
    im=images[name];w,h=im.size
    if x+w+4>2048:x=4;y+=rowh+8;rowh=0
    if y+h+4>2048:raise ValueError('Plant atlas overflow')
    page.paste(im,(x,y))
    # Transparent source margins and no trim preserve every source edge.
    atlas.extend([name,'  rotate: false',f'  xy: {x}, {y}',f'  size: {w}, {h}',f'  orig: {w}, {h}','  offset: 0, 0','  index: -1'])
    pixi[name]={'frame':{'x':x,'y':y,'w':w,'h':h},'rotated':False,'trimmed':False,'sourceSize':{'w':w,'h':h},'spriteSourceSize':{'x':0,'y':0,'w':w,'h':h}}
    x+=w+8;rowh=max(rowh,h)
save_png(out/'vorax-parts.png',page,optimize=True);write(out/'vorax.atlas','\n'.join(atlas)+'\n')
dump(out/'vorax-parts.json',{'frames':pixi,'meta':{'image':'vorax-parts.png','size':{'w':2048,'h':2048},'scale':'1','format':'RGBA8888'}})

bones=[];world={};angles={}
def bone(name,parent=None,position=(0,0),angle=0,length=0,transform=None):
    px,py=world.get(parent,(0,0));pa=angles.get(parent,0);a=math.radians(pa);dx=position[0]-px;dy=position[1]-py
    b={'name':name}
    if parent:b.update(parent=parent,x=round(dx*math.cos(a)+dy*math.sin(a),6),y=round(-dx*math.sin(a)+dy*math.cos(a),6),rotation=round(angle-pa,6))
    if length:b['length']=length
    if transform:b['inherit']=transform;b['rotation']=angle
    bones.append(b);world[name]=position;angles[name]=angle
    return len(bones)-1
bone('root');bone('aim','root',(140,600))
lower=(0,100);joint=(30,340);hinge=(140,600)
lowAngle=math.degrees(math.atan2(joint[1]-lower[1],joint[0]-lower[0]));upperAngle=math.degrees(math.atan2(hinge[1]-joint[1],hinge[0]-joint[0]))
bone('stem_lower','root',lower,lowAngle,math.dist(lower,joint));bone('stem_upper','stem_lower',joint,upperAngle,math.dist(joint,hinge))
bone('head','stem_upper',hinge,0,transform='noRotationOrReflection')
bone('mouth_contact','head',(-258,620))
bone('jaw_upper','head',hinge);bone('jaw_lower','head',hinge)
bone('tongue_base','jaw_lower',(-10,465));bone('tongue_tip','tongue_base',(-190,447))
bone('leaf_left_root','stem_lower',(-20,260));bone('leaf_left_mid','leaf_left_root',(-185,370));bone('leaf_left_tip','leaf_left_mid',(-265,265))
bone('leaf_right_root','stem_lower',(50,275));bone('leaf_right_mid','leaf_right_root',(210,420));bone('leaf_right_tip','leaf_right_mid',(290,285))
bone('tendril_root','head',(155,795));bone('tendril_mid','tendril_root',(340,855));bone('tendril_tip','tendril_mid',(310,715))
bone('eye_left','head',(-97,636));bone('eye_right','head',(14,634))
bone('iris_left','eye_left',(-96,626));bone('iris_right','eye_right',(13,625))
bone('brow_left','eye_left',(-95,654));bone('brow_right','eye_right',(15,654))
bone('saliva_big_root','jaw_lower',(-140,434));bone('saliva_big_tip','saliva_big_root',(-140,330))
bone('saliva_small_root','jaw_lower',(-2,444));bone('saliva_small_tip','saliva_small_root',(-2,410))
bone('roots','root',(0,60))
indices={b['name']:i for i,b in enumerate(bones)}
attachments={};slots=[];placements={}
def region(name,b,rect,alpha=1):
    x,y,w,h=rect;bx,by=world[b];theta=math.radians(angles[b]);dx=x+w/2-bx;dy=y+h/2-by
    a={'type':'region','path':name,'x':round(dx*math.cos(theta)+dy*math.sin(theta),6),'y':round(-dx*math.sin(theta)+dy*math.cos(theta),6),'rotation':-angles[b],'width':w,'height':h}
    slot={'name':name,'bone':b,'attachment':name}
    if alpha==0:slot['color']='ffffff00'
    slots.append(slot);attachments[name]={name:a};placements[name]={'bone':b,'rect':rect,'mesh':False}
def mesh(name,b,rect,chain,axis='y',reverse=False):
    x,y,w,h=rect
    def weights(lx,ly):
        gx=x+w/2+lx;gy=y+h/2+ly
        if name=='stem':q=max(0,min(1,(gy-240)/320));mixes=[('stem_lower',1-q),('stem_upper',q)]
        elif axis=='x':
            q=max(0,min(1,(gx-x)/w));q=1-q if reverse else q
            mixes=[(chain[0],max(0,1-2*q)),(chain[1],1-abs(2*q-1)),(chain[-1],max(0,2*q-1))]
        else:
            q=max(0,min(1,(gy-y)/h));q=1-q if reverse else q
            mixes=[(chain[0],max(0,1-2*q)),(chain[1],1-abs(2*q-1)),(chain[-1],max(0,2*q-1))]
        result=[]
        for bone,wgt in mixes:
            if wgt<.00001:continue
            bx,by=world[bone];a=math.radians(angles[bone]);dx=gx-bx;dy=gy-by
            result.append((indices[bone],dx*math.cos(a)+dy*math.sin(a),-dx*math.sin(a)+dy*math.cos(a),wgt))
        return result
    a=mesh_grid(w,h,8,12 if name=='stem'else 8,weights);a['path']=name
    slots.append({'name':name,'bone':b,'attachment':name});attachments[name]={name:a};placements[name]={'bone':b,'rect':rect,'mesh':True,'weightedChain':chain}
mesh('stem','root',[-92,50,282,540],['stem_lower','stem_upper'])
mesh('leaf_left','root',[-310,207,290,234],['leaf_left_root','leaf_left_mid','leaf_left_tip'],'x',True)
mesh('leaf_right','root',[50,220,300,274],['leaf_right_root','leaf_right_mid','leaf_right_tip'],'x')
mesh('tendril','root',[140,695,220,245],['tendril_root','tendril_mid','tendril_tip'],'y',True)
clipVertices=[]
for name,gx,gy in [('jaw_upper',-265,690),('jaw_upper',170,745),('jaw_lower',170,485),('jaw_lower',-230,515)]:
    bx,by=world[name];a=math.radians(angles[name]);dx=gx-bx;dy=gy-by
    clipVertices.extend([1,indices[name],dx*math.cos(a)+dy*math.sin(a),-dx*math.sin(a)+dy*math.cos(a),1])
slots.append({'name':'mouth_clip','bone':'head','attachment':'mouth_clip'})
attachments['mouth_clip']={'mouth_clip':{'type':'clipping','end':'lid_right','vertexCount':4,'vertices':clipVertices}}
region('mouth_back','head',[-245,505,420,232])
mesh('tongue','root',[-230,395,290,203],['tongue_base','tongue_tip','tongue_tip'],'x',True)
region('eye_left','eye_left',[-150,610,105,52]);region('eye_right','eye_right',[-38,610,105,50])
region('iris_left','iris_left',[-102,617,12,18]);region('iris_right','iris_right',[7,616,12,18])
region('brow_left','brow_left',[-147,632,110,45]);region('brow_right','brow_right',[-36,632,112,45])
region('lid_left','eye_left',[-153,607,111,64],0);region('lid_right','eye_right',[-41,606,111,65],0)
region('teeth_upper','jaw_upper',[-295,630,455,142]);region('teeth_lower','jaw_lower',[-230,485,415,119])
region('jaw_lower','jaw_lower',[-250,440,430,358]);region('jaw_upper','jaw_upper',[-305,680,525,235])
mesh('saliva_big','root',[-192,308,110,171],['saliva_big_root','saliva_big_tip','saliva_big_tip'],'y',True)
mesh('saliva_small','root',[-14,395,25,67],['saliva_small_root','saliva_small_tip','saliva_small_tip'],'y',True)
region('roots','roots',[-235,-20,470,180])

def loop_body(L,amplitude=1):
    result={}
    settings={'stem_lower':(.7,0),'stem_upper':(-1.1,.4),'head':(.7,.8),
              'jaw_upper':(-.6,.3),'jaw_lower':(.9,.4),'tongue_tip':(1.6,1),
              'leaf_left_root':(1.6,.4),'leaf_left_mid':(2.2,.9),'leaf_left_tip':(3,1.3),
              'leaf_right_root':(-1.5,.8),'leaf_right_mid':(-2,.3),'leaf_right_tip':(-2.8,1.1),
              'tendril_root':(.8,.4),'tendril_mid':(1.8,.9),'tendril_tip':(2.6,1.3),
              'saliva_big_tip':(1.4,.5),'saliva_small_tip':(-1.5,.9)}
    for b,(a,p)in settings.items():result[b]={'rotate':timeline(L,{'value':lambda t,a=a,p=p:wave(t,L,a*amplitude,p)},32)}
    return result
def blink_slots(L,at=2.7,length=.26,closed=False):
    if closed:
        keys=[(0,1),(L,1)]
    else:keys=[(0,0),(at,0),(at+length*.37,1),(at+length*.55,1),(at+length,0),(L,0)]
    slots={}
    for name in ['lid_left','lid_right']:
        slots[name]={'rgba':[{'time':t,'color':'ffffff'+f'{round(255*v):02x}'}for t,v in keys]}
    for name in ['eye_left','eye_right','iris_left','iris_right']:
        slots[name]={'rgba':[{'time':t,'color':'ffffff'+f'{round(255*(1-v)):02x}'}for t,v in keys]}
    return slots
animations={'idle':{'bones':loop_body(6)},'blink_loop':{'slots':blink_slots(6)},
    'blink':{'slots':blink_slots(.28,0,.26)},
    'look_loop':{'bones':{b:{'translate':timeline(6,{'x':lambda t:wave(t,6,3), 'y':lambda t:wave(t,6,-1)},32)}for b in ['iris_left','iris_right']}},
    'restless_loop':{'bones':loop_body(3.6,1.7)},
    'sleep_loop':{'bones':loop_body(6,.6),'slots':blink_slots(6,closed=True)},
    'anticipation_loop':{'bones':loop_body(2.4,1.4)},
    'celebrate_loop':{'bones':loop_body(3,2.2)}}
ikkeys=points([(0,0,0),(.3,.2,0),(.55,.9,0),(.72,1,0),(.86,.95,0),(1.2,.45,0),(1.55,0,0),(1.8,0,0)],['mix','softness'])
for key in ikkeys:key.update(bendPositive=False,stretch=True,compress=False)
attack={'bones':{},'ik':{'head_aim':ikkeys},
    'events':[{'time':.3,'name':'attack_start'},{'time':.72,'name':'attack_peak'},{'time':.95,'name':'gulp'},{'time':1.55,'name':'return_to_idle'}]}
attack['bones']['jaw_upper']={'rotate':points([(0,0),(.3,-7),(.55,-11),(.72,8),(.83,6),(1.05,-3),(1.55,0),(1.8,0)],['value'])}
attack['bones']['jaw_lower']={'rotate':points([(0,0),(.3,8),(.55,14),(.72,-14),(.83,-11),(1.05,3),(1.55,0),(1.8,0)],['value'])}
attack['bones']['head']={'rotate':points([(0,0),(.3,3),(.55,-2),(.72,0),(.95,1),(1.55,0),(1.8,0)],['value'])}
attack['bones']['tongue_tip']={'rotate':points([(0,0),(.3,-7),(.55,-12),(.72,6),(1.1,2),(1.55,0),(1.8,0)],['value'])}
for b,sign in [('leaf_left_tip',1),('leaf_right_tip',-1),('tendril_tip',-1),('saliva_big_tip',1)]:
    attack['bones'][b]={'rotate':points([(0,0),(.4,sign*5),(.72,-sign*7),(1.1,sign*3),(1.55,0),(1.8,0)],['value'])}
animations['attack']=attack;animations['vorax_attack']=attack;animations['vorax_idle']=animations['idle']
animations['wake']={'bones':{'head':{'rotate':points([(0,0),(.25,-4),(.5,2),(.75,0)],['value'])},'jaw_upper':{'rotate':points([(0,0),(.28,-6),(.75,0)],['value'])}},'events':[{'time':.28,'name':'wake_peak'},{'time':.75,'name':'settled'}]}
animations['gulp']={'bones':{'jaw_lower':{'rotate':points([(0,0),(.18,-5),(.38,2),(.65,0)],['value'])},'tongue_tip':{'rotate':points([(0,0),(.18,8),(.65,0)],['value'])}},'events':[{'time':.2,'name':'gulp'},{'time':.65,'name':'settled'}]}
animations['settle']={'bones':{'head':{'rotate':points([(0,0),(.18,1.5),(.6,0)],['value'])}},'events':[{'time':.6,'name':'settled'}]}
rig={'skeleton':{'spine':'4.2.120','x':-355,'y':-25,'width':750,'height':995,'fps':60,'images':'./parts/'},'bones':bones,
     'slots':slots,'ik':[{'name':'head_aim','order':0,'bones':['stem_lower','stem_upper'],'target':'aim','mix':0,'bendPositive':False,'stretch':True,'uniform':True,'softness':0}],
     'skins':[{'name':'default','attachments':attachments}],
     'events':{k:{}for k in ['attack_start','attack_peak','gulp','return_to_idle','wake_peak','settled']},'animations':animations}
dump(out/'vorax.json',rig)
dump(PACK/'metadata/vorax-rig.json',{'version':2,'spine':'4.2','bones':len(bones),'parts':sources,'placements':placements,'groundOrigin':[0,0],
    'headHingeSetup':[140,600],'mouthContactLocal':[-398,20],'mouthContactAtPeak':[-258,620],'contactBone':'mouth_contact',
    'aim':{'bone':'aim','ik':'head_aim','stemOrigin':[0,100],'maxReach':round(math.dist(lower,joint)+math.dist(joint,hinge),4),'contactHeadRotation':0,'clampScale':1,
           'note':'Convert the supplied cell to skeleton-local y-up coordinates. Hinge = contact - mouthContactLocal. The helper clamps reach and returns the actual reachable contact; outside reach, reposition the host or use target feedback.'},
    'loops':{'idle':6,'blink_loop':6,'look_loop':6,'restless_loop':3.6,'sleep_loop':6,'anticipation_loop':2.4,'celebrate_loop':3},
    'oneShots':{'attack':1.8,'wake':.75,'blink':.28,'gulp':.65,'settle':.6},
    'events':{'attack_start':.3,'attack_peak':.72,'gulp':.95,'return_to_idle':1.55},
    'artProvenance':'Hidden surfaces reconstructed with built-in image generation; exported parts are unpainted crops. The design is a faithful reconstruction, not pixel-identical to the original.',
    'scope':'Independent jaws, teeth, sclera, pupils, brows, closed lids, tongue, two arm leaves, top tendril and two saliva strands. Weighted articulated stem with two-bone IK, mouth contact socket and weighted mouth-interior clipping.'})
print('Vorax:',len(bones),'bones,',len(slots),'parts,',len(animations),'animation clips')
