from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json, wave, hashlib, subprocess, os
import numpy as np
from scipy.signal import resample_poly

ROOT=Path(__file__).resolve().parents[1];PACK=ROOT/'pack'
m=json.loads((PACK/'metadata/audio-manifest.json').read_text())
failures=[];records={};codec_records={}
def require(condition,message):
    if not condition:failures.append(message)
def safe(relative):
    path=(PACK/relative).resolve()
    require(path.is_relative_to(PACK.resolve()),'Path outside pack: '+relative)
    require(path.is_file(),'Missing file: '+relative)
    return path
for name,f in m['files'].items():
    path=safe(f['paths']['wav'])
    with wave.open(str(path)) as w:
        channels=w.getnchannels();frames=w.getnframes();sr=w.getframerate();width=w.getsampwidth()
        raw=w.readframes(frames)
    require(sr==48000 and width==2 and channels==f['channels'],name+': WAV format mismatch')
    require(frames==f['sampleFrames'],name+': WAV frame count mismatch')
    require(len(raw)==frames*channels*2,name+': WAV truncated')
    a=np.frombuffer(raw,dtype='<i2').reshape(-1,channels).astype(float)/32768
    peak=float(np.max(np.abs(a)));true_peak=float(np.max(np.abs(resample_poly(a,4,1,axis=0))))
    dc=float(np.max(np.abs(a.mean(axis=0))));rms=float(np.sqrt(np.mean(a*a)))
    require(0.0001<rms and np.isfinite(a).all(),name+': silent or nonfinite master')
    require(true_peak<.74,name+': true peak too high')
    require(dc<.001,name+': excessive DC offset')
    record={'frames':frames,'durationMs':frames*1000/sr,'peakDbFS':round(20*np.log10(peak),3),
            'truePeak4xDbFS':round(20*np.log10(true_peak),3),'rmsDbFS':round(20*np.log10(rms),3),
            'dcAbsolute':round(dc,8),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    if f['loop']:
        seam=float(np.max(np.abs(a[0]-a[-1])));normal=float(np.quantile(np.abs(np.diff(a,axis=0)),.999));ratio=seam/(normal+1e-9)
        record['loopSeam']={'absoluteStep':round(seam,8),'relativeToInternalP999Step':round(ratio,6)}
        require(ratio<=1.5,name+': outlying loop seam')
    else:
        edge=float(np.max(np.abs(a[[0,-1]])));record['edgeSampleAbsolute']=edge
        require(edge<.001,name+': hard-cut edge')
    records[name]=record

jobs=[(name,codec,safe(f['paths'][codec]),f) for name,f in m['files'].items() for codec in ['ogg','mp3']]
def decode(job):
    name,codec,path,f=job
    proc=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',str(path),'-f','f32le','-ar','48000','pipe:1'],capture_output=True)
    errors=[]
    if proc.returncode or proc.stderr:errors.append(name+': '+codec+' decoder error '+proc.stderr.decode(errors='replace'))
    a=np.frombuffer(proc.stdout,dtype='<f4')
    channels=f['channels'];frames=len(a)//channels
    if len(a)%channels or frames!=f['sampleFrames']:errors.append(name+': '+codec+' decoded frame mismatch '+str(frames)+' / '+str(f['sampleFrames']))
    if not len(a) or not np.isfinite(a).all():errors.append(name+': '+codec+' no finite audio')
    peak=float(np.max(np.abs(a))) if len(a) else 0
    if peak>=.95:errors.append(name+': '+codec+' encoded peak too high')
    data={'frames':frames,'samplePeakDbFS':round(20*np.log10(max(peak,1e-12)),3),'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    if f['loop'] and frames:
        a=a.reshape(-1,channels);seam=float(np.max(np.abs(a[0]-a[-1])));normal=float(np.quantile(np.abs(np.diff(a,axis=0)),.999));ratio=seam/(normal+1e-9)
        data['loopSeamRelativeToInternalP999Step']=round(ratio,6)
        if ratio>1.5:errors.append(name+': '+codec+' decoded seam outlier '+str(ratio))
    return name,codec,data,errors
with ThreadPoolExecutor(max_workers=6) as pool:
    for name,codec,data,errors in pool.map(decode,jobs):
        codec_records.setdefault(name,{})[codec]=data;failures.extend(errors)

sprite=json.loads((PACK/'runtime/sprite/sounds.json').read_text());regions=sprite['sprite']
require(set(regions)==set(m['files']),'Sprite cue IDs do not match manifest')
require(set(sprite['config'])==set(m['files']),'Sprite config IDs do not match manifest')
end=0
for name,region in regions.items():
    start,duration,loop=region
    require(start>=end-0.001,name+': overlapping sprite regions')
    require(abs(duration-m['files'][name]['durationMs'])<0.001,name+': sprite duration mismatch')
    require(bool(loop)==m['files'][name]['loop'],name+': sprite loop mismatch')
    require(0<=sprite['config'][name]['volume']<=1,name+': sprite gain out of range')
    end=start+duration
require(end/1000<=m['sprite']['durationSeconds']+1e-6,'Sprite exceeds audio duration')
sprite_records={}
for codec in ['ogg','mp3']:
    path=PACK/f'runtime/sprite/sounds.{codec}'
    proc=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',str(path),'-f','f32le','-ar','48000','-ac','2','pipe:1'],capture_output=True)
    require(proc.returncode==0 and not proc.stderr,'Full sprite '+codec+' decode failure')
    frames=len(proc.stdout)//8;expected=round(m['sprite']['durationSeconds']*48000)
    require(frames==expected,'Full sprite '+codec+' decoded length mismatch')
    a=np.frombuffer(proc.stdout,dtype='<f4');require(np.isfinite(a).all(),'Full sprite '+codec+' nonfinite')
    sprite_records[codec]={'decodedFramesStereo':frames,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    del a,proc
referenced=[name for c in m['cues'].values() for name in c['variants']]
require(len(referenced)==len(set(referenced))==len(m['files']),'Cue variants inconsistent')
require(set(referenced)==set(m['files']),'Unassigned file IDs')
for recipe,steps in m['recipes'].items():
    for step in steps:require(step['cue'] in m['cues'] and step['atMs']>=0,'Invalid recipe '+recipe)
for symbol,cue in m['symbolLanding'].items():require(cue in m['cues'],'Invalid symbol cue '+symbol)
require(m['spineEvents']['attack_peak']=='vorax_bite','Vorax impact mapping missing')
report={'passed':not failures,'scope':'Digital signal, export and metadata checks; no listening or real browser/target-game playback claimed.',
    'counts':{'cueFamilies':len(m['cues']),'masters':len(records),'compressedIndividualFiles':len(jobs),'loops':sum(f['loop'] for f in m['files'].values()),'symbolsMapped':len(m['symbolLanding'])},
    'checks':['PCM16/48k WAV frame counts','every OGG/MP3 decodes with exact source frame count','finite non-silent audio','4x oversampled WAV peak below -2.62 dBFS','DC below 0.001','one-shot end samples below 0.001','WAV and decoded codec loop seam within 1.5x internal p99.9 sample step','sprite regions bounded, correct durations, no overlap','all cue references resolve'],
    'limitations':['Technical seam metrics do not substitute for listening.', 'Browser MP3 loop padding and sprite timing must be checked in the actual game.', 'Svelte example requires typechecking in the target repository.'],
    'masters':records,'codecs':codec_records,'sprite':sprite_records,'failures':failures}
target=PACK/'metadata/audio-validation.json'
with open(target,'w') as out:json.dump(report,out,ensure_ascii=False,indent=2);out.flush();os.fsync(out.fileno())
print(json.dumps({'passed':report['passed'],'counts':report['counts'],'failures':failures},ensure_ascii=False,indent=2))
if failures:raise SystemExit(1)
