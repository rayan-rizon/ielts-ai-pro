import json,os,subprocess,sys,glob
FF='/opt/homebrew/bin/ffmpeg'; FP='/opt/homebrew/bin/ffprobe'
# Usage: assemble-audio.py <test-folder> [P1 P2 ...]
# Needs <folder>/audio_script.json (steps: {id, who, voice, text} | {pause: seconds}) and
# <folder>/audio/render-*.json ({id: {text, url}}); writes audio/<part>.mp3 and .srt (-16 LUFS, 160 kbps).
if len(sys.argv)<2: sys.exit(__doc__ if __doc__ else 'usage: assemble-audio.py <test-folder> [parts]')
D=os.path.abspath(sys.argv.pop(1)); A=os.path.join(D,'audio'); C=os.path.join(A,'clips'); os.makedirs(C,exist_ok=True)
plan=json.load(open(os.path.join(D,'audio_script.json')))
urls={}
for f in sorted(glob.glob(os.path.join(A,'render-*.json'))): 
    for k,v in json.load(open(f)).items(): urls[k]=v['url']
def run(*a): subprocess.run(a,check=True,stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL)
def dur(p): return float(subprocess.check_output([FP,'-v','error','-show_entries','format=duration','-of','csv=p=0',p],text=True))
def clip(i):
    raw=os.path.join(C,i+'.mp3'); wav=os.path.join(C,i+'.wav')
    if not os.path.exists(wav):
        if not os.path.exists(raw): run('curl','-sfL','-o',raw,urls[i])
        run(FF,'-y','-i',raw,'-ar','44100','-ac','1','-af','silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse',wav)
    return wav
def sil(sec):
    p=os.path.join(C,f'sil{sec}.wav')
    if not os.path.exists(p): run(FF,'-y','-f','lavfi','-i','anullsrc=r=44100:cl=mono','-t',str(sec),p)
    return p
def ts(t):
    h=int(t//3600);m=int(t%3600//60);s=t%60; return f'{h:02}:{m:02}:{s:06.3f}'.replace('.',',')
missing=[s['id'] for k in plan for s in plan[k] if 'id' in s and s['id'] not in urls]
if missing: sys.exit('missing renders: '+', '.join(missing))
only=sys.argv[1:] or list(plan)
for part in only:
    steps=plan[part]; seq=[]; t=0.0; srt=[]; n=0
    for idx,s in enumerate(steps):
        nxt=steps[idx+1] if idx+1<len(steps) else None
        if 'pause' in s:
            seq.append(sil(s['pause'])); t+=s['pause']; continue
        w=clip(s['id']); d=dur(w); seq.append(w)
        n+=1; srt.append((n,t,t+d,('' if s['who']=='ANN' else s['who']+': ')+s['text']))
        t+=d
        if nxt is None: continue
        if 'pause' in nxt: continue
        gap=1.2 if s['who']=='ANN' else 0.55
        seq.append(sil(gap)); t+=gap
    lst=os.path.join(A,f'{part}.txt'); open(lst,'w').write(''.join(f"file '{p}'\n" for p in seq))
    out=os.path.join(A,f'{part}-raw.wav'); run(FF,'-y','-f','concat','-safe','0','-i',lst,'-c','copy',out)
    mp3=os.path.join(A,f'listening-{part.lower()}.mp3')
    run(FF,'-y','-i',out,'-af','loudnorm=I=-16:TP=-1.5:LRA=7','-ar','44100','-ac','1','-b:a','160k',mp3)
    open(mp3[:-4]+'.srt','w').write('\n'.join(f"{n}\n{ts(a)} --> {ts(b)}\n{x}\n" for n,a,b,x in srt))
    print(part,round(dur(mp3)/60,2),'min',os.path.getsize(mp3)//1024,'KB')
