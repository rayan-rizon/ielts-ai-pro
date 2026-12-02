# Usage: display-numbers.py <test-folder> <passage-id>
# Reads <test-folder>/display-numbers.json ([["Four nine six, oh two three eight","496 0238"], ...]) and writes
# audio/set-numbers.sql, which replaces each phrase with its digits in the saved transcript, its SRT and the
# answer evidence (explanations), so the student audioscript shows "496 0238", "£34", "the 12th of October".
# The scripts and audio keep the spoken words (the gate needs them); only the displayed text changes.
# Apply: supabase db query --linked -f <test-folder>/audio/set-numbers.sql   (targeted UPDATE, never a push)
import json,re,sys,os
if len(sys.argv)<3: sys.exit(__doc__)
D=os.path.abspath(sys.argv[1]); pid=sys.argv[2]
assert re.fullmatch(r'[0-9a-f-]{36}',pid),'passage id must be a uuid'
pairs=json.load(open(f'{D}/display-numbers.json'))
q=lambda s:s.replace("'","''")
vals=','.join(f"('{q(a)}','{q(b)}')" for a,b in pairs)
sql=f"""begin;
do $$
declare rec record; pid uuid:='{pid}';
begin
  for rec in select * from (values {vals}) v(a,b) loop
    update public.passages set content=replace(content,rec.a,rec.b), updated_at=now() where id=pid and test_type='listening';
    update public.questions set explanation_data=replace(explanation_data::text,rec.a,rec.b)::jsonb where passage_id=pid and explanation_data::text like '%'||rec.a||'%';
    update public.questions set explanation=replace(explanation,rec.a,rec.b) where passage_id=pid and explanation like '%'||rec.a||'%';
    update public.questions set gap_fill=replace(gap_fill::text,rec.a,rec.b)::jsonb where passage_id=pid and gap_fill::text like '%'||rec.a||'%';
  end loop;
end $$;
commit;"""
open(f'{D}/audio/set-numbers.sql','w').write(sql); print(f'wrote audio/set-numbers.sql ({len(pairs)} phrases)')
