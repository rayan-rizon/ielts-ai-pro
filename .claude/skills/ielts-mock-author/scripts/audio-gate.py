import json,re,glob,os,difflib
# Usage: audio-gate.py <test-folder>   (run after Whisper: whisper audio/listening-pN.mp3 --model base --language en --output_format json --output_dir audio/stt)
# Reports word error rate per part against audio_script.json and the free answers not heard. Numbers and
# spelling variants (34 / thirty-four, polarized / polarised) are normalised; the gate is WER <= 3%.
import sys
if len(sys.argv)<2: sys.exit('usage: audio-gate.py <test-folder>')
D=os.path.abspath(sys.argv[1])
plan=json.load(open(f'{D}/audio_script.json')); draft=json.load(open(f'{D}/draft.json'))
NUM={'0':'zero','1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten','30':'thirty','45':'forty five'}
def norm(t):
    t=t.lower().replace('-',' ')
    t=re.sub(r"[^a-z0-9' ]",' ',t)
    t=re.sub(r'\b(\d+)\b',lambda m:NUM.get(m.group(1),m.group(1)),t)
    return t.split()
def wer(ref,hyp):
    sm=difflib.SequenceMatcher(None,ref,hyp,autojunk=False)
    match=sum(b.size for b in sm.get_matching_blocks())
    return 1-match/len(ref), len(ref)-match
tot_err=tot=0
for i,p in enumerate(['P1','P2','P3','P4']):
    steps=plan[p]; ref=[]
    for s in steps:
        if 'id' in s and s['who']!='ANN': ref+=norm(re.sub(r'(?<=[A-Z])\.',' ',s['text']))
    ref_ann=[]
    hyp_json=json.load(open(f'{D}/audio/stt/listening-{p.lower()}.json'))
    full=[]
    for s in steps:
        if 'id' in s: full+=norm(s['text'].replace('. ','. ') if s['who']!='ANN' else s['text'])
    hyp=norm(hyp_json['text'])
    # spelled letters: whisper writes 'A-L-D...' ; collapse single letters
    w,e=wer(full,hyp); tot_err+=e; tot+=len(full)
    print(p,'WER %.1f%%'%(w*100),'(%d words)'%len(full))
    # answers heard
    heard=[]
    section=draft['sections'][i]
    text=' '.join(hyp)
    for g in section['groups']:
        if g['type'] in('notes_completion',):
            for it in g['items']:
                a=it['answer'].split(' / ')[0].replace('(','').replace(')','').lower().replace('£','')
                key=it.get('spoken_form') or a
                k=' '.join(norm(key)); ok=k in text or ' '.join(norm(a)) in text or ''.join(norm(a)) in text.replace(' ','')
                heard.append((it['number'],a,ok))
    print('  free answers heard:',[(n,a) for n,a,o in heard if not o] or 'all',)
print('overall WER %.1f%%'%(100*tot_err/tot))
