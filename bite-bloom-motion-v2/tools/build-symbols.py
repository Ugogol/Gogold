from common import *
import shutil
base=PACK/'source/original-symbols'
ids=json.loads((base/'symbol-map.json').read_text())['visualIds']
out=RT/'spine/symbols';out.mkdir(parents=True,exist_ok=True)
shutil.copy2(base/'symbols.png',out/'symbols.png')
write(out/'symbols.atlas',(base/'symbols.atlas').read_text())
bones=[{'name':'root'},{'name':'symbol','parent':'root'},
       {'name':'center','parent':'symbol'},{'name':'left','parent':'symbol','x':-50},
       {'name':'right','parent':'symbol','x':50},{'name':'top','parent':'symbol','y':50},
       {'name':'bottom','parent':'symbol','y':-50}]
centers={1:(0,0),2:(0,0),3:(-50,0),4:(50,0),5:(0,50),6:(0,-50)}
skins=[];styles={};animations={}
framed=set(ids[8:])
for idx,id in enumerate(ids):
    def weights(x,y):
        radius=math.hypot(x,y)/192
        gate=max(0,min(1,(.79-radius)/.24)) if id in framed else .9
        if id=='wild' and y<-45:gate=0
        influence=.72*gate
        raw={2:1.7,3:max(0,-x/110),4:max(0,x/110),5:max(0,y/110),6:max(0,-y/110)}
        total=sum(raw.values());parts=[(1,x,y,1-influence)]
        for bone,value in raw.items():
            w=influence*value/total
            if w>.00001:
                bx,by=centers[bone];parts.append((bone,x-bx,y-by,w))
        return parts
    a=mesh_grid(384,384,10,10,weights);a['path']=id
    skins.append({'name':id,'attachments':{'symbol':{'symbol':a}}})
    L=[3.8,4.6,3.4,4.8,4.4,3.6,4.0,4.8,4.8,3.2,4.6,4.0,4.8,5.2,4.2,3.4,4.8][idx]
    amp=1.3 if id in framed else 2.0
    transforms={}
    transforms['symbol']={'rotate':timeline(L,{'value':lambda t:wave(t,L,.35 if id in framed else .8)},24)}
    transforms['center']={'scale':timeline(L,{'x':lambda t:1+wave(t,L,-.012), 'y':lambda t:1+wave(t,L,-.008)},24),
                          'translate':timeline(L,{'x':lambda t:0,'y':lambda t:wave(t,L,-amp)},24)}
    for side,sign in [('left',1),('right',-1)]:
        wing=id in ['moth','firefly'];freq=6 if wing else 1
        degree=5.2 if wing else 1.5
        transforms[side]={'rotate':timeline(L,{'value':lambda t,s=sign,f=freq,d=degree:wave(t,L/f,s*d)},48 if wing else 24)}
    transforms['top']={'rotate':timeline(L,{'value':lambda t:wave(t,L,1.4,.55)},24)}
    transforms['bottom']={'rotate':timeline(L,{'value':lambda t:wave(t,L,-.9,.8)},24)}
    if id=='drop':
        transforms['center']['scale']=timeline(L,{'x':lambda t:1+wave(t,L,-.023),'y':lambda t:1+wave(t,L,.015)},24)
    if id=='heart':
        transforms['center']['scale']=timeline(L,{'x':lambda t:1+wave(t,L/2,-.015),'y':lambda t:1+wave(t,L/2,-.015)},32)
    animations['idle_'+id]={'bones':transforms}
    styles[id]={'skin':id,'idle':'idle_'+id,'durationSeconds':L,'loop':True,
                'framedOuterRingHeld':id in framed,'method':'Weighted interior mesh; original artwork retained; C1 periodic Bezier curves.'}
animations['idle']=animations['idle_seed']
animations['land']={'bones':{'symbol':{'scale':points([(0,1,1),(.075,1.13,.87),(.20,.97,1.04),(.4,1,1)],['x','y']),
    'translate':points([(0,0,0),(.075,0,-6),(.20,0,8),(.4,0,0)],['x','y'])}},'events':[{'time':0,'name':'contact'},{'time':.4,'name':'settled'}]}
animations['win']={'bones':{'symbol':{'scale':points([(0,1,1),(.16,1.10,1.10),(.32,1.025,1.025),(.55,1,1)],['x','y']),
    'rotate':points([(0,0),(.10,-2),(.23,2),(.55,0)],['value'])}},'events':[{'time':.16,'name':'win_peak'}]}
animations['win_loop']={'bones':{'symbol':{'scale':timeline(2,{'x':lambda t:1+wave(t,2,-.026),'y':lambda t:1+wave(t,2,-.026)},24)}}}
animations['hover']={'bones':{'symbol':{'scale':timeline(2.4,{'x':lambda t:1+wave(t,2.4,-.018),'y':lambda t:1+wave(t,2.4,-.018)},24)}}}
animations['appear']={'bones':{'symbol':{'scale':points([(0,.22,.22),(.24,1.10,1.10),(.45,1,1)],['x','y'])}},
    'slots':{'symbol':{'rgba':[{'time':0,'color':'ffffff00'},{'time':.1,'color':'ffffffff'}]}},'events':[{'time':.45,'name':'settled'}]}
animations['clear']={'bones':{'symbol':{'scale':points([(0,1,1),(.09,1.06,1.06),(.34,.05,.05)],['x','y'])}},
    'slots':{'symbol':{'rgba':[{'time':0,'color':'ffffffff'},{'time':.09,'color':'ffffffff'},{'time':.34,'color':'ffffff00'}]}},'events':[{'time':.34,'name':'cleared'}]}
animations['anticipation']={'bones':{'symbol':{'scale':timeline(1.8,{'x':lambda t:1+wave(t,1.8,-.012),'y':lambda t:1+wave(t,1.8,-.012)},24)}}}
rig={'skeleton':{'spine':'4.2.120','x':-192,'y':-192,'width':384,'height':384,'fps':60,'images':'./'},
     'bones':bones,'slots':[{'name':'symbol','bone':'symbol','attachment':'symbol'}],
     'skins':[{'name':'default','attachments':skins[0]['attachments']}]+skins,
     'events':{k:{}for k in ['contact','settled','win_peak','cleared']},'animations':animations}
dump(out/'symbols.json',rig)
dump(PACK/'metadata/symbol-motion.json',{'version':2,'skins':styles,'commonAnimations':{'land':.4,'win':.55,'win_loop':2,'hover':2.4,'appear':.45,'clear':.34,'anticipation':1.8},'logicalCanvas':384,
    'drawnNumbers':'Wild letters remain stationary in idle; live multipliers are separate text.',
    'loopPolicy':'Use idle_<skin>, win_loop, hover or anticipation with loop=true. Clear is a terminal one-shot.'})
print('17 original-symbol weighted idle loops and 7 shared presentation animations exported')
