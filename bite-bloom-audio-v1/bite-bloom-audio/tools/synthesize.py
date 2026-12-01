"""Original Bite Bloom score and stylised foley, generated without external samples."""
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
import wave, io, json, hashlib, subprocess, os, math
from concurrent.futures import ThreadPoolExecutor

ROOT=Path(__file__).resolve().parents[1];PACK=ROOT/'pack';SR=48000
for d in ['masters','runtime/sfx','runtime/loops','runtime/sprite','metadata','integration','listen']:(PACK/d).mkdir(parents=True,exist_ok=True)
def atomic(p,b):
    p.parent.mkdir(parents=True,exist_ok=True)
    with open(p,'wb')as f:f.write(b);f.flush();os.fsync(f.fileno())
def dump(p,data):atomic(p,(json.dumps(data,ensure_ascii=False,indent=2)+'\n').encode())
def clock(d):return np.arange(round(d*SR))/SR
def fit(x,n):return np.pad(x,(0,max(0,n-len(x))))[:n]
def envelope(n,attack=.005,release=.03):
    e=np.ones(n);a=min(round(attack*SR),n//3);r=min(round(release*SR),n//3)
    if a:e[:a]=np.sin(np.linspace(0,np.pi/2,a))**2
    if r:e[-r:]=np.cos(np.linspace(0,np.pi/2,r))**2
    return e
def freq(m):return 440*2**((m-69)/12)
def pluck(note,d=.5,kind='wood',velocity=1):
    t=clock(d);f=freq(note);x=np.zeros(len(t))
    partials={'wood':[(1,1,1),(2.01,.23,.55),(3.97,.15,.35),(6.3,.07,.2)],
              'petal':[(1,1,1),(2,.24,.7),(3,.10,.48),(4,.05,.4)],
              'glass':[(1,1,1),(2.76,.19,.6),(5.4,.08,.32)],
              'bass':[(1,1,1),(2,.13,.6),(3,.04,.4)]}[kind]
    for ratio,amp,decay in partials:
        x+=amp*np.sin(2*np.pi*f*ratio*t)*np.exp(-t/(d*.31*decay))
    return x*envelope(len(x),.003,.04)*velocity
def noise(d,rng,lo=250,hi=2500):
    x=rng.normal(size=round(d*SR));s=butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos')
    x=sosfilt(s,x);return x/(np.std(x)+1e-9)
def chirp(d,f0,f1,decay=.08):
    t=clock(d);f=f1+(f0-f1)*np.exp(-t/decay);phase=2*np.pi*np.cumsum(f)/SR
    return np.sin(phase)*np.exp(-t/(d*.3))*envelope(len(t),.002,.02)
def bubble(d,rng,depth=1):
    t=clock(d);x=chirp(d,rng.uniform(480,730)*depth,rng.uniform(85,170)*depth,.02)
    x+=.16*noise(d,rng,200,2100)*np.exp(-t/.033)
    return x*envelope(len(t),.003,.04)
def whoosh(d,rng,up=True):
    t=clock(d);e=np.sin(np.pi*np.linspace(0,1,len(t)))**1.7
    n=noise(d,rng,180,2400)*(1+.25*np.sin(2*np.pi*(7*t+9*t*t)))
    f=120+(280 if up else 170)*((t/d) if up else (1-t/d))
    phase=2*np.pi*np.cumsum(f)/SR
    return (n*.18+np.sin(phase)*.11)*e
def seed(d,rng,weight=1):
    t=clock(d);x=.9*chirp(d,230*weight,85*weight,.018)
    x+=.25*noise(d,rng,550,2400)*np.exp(-t/.013)
    x+=.10*np.sin(2*np.pi*480*weight*t)*np.exp(-t/.06)
    return x*envelope(len(t),.002,.015)
def rustle(d,rng,intensity=1):
    t=clock(d);mod=(.3+.7*np.sin(2*np.pi*(11*t+4*t*t))**2)
    return noise(d,rng,400,3500)*np.sin(np.pi*np.linspace(0,1,len(t)))**2*mod*.18*intensity
def voice(d,rng,mood):
    t=clock(d);base={'sleep':74,'wake':108,'rage':155,'gulp':88,'settle':90}[mood]
    pitch=base*(1+.09*np.sin(2*np.pi*5.1*t))
    if mood=='wake':pitch*=1+.5*np.sin(np.pi*t/d)
    if mood=='rage':pitch*=1+.35*np.sin(np.pi*t/d)**.4
    if mood=='gulp':pitch*=1+.23*np.sin(2*np.pi*3.4*t)
    phase=2*np.pi*np.cumsum(pitch)/SR;x=np.zeros(len(t))
    formants={'sleep':[240,670],'wake':[470,1050],'rage':[550,1300],'gulp':[340,790],'settle':[290,680]}[mood]
    for k in range(1,18):
        amp=.15/k+sum(.5*np.exp(-((base*k-f)/230)**2)for f in formants)
        x+=amp*np.sin(k*phase+rng.uniform(0,.2))
    breath=noise(d,rng,180,1400)
    if mood=='sleep':e=np.sin(np.pi*t/d)**2*(.35+.65*np.sin(2*np.pi*2.2*t)**2)
    else:e=np.sin(np.pi*t/d)**1.3
    return np.tanh(x*.32)*e+breath*.028*e
def notes(sequence,step=.12,kind='wood',tail=.55):
    n=round((step*(len(sequence)-1)+tail)*SR);x=np.zeros(n)
    for i,m in enumerate(sequence):
        a=round(i*step*SR);p=pluck(m,tail,kind);x[a:a+len(p)]+=(.78+.07*(i%3))*p
    return x
def mix(*parts):
    n=max(len(x)for x in parts);return sum((fit(x,n)for x in parts),np.zeros(n))
def delayed(x,seconds):return np.pad(x,(round(seconds*SR),0))
def room(x,loop=False):
    stereo=x.ndim==2;n=len(x)
    if not loop:x=np.pad(x,((0,round(.18*SR)),(0,0))if stereo else (0,round(.18*SR)))
    out=x.copy()
    for delay,gain in [(.031,.11),(.073,.075),(.131,.042)]:
        shift=round(delay*SR)
        y=np.roll(x,shift,axis=0)
        if not loop:y[:shift]=0
        if stereo:y=y[:,::-1]
        out+=y*gain
    return out

# ID, group, French label, synthesis recipe, number of variants, playback gain, priority.
SPECS=[
 ('ui_hover','Interface','Survol feuille','hover',2,.40,1),
 ('ui_click','Interface','Clic graine','click',3,.57,3),
 ('ui_toggle','Interface','Réglage / son / auto','toggle',1,.45,2),
 ('ui_open','Interface','Ouverture panneau','open',1,.52,2),
 ('ui_close','Interface','Fermeture panneau','close',1,.45,2),
 ('ui_confirm','Interface','Confirmation','confirm',1,.59,4),
 ('ui_cancel','Interface','Annulation','cancel',1,.42,2),
 ('ui_error','Interface','Action indisponible / erreur','error',1,.42,4),
 ('ui_bet_step','Interface','Changement de mise','bet',2,.45,2),
 ('ui_autoplay','Interface','Autoplay activé','toggle',1,.43,2),
 ('ui_replay','Interface','Départ replay','open',1,.42,2),
 ('spin_start','Grille','Départ spin','spinstart',3,.62,5),
 ('spin_stop','Grille','Arrêt colonne / groupe','seed',3,.52,4),
 ('spin_finish','Grille','Grille stabilisée','settle',1,.45,4),
 ('no_win','Grille','Fin sans gain · neutre','neutral',1,.26,1),
 ('symbol_fall','Grille','Chute de symboles','fall',3,.35,2),
 ('land_seed','Grille','Atterrissage graine / baies / coque','seed',3,.48,3),
 ('land_petal','Grille','Atterrissage feuille / fleur','petal',3,.45,3),
 ('land_sap','Grille','Atterrissage goutte / cosse','sap',3,.46,3),
 ('land_insect','Grille','Atterrissage papillon / insecte','insect',3,.43,3),
 ('land_premium','Grille','Atterrissage précieux','premium',3,.49,3),
 ('land_combius','Grille','Atterrissage Combius','combius',3,.48,3),
 ('cluster_win','Grille','Cluster gagnant','cluster',3,.59,6),
 ('symbol_clear','Grille','Dissolution en pollen','clear',3,.48,4),
 ('cascade_swoosh','Grille','Cascade de graines','cascade',3,.46,4),
 ('cascade_settle','Grille','Fin de cascade','settle',2,.47,4),
 ('wild_appear','Wild & multiplicateurs','Apparition Wild','wild',3,.59,6),
 ('wild_hop','Wild & multiplicateurs','Petit saut Wild','hop',3,.43,3),
 ('multiplier_place','Wild & multiplicateurs','Pose multiplicateur','sap',2,.52,5),
 ('multiplier_up','Wild & multiplicateurs','Multiplicateur augmente','up',3,.58,6),
 ('multiplier_reset','Wild & multiplicateurs','Multiplicateur remis à zéro','reset',1,.37,3),
 ('bud_open','Bourgeons & bonus','Bourgeon qui s’ouvre','bud',3,.47,4),
 ('charge_1','Bourgeons & bonus','Charge 1 / 4','charge1',1,.47,5),
 ('charge_2','Bourgeons & bonus','Charge 2 / 4','charge2',1,.48,5),
 ('charge_3','Bourgeons & bonus','Charge 3 / 4','charge3',1,.49,5),
 ('charge_4','Bourgeons & bonus','Charge 4 / 4','charge4',1,.56,6),
 ('charge_reset','Bourgeons & bonus','Retour des bourgeons fermés','reset',1,.35,3),
 ('bloom_ready','Bourgeons & bonus','Quatre fleurs prêtes','ready',1,.58,7),
 ('bonus_entry','Bourgeons & bonus','Entrée en free spins','bonus',1,.70,9),
 ('bonus_spin','Bourgeons & bonus','Spin gratuit','bonusspin',1,.51,4),
 ('bonus_retrigger','Bourgeons & bonus','Tours supplémentaires','retrigger',1,.67,8),
 ('bonus_exit','Bourgeons & bonus','Retour au jardin base','exit',1,.51,5),
 ('bonus_total','Bourgeons & bonus','Total free spins','total',1,.69,8),
 ('win_small','Gains','Petit gain','small',1,.56,6),
 ('win_medium','Gains','Gain moyen','medium',1,.61,7),
 ('win_big','Gains','Big win','big',1,.72,9),
 ('win_epic','Gains','Epic win','epic',1,.74,10),
 ('win_max','Gains','Max win','max',1,.76,10),
 ('win_count_finish','Gains','Fin du décompte','countend',1,.48,5),
 ('rage_start','Pouvoirs Combius','Combius prend son élan','ragestart',1,.51,5),
 ('rage_voice','Pouvoirs Combius','Petit cri râleur','ragevoice',2,.49,6),
 ('rage_impact','Pouvoirs Combius','Impact Rage','impact',3,.66,8),
 ('root_grow','Pouvoirs Combius','Racines qui poussent','root',3,.51,5),
 ('root_convert','Pouvoirs Combius','Conversion par racine','convert',3,.54,6),
 ('root_end','Pouvoirs Combius','Racine stabilisée','rootend',1,.46,4),
 ('split_start','Pouvoirs Combius','Chapeau qui se sépare','split',1,.54,5),
 ('split_pop','Pouvoirs Combius','Une copie apparaît','splitpop',3,.47,5),
 ('split_end','Pouvoirs Combius','Fin de séparation','splitend',1,.48,5),
 ('combius_idle','Personnages','Combius somnole','sleep',2,.25,1),
 ('vorax_idle','Personnages','Vorax respire doucement','sleep',2,.24,1),
 ('vorax_wake','Personnages','Vorax se réveille','wake',2,.45,4),
 ('vorax_inhale','Personnages','Vorax prépare sa morsure','inhale',1,.43,5),
 ('vorax_lunge','Personnages','Vorax s’élance','lunge',3,.53,6),
 ('vorax_bite','Personnages','Morsure végétale','bite',3,.63,8),
 ('vorax_gulp','Personnages','Vorax avale la sève','gulp',2,.42,4),
 ('vorax_settle','Personnages','Vorax se repose','rest',1,.32,2),
 ('vorax_multiplier','Personnages','Médaillon de Vorax','up',1,.56,6)
]

def make_effect(recipe,variant,rng):
    shift=rng.uniform(-.4,.4);n=62+shift
    if recipe=='hover':return mix(pluck(81+shift,.16,'petal')*.4,rustle(.12,rng)*.25)
    if recipe in ['click','bet','toggle']:return mix(seed(.11,rng,1.8)*.6,pluck(n+(7 if recipe=='toggle' else 0),.22)*.6)
    if recipe in ['open','close']:return mix(whoosh(.32,rng,recipe=='open'),delayed(pluck(69 if recipe=='open' else 62,.36,'petal')*.3,.06))
    if recipe=='confirm':return notes([62,69,74],.07,'petal',.32)
    if recipe=='cancel':return notes([67,62],.055,'wood',.24)*.7
    if recipe=='error':return mix(notes([63,60],.09,'wood',.24),bubble(.15,rng,.7)*.15)
    if recipe=='spinstart':return mix(whoosh(.45,rng),seed(.14,rng)*.5,delayed(bubble(.23,rng)*.35,.06))
    if recipe=='seed':return mix(seed(.21,rng,rng.uniform(.9,1.3)),pluck(n,.29)*.18)
    if recipe=='settle':return mix(seed(.19,rng,.7)*.65,delayed(pluck(62+shift,.34,'wood')*.3,.04))
    if recipe=='neutral':return seed(.18,rng,.7)*.55
    if recipe=='fall':return whoosh(.34,rng,False)*.8
    if recipe=='petal':return mix(rustle(.22,rng)*.8,pluck(74+shift,.32,'petal')*.65)
    if recipe=='sap':return mix(bubble(.22,rng),delayed(bubble(.12,rng,1.6)*.3,.055))
    if recipe=='insect':return mix(rustle(.19,rng),pluck(81+shift,.26,'glass')*.35,seed(.07,rng,2)*.25)
    if recipe=='premium':return mix(pluck(74+shift,.47,'glass')*.6,seed(.12,rng)*.36,rustle(.18,rng)*.2)
    if recipe=='combius':return mix(seed(.24,rng,.65),bubble(.18,rng,.8)*.35,pluck(62+shift,.28)*.2)
    if recipe=='cluster':return mix(notes([74,77,81],.055,'petal',.48),rustle(.24,rng)*.35)
    if recipe=='clear':return mix(rustle(.40,rng)*1.3,bubble(.15,rng)*.65,delayed(pluck(86+shift,.27,'glass')*.2,.08))
    if recipe=='cascade':return mix(whoosh(.60,rng,False)*1.4,delayed(seed(.18,rng)*.4,.2),delayed(bubble(.22,rng,.8)*.25,.35))
    if recipe=='wild':return mix(notes([62,69,74,77],.065,'wood',.48),bubble(.31,rng)*.4)
    if recipe=='hop':return mix(chirp(.24,140,480,.03),delayed(seed(.13,rng,.8)*.5,.17))
    if recipe=='up':return mix(notes([74,77,81,86],.07,'petal',.4),bubble(.25,rng)*.25)
    if recipe=='reset':return mix(whoosh(.27,rng,False)*.6,notes([69,62],.06,'petal',.23)*.5)
    if recipe=='bud':return mix(bubble(.23,rng,1.2)*.6,rustle(.28,rng),delayed(pluck(79+shift,.35,'petal')*.35,.08))
    if recipe.startswith('charge'):
        m=[74,77,81,86][int(recipe[-1])-1];return mix(pluck(m,.52,'petal'),bubble(.20,rng)*.3)
    if recipe=='ready':return mix(notes([74,77,81,86],.085,'petal',.7),rustle(.7,rng)*.3)
    if recipe=='bonus':return mix(notes([62,65,69,74,76,79,81,86],.15,'petal',1.0),whoosh(1.5,rng)*.9)
    if recipe=='bonusspin':return mix(whoosh(.38,rng),notes([74,81],.045,'petal',.3)*.55)
    if recipe=='retrigger':return mix(notes([74,77,81,86,88,86],.13,'petal',.85),bubble(.3,rng)*.4)
    if recipe=='exit':return notes([81,79,77,74,69,62],.14,'petal',.75)
    if recipe=='total':return notes([62,69,74,77,81,86],.17,'wood',1.15)
    if recipe=='small':return notes([74,81],.08,'petal',.5)
    if recipe=='medium':return notes([74,77,81,86],.1,'petal',.65)
    if recipe=='big':return mix(notes([62,65,69,74,77,81,86],.17,'wood',1),delayed(notes([69,74,81],.16,'petal',.65)*.35,.27))
    if recipe=='epic':return mix(notes([62,69,74,76,77,81,86,89,93,86],.22,'petal',1.25),notes([50,57,62],.35,'bass',1.2)*.45,whoosh(1.7,rng)*.4)
    if recipe=='max':return mix(notes([50,57,62,65,69,74,77,81,86,89,93,98,93,86],.25,'petal',1.7),notes([38,50,57,62],.8,'bass',1.7)*.7,delayed(whoosh(2.5,rng)*.4,.5))
    if recipe=='countend':return notes([81,86],.055,'wood',.43)
    if recipe=='ragestart':return mix(chirp(.45,110,210,.08),rustle(.45,rng),seed(.12,rng,.6)*.3)
    if recipe=='ragevoice':return voice(.7,rng,'rage')
    if recipe=='impact':return mix(seed(.5,rng,.5),rustle(.44,rng)*1.8,delayed(bubble(.24,rng,.75)*.5,.04))
    if recipe=='root':return mix(rustle(.95,rng)*1.5,whoosh(.85,rng)*.55,delayed(chirp(.4,160,75,.16)*.18,.4))
    if recipe=='convert':return mix(bubble(.28,rng),pluck(77+shift,.35,'petal')*.48,rustle(.26,rng)*.5)
    if recipe=='rootend':return mix(seed(.2,rng,.7)*.4,notes([69,74],.07,'petal',.42)*.55)
    if recipe=='split':return mix(chirp(.45,190,520,.07),bubble(.33,rng)*.55,rustle(.34,rng)*.45)
    if recipe=='splitpop':return mix(bubble(.2,rng,1.25),pluck(74+shift,.3)*.45)
    if recipe=='splitend':return notes([74,81,86],.06,'petal',.45)
    if recipe=='sleep':return voice(.95,rng,'sleep')
    if recipe=='wake':return mix(voice(.75,rng,'wake'),rustle(.6,rng)*.35)
    if recipe=='inhale':return mix(whoosh(.57,rng)*1.2,voice(.5,rng,'wake')*.35)
    if recipe=='lunge':return mix(whoosh(.47,rng)*1.6,rustle(.42,rng)*.6)
    if recipe=='bite':return mix(seed(.30,rng,.7)*.7,bubble(.33,rng,.9),rustle(.16,rng)*.55,delayed(bubble(.14,rng,1.4)*.38,.08))
    if recipe=='gulp':return mix(voice(.5,rng,'gulp'),bubble(.35,rng,.65)*.7,delayed(bubble(.22,rng,.85)*.4,.16))
    if recipe=='rest':return mix(voice(.65,rng,'settle'),rustle(.4,rng)*.25)
    raise ValueError(recipe)

def pan(x,p):return np.stack([x*np.sqrt((1-p)/2),x*np.sqrt((1+p)/2)],axis=1)
def add_wrap(dest,x,start):
    a=round(start*SR)%len(dest);n=min(len(x),len(dest));first=min(n,len(dest)-a)
    dest[a:a+first]+=x[:first]
    if first<n:dest[:n-first]+=x[first:n]
def periodic_noise(n,rng,cutoff=2200):
    f=np.fft.rfftfreq(n,1/SR);amp=1/np.sqrt(np.maximum(f,35))
    amp*=np.exp(-(f/cutoff)**3);amp[f<60]=0
    z=amp*np.exp(1j*rng.uniform(0,2*np.pi,len(f)));z[0]=0;z[-1]=0
    x=np.fft.irfft(z,n);return x/(np.std(x)+1e-9)

def music(mode):
    bonus=mode=='bonus';anticipation=mode=='anticipation';bpm=110 if bonus or anticipation else 92
    beat=60/bpm;bars=4 if anticipation else 16;n=round(bars*4*beat*SR);x=np.zeros((n,2));rng=np.random.default_rng(423 if bonus else 286)
    if anticipation:
        for i in range(bars*8):
            add_wrap(x,pan(pluck([62,69,74,76][i%4],.32,'wood')*.2,math.sin(i*.8)*.35),i*beat*.5)
            if i%4==0:add_wrap(x,pan(pluck(38,.6,'bass')*.27,0),i*beat*.5)
        return room(x,True),bpm,bars
    roots=[50,53,48,55,50,57,53,50]*2
    motif=[74,77,81,None,79,77,76,74,69,None,74,76,77,81,79,None]
    if bonus:motif=[74,76,77,81,86,81,79,77,74,79,81,83,86,89,86,81]
    for bar in range(bars):
        root=roots[bar];at=bar*4*beat
        for i in [0,2]:add_wrap(x,pan(pluck(root-12,beat*1.6,'bass')*.45,0),at+i*beat)
        for k,m in enumerate([root+12,root+19,root+24]):
            add_wrap(x,pan(pluck(m,beat*2.7,'petal')*.105,(-.38,0,.38)[k]),at+.015*k)
        for eighth in range(8):
            idx=(bar*4+eighth//2)%len(motif);m=motif[idx]
            if m is not None and (bonus or eighth%2==0 or (bar+eighth)%3==0):
                if bonus and eighth%2:m+=12 if bar%4==3 else 0
                add_wrap(x,pan(pluck(m,beat*(.9 if bonus else 1.35),'wood',.47 if bonus else .4),.30*np.sin((bar*8+eighth)*.9)),at+eighth*.5*beat)
        for pulse in [0,1,2,3]:
            add_wrap(x,pan(seed(.11,rng,.7 if pulse%2==0 else 1.6)*(.062 if pulse%2==0 else .035),(-1)**pulse*.24),at+pulse*beat)
        if bonus:
            for half in [1,3,5,7]:add_wrap(x,pan(rustle(.12,rng)*.08,.42*(-1)**half),at+half*.5*beat)
    return room(x,True),bpm,bars

def ambience(mode,d=24):
    n=round(d*SR);rng=np.random.default_rng(119 if mode=='base' else 207);t=np.arange(n)/SR;x=np.zeros((n,2))
    for ch in [0,1]:
        wind=periodic_noise(n,rng,1700 if mode=='base' else 1250)
        mod=.55+.14*np.sin(2*np.pi*3*t/d+ch)+.11*np.sin(2*np.pi*7*t/d+ch*.8)
        x[:,ch]+=wind*mod*.027
    for i,at in enumerate([1.1,5.8,11.7,17.4,21.9]):
        if mode=='base':p=rustle(.7,rng)*.035+fit(pluck(86+(i%3)*2,.5,'glass')*.012,round(.7*SR))
        else:p=mix(bubble(.4,rng,1.5)*.03,delayed(pluck(86+(i%3)*2,.6,'petal')*.022,.12))
        add_wrap(x,pan(p,math.sin(i*2)*.66),at)
    return room(x,True)

def small_loop(kind):
    d=1.6 if kind=='spin' else .96;n=round(d*SR);rng=np.random.default_rng(372);x=np.zeros(n)
    if kind=='spin':
        t=np.arange(n)/SR;x+=periodic_noise(n,rng,2300)*(.06+.025*np.sin(2*np.pi*6*t/d))
        for i in range(8):add_wrap(x,seed(.13,rng,1.3)*.09,i*d/8)
    else:
        for i,m in enumerate([74,77,81,79,74,77,81,86]):add_wrap(x,pluck(m,.18,'wood')*.13,i*d/8)
    return room(x,True)

def master(x,kind,loop=False):
    x=np.asarray(x,dtype=np.float64);x-=x.mean(axis=0)
    if not loop:
        x=sosfilt(butter(2,35,btype='highpass',fs=SR,output='sos'),x,axis=0)
        x*=envelope(len(x),.002,.025)[:,None]if x.ndim==2 else envelope(len(x),.002,.025)
    peak=np.max(np.abs(x));rms=np.sqrt(np.mean(x*x));assert peak>1e-8
    cap={'sfx':.46,'jingle':.58,'music':.60,'ambience':.38,'loop':.40}[kind]
    target={'sfx':.12,'jingle':.14,'music':.12,'ambience':.055,'loop':.08}[kind]
    x*=min(cap/peak,target/max(rms,1e-9))
    truepeak=np.max(np.abs(resample_poly(x,4,1,axis=0)))
    if truepeak>.70:x*=.70/truepeak
    assert np.isfinite(x).all();assert np.max(np.abs(x))<.71
    return x.astype(np.float32)
def wav_bytes(x):
    pcm=np.clip(np.round(x*32767),-32768,32767).astype('<i2');b=io.BytesIO()
    with wave.open(b,'wb')as w:w.setnchannels(1 if x.ndim==1 else 2);w.setsampwidth(2);w.setframerate(SR);w.writeframes(pcm.tobytes())
    return b.getvalue()
def encode(wav,out,fmt,loop):
    # Short pages preserve Vorbis initial/final granule positions for sub-second clips.
    options=['-c:a','libvorbis','-q:a','5' if loop else '4','-page_duration','20000']if fmt=='ogg' else ['-c:a','libmp3lame','-b:a','192k' if loop else '128k']
    # Encode to a real seekable temp file so MP3 includes gapless Xing/LAME metadata.
    temp=out.with_name(out.stem+'-encoding.'+fmt)
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),*options,str(temp)],check=True)
    with open(temp,'rb')as f:data=f.read()
    atomic(out,data);temp.unlink(missing_ok=True)

manifest={'schema':'bite-bloom.audio/v1','sampleRate':SR,'masterFormat':'PCM16 WAV','created':'2026-10-05',
 'provenance':'Original procedural synthesis and composition; no external sample or voice recording.',
 'palette':{'mode':'D dorian / D minor colour','instruments':['wooden modal mallets','soft plucked petals','rounded seed percussion','sap bubbles','filtered leaf rustles','stylised nonverbal creature formants'],
 'musicBpm':{'base':92,'bonus':110,'anticipation':110}},'cues':{},'files':{}}
arrays={};jobs=[]
for i,(cue,group,label,recipe,count,gain,priority)in enumerate(SPECS):
    ids=[]
    for variant in range(count):
        id=cue if count==1 else f'{cue}_{variant+1:02d}';rng=np.random.default_rng(11057+i*137+variant*53)
        raw=make_effect(recipe,variant,rng);raw=room(raw)
        kind='jingle'if cue.startswith('win_')or cue in ['bonus_entry','bonus_total','bonus_retrigger']else'sfx'
        x=master(raw,kind);arrays[id]=x;ids.append(id)
        wp=PACK/'masters'/f'{id}.wav';atomic(wp,wav_bytes(x))
        for fmt in ['ogg','mp3']:jobs.append((wp,PACK/'runtime/sfx'/f'{id}.{fmt}',fmt,False))
        manifest['files'][id]={'durationMs':round(len(x)/SR*1000,3),'sampleFrames':len(x),'channels':1,'loop':False,
         'paths':{'wav':f'masters/{id}.wav','ogg':f'runtime/sfx/{id}.ogg','mp3':f'runtime/sfx/{id}.mp3'}}
    maxvoices=3 if group=='Grille'else 2 if group=='Wild & multiplicateurs'else 1
    cooldown=11000 if cue.endswith('idle')else 80 if group=='Grille'else 50
    manifest['cues'][cue]={'label':label,'group':group,'variants':ids,'player':'once','gain':gain,'priority':priority,
      'cooldownMs':cooldown,'maxVoices':maxvoices,'bus':'character'if group=='Personnages'else 'win'if group=='Gains'else 'ui'if group=='Interface'else 'grid'if group=='Grille'else 'power'}
print('One-shot synthesis complete:',len(arrays),flush=True)
loop_specs=[('music_base','Musique · jardin base','music','base',.48),('music_bonus','Musique · jardin bonus','music','bonus',.46),
 ('music_anticipation','Musique · attente douce','music','anticipation',.42),
 ('ambience_base','Ambiance · terrasse minérale','ambience','base',.23),('ambience_bonus','Ambiance · spores du soir','ambience','bonus',.23),
 ('spin_loop','Roulement de graines','loop','spin',.30),('win_count_loop','Décompte de gain','loop','count',.33)]
for id,label,kind,mode,gain in loop_specs:
    bpm=bars=None
    if kind=='music':raw,bpm,bars=music(mode)
    elif kind=='ambience':raw=ambience(mode)
    else:raw=small_loop(mode)
    x=master(raw,kind,True);arrays[id]=x;wp=PACK/'masters'/f'{id}.wav';atomic(wp,wav_bytes(x))
    for fmt in ['ogg','mp3']:jobs.append((wp,PACK/'runtime/loops'/f'{id}.{fmt}',fmt,True))
    manifest['files'][id]={'durationMs':round(len(x)/SR*1000,3),'sampleFrames':len(x),'channels':1 if x.ndim==1 else 2,'loop':True,
      'bpm':bpm,'bars':bars,'paths':{'wav':f'masters/{id}.wav','ogg':f'runtime/loops/{id}.ogg','mp3':f'runtime/loops/{id}.mp3'}}
    manifest['cues'][id]={'label':label,'group':'Musiques & ambiances','variants':[id],'player':'music'if kind=='music'else 'loop',
     'gain':gain,'priority':0,'cooldownMs':0,'maxVoices':1,'bus':kind}
print('Loops composed:',len(loop_specs),flush=True)

# A single native Howler/Stake audio sprite, all regions sample-aligned, silent guard gaps outside regions.
sprite={};config={};segments=[];offset=0
for id,x in arrays.items():
    stereo=np.repeat(x[:,None],2,axis=1)if x.ndim==1 else x;segments.append(stereo)
    info=manifest['files'][id];sprite[id]=[offset*1000/SR,len(x)*1000/SR,bool(info['loop'])]
    owner=next(c for c,v in manifest['cues'].items()if id in v['variants']);config[id]={'volume':manifest['cues'][owner]['gain']}
    offset+=len(x);gap=np.zeros((round(.12*SR),2));segments.append(gap);offset+=len(gap)
joined=np.concatenate(segments);spritewav=PACK/'masters/sounds-sprite.wav';atomic(spritewav,wav_bytes(joined))
for fmt in ['ogg','mp3']:jobs.append((spritewav,PACK/'runtime/sprite'/f'sounds.{fmt}',fmt,True))
dump(PACK/'runtime/sprite/sounds.json',{'sprite':sprite,'src':['./assets/bite-bloom-audio/runtime/sprite/sounds.ogg','./assets/bite-bloom-audio/runtime/sprite/sounds.mp3'],'config':config})
dump(PACK/'metadata/howler-sprite-portable.json',{'sprite':sprite,'src':['../runtime/sprite/sounds.ogg','../runtime/sprite/sounds.mp3'],'config':config})
manifest['sprite']={'path':'runtime/sprite/sounds.json','durationSeconds':len(joined)/SR,'decodedFloat32StereoMiB':len(joined)*8/1024**2,
 'guardGapMs':120,'note':'The guard gaps are outside every playable sprite range. Individual files are a lazy-loading alternative.'}
print('Encoding',len(jobs),'runtime files…',flush=True)
with ThreadPoolExecutor(max_workers=6)as pool:list(pool.map(lambda job:encode(*job),jobs))
spritewav.unlink(missing_ok=True) # Individual masters remain; this redundant intermediate is excluded from the pack.

# A short mix to audition the identity, without claiming this is the final game mix.
preview=np.zeros((round(36*SR),2))
preview[:round(14*SR)]=arrays['music_base'][:round(14*SR)]*.48
preview[round(14*SR):round(29*SR)]=arrays['music_bonus'][:round(15*SR)]*.46
for id,at,gain in [('ui_click_01',1,.75),('spin_start_01',2,.75),('land_seed_01',3,.7),('land_petal_01',3.18,.65),
 ('cluster_win_01',4,.7),('symbol_clear_01',5.2,.7),('cascade_swoosh_01',5.5,.7),('wild_appear_01',7,.7),
 ('charge_1',8.3,.7),('charge_2',8.7,.7),('charge_3',9.1,.7),('charge_4',9.5,.7),('bonus_entry',11,.7),
 ('root_grow_01',15.2,.75),('split_start',17,.75),('split_pop_01',17.5,.7),('rage_voice_01',19,.7),('rage_impact_01',19.65,.7),
 ('vorax_wake_01',21.5,.8),('vorax_lunge_01',22.8,.8),('vorax_bite_01',23.2,.8),('vorax_gulp_01',23.7,.7),('win_big',25,.75),('win_max',30,.78)]:
    clip=arrays[id];clip=pan(clip,0)if clip.ndim==1 else clip;a=round(at*SR);n=min(len(clip),len(preview)-a);preview[a:a+n]+=clip[:n]*gain
preview*=envelope(len(preview),.02,.45)[:,None];preview=master(preview,'jingle')
pw=ROOT/'preview.wav';atomic(pw,wav_bytes(preview));encode(pw,ROOT.parent/'deliverables/bite-bloom-apercu-audio.mp3','mp3',True)
dump(PACK/'metadata/audio-manifest.json',manifest)
dump(PACK/'integration/stake-assets.json',{'sounds':{'type':'audio','src':'./assets/bite-bloom-audio/runtime/sprite/sounds.json','preload':False}})
(PACK/'integration/audio-names.ts').write_text('export type SoundName =\n'+'\n'.join("  | '"+id+"'"for id in arrays)+';\n')
print(json.dumps({'cueFamilies':len(manifest['cues']),'audioFiles':len(arrays),'loops':7,'spriteSeconds':len(joined)/SR,'decodedMiB':manifest['sprite']['decodedFloat32StereoMiB']},ensure_ascii=False),flush=True)
