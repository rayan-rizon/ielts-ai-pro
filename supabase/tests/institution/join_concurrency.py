"""Parallel joins on one code never hand out more seats than the link allows.

Runs against the isolated Postgres cluster started by scripts/test-institution-database.sh.
"""
import subprocess, sys, concurrent.futures
psql, socket = sys.argv[1:]
base=[psql,'-h',socket,'-p','54439','-d','postgres','-v','ON_ERROR_STOP=1','-Atq']
def run(sql):
    return subprocess.run(base+['-c',sql],text=True,capture_output=True)
def checked(sql):
    result=run(sql)
    assert result.returncode==0,result.stderr
    return result.stdout.strip()
students=[f'50000000-0000-0000-0000-00000000000{n}' for n in range(3,9)]
checked(f"""
select set_config('request.jwt.claim.role','service_role',false);
insert into auth.users(id,email,email_confirmed_at) values
 ('50000000-0000-0000-0000-000000000002','race-owner@example.com',now()),
 {','.join(f"('{s}','race-{i}@example.com',now())" for i,s in enumerate(students))};
insert into public.users(auth_id,email) select id,email from auth.users where id::text like '50000000%';
insert into public.institutions(id,name,owner_auth_id,owner_email) values
 ('50000000-0000-0000-0000-000000000010','Race Centre','50000000-0000-0000-0000-000000000002','race-owner@example.com');
update public.system_settings set value='true' where key='institution_enabled';
insert into public.institution_orders(id,institution_id,source,status,tier,quantity,access_days,currency,activation_deadline)
values ('50000000-0000-0000-0000-000000000011','50000000-0000-0000-0000-000000000010','complimentary','complimentary','pro',5,30,'USD',now()+interval '30 days');
insert into public.institution_seats(order_id,institution_id)
select '50000000-0000-0000-0000-000000000011','50000000-0000-0000-0000-000000000010' from generate_series(1,5);
select public.institution_join_link_manage('50000000-0000-0000-0000-000000000002','create',
 '{{"institution_id":"50000000-0000-0000-0000-000000000010","order_id":"50000000-0000-0000-0000-000000000011","code":"RACE2SXK","max_uses":2}}');
""")
def join(student):
    return run(f"select set_config('request.jwt.claim.role','service_role',false); select public.institution_join('{student}','join','{{\"code\":\"RACE2SXK\"}}');")
with concurrent.futures.ThreadPoolExecutor(max_workers=len(students)) as pool:
    results=list(pool.map(join,students))
joined=[r for r in results if r.returncode==0]
refused=[r for r in results if r.returncode!=0]
assert len(joined)==2,[r.stderr for r in results]
assert all('no places left' in r.stderr for r in refused),[r.stderr for r in refused]
assert checked("select count(*) from public.institution_seats where join_link_id is not null")=='2'
assert checked("select used_count from public.institution_join_links where code='RACE2SXK'")=='2'
print('Parallel joins respect the join link limit.')
