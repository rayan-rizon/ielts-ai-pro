"""Effective-access reads must not wait on the learner row unless a seat needs reconciling.

Runs against the isolated Postgres cluster started by scripts/test-institution-database.sh.
"""
import subprocess, sys, time
psql, socket = sys.argv[1:]
base=[psql,'-h',socket,'-p','54439','-d','postgres','-v','ON_ERROR_STOP=1','-Atq']
learner='30000000-0000-0000-0000-000000000001'
def checked(sql):
    result=subprocess.run(base+['-c',sql],text=True,capture_output=True)
    assert result.returncode==0,result.stderr
    return result.stdout.strip()
checked(f"""
insert into auth.users(id,email,email_confirmed_at) values ('{learner}','lock-learner@example.com',now());
insert into public.users(auth_id,email) values ('{learner}','lock-learner@example.com');
""")
# Another transaction holds the learner row, as a profile update or seat acceptance would.
holder=subprocess.Popen(base+['-c',f"begin; select 1 from public.users where auth_id='{learner}' for update; select pg_sleep(3); commit;"],
    stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,text=True)
time.sleep(0.7)
started=time.monotonic()
tier=checked(f"set lock_timeout='500ms'; select institution_private.access('{learner}')->>'subscription_tier';")
elapsed=time.monotonic()-started
holder.wait()
assert holder.returncode==0,holder.stderr
assert tier=='free',tier
assert elapsed<1.5,f'access() waited {elapsed:.2f}s on a learner without seats'
checked(f"delete from public.users where auth_id='{learner}'; delete from auth.users where id='{learner}';")
print('Effective access read is lock-free for learners without seats.')
