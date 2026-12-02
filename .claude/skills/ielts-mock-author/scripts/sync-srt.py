# Usage: sync-srt.py <test-folder> <passage-id>
# Turns the per-turn audio/listening-pN.srt (written by assemble-audio.py) into sentence-level
# audio/sync-pN.srt and writes audio/set-srt.sql, which stores each part's SRT in
# passages.content[N].srt_content. Without it the student transcript cannot follow the audio,
# click-to-seek or highlight the playing line (the verified-bundle import leaves srt_content empty).
# Apply: supabase db query --linked -f <test-folder>/audio/set-srt.sql   (targeted UPDATE, not a push)
import re,sys,os
if len(sys.argv)<3: sys.exit(__doc__)
D=os.path.abspath(sys.argv[1]); pid=sys.argv[2]
assert re.fullmatch(r'[0-9a-f-]{36}',pid),'passage id must be a uuid'
def ts(t):
    h=int(t//3600);m=int(t%3600//60);s=t%60; return f'{h:02}:{m:02}:{s:06.3f}'.replace('.',',')
def parse(t):
    h,m,s=t.replace(',','.').split(':'); return int(h)*3600+int(m)*60+float(s)
pat=re.compile(r'(?m)^(\d+)\n(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})\n(.*?)(?=\n\n\d+\n\d\d:\d\d:\d\d,\d{3} -->|\Z)',re.S)
sql=['begin;']
for p in range(1,5):
    raw=open(f'{D}/audio/listening-p{p}.srt').read().strip(); out=[]; n=0
    for _,a,b,text in pat.findall(raw):
        a,b=parse(a),parse(b); text=' '.join(text.split())
        m=re.match(r'^([A-Z]+): (.*)$',text,re.S); who=m.group(1) if m else None; body=m.group(2) if m else text
        # spelled letters were written for speech ("A. L. D."): show them as the script does ("A-L-D")
        body=re.sub(r'\b((?:[A-Z]\.\s?){3,})',lambda x:'-'.join(re.findall(r'[A-Z]',x.group(1))),body)
        sents=[s for s in re.split(r'(?<=[.?!])\s+',body.strip()) if s]; merged=[]
        for s in sents:
            if merged and len(s)<12: merged[-1]+=' '+s
            else: merged.append(s)
        tot=sum(len(s) for s in merged); t=a
        for i,s in enumerate(merged):
            e=t+(b-a)*len(s)/tot; n+=1
            out.append(f"{n}\n{ts(t)} --> {ts(e)}\n{(who+': ') if (who and i==0) else ''}{s}\n"); t=e
    srt='\n'.join(out).strip()+'\n'; assert '$srt$' not in srt
    open(f'{D}/audio/sync-p{p}.srt','w').write(srt)
    sql.append(f"update public.passages set content=(select jsonb_agg(case when o={p} then jsonb_set(e,'{{srt_content}}',to_jsonb($srt${srt.strip()}$srt$::text)) else e end order by o) from jsonb_array_elements(content::jsonb) with ordinality as t(e,o))::text, updated_at=now() where id='{pid}' and test_type='listening';")
sql.append('commit;'); open(f'{D}/audio/set-srt.sql','w').write('\n'.join(sql)); print('wrote audio/sync-p1..4.srt and set-srt.sql')
