-- Admin test archive: "Delete" in the admin panel now moves a test to an
-- archive instead of removing it. Archived tests are hidden from students the
-- same way drafts are (is_active = false), can be restored as drafts, and are
-- removed for good 30 days after archiving.
--
-- Student results are never removed by this flow. A test that has student
-- attempts (test_sessions) or Practice Lab sessions stays archived and hidden
-- until those records are gone; permanent delete refuses it and the daily
-- purge skips it. Before this change the admin client deleted questions and
-- test_sessions first and then tried the passage, which wiped scores and left
-- empty drafts whenever the passage delete failed.

alter table public.passages
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references auth.users(id) on delete set null;

-- An archived test can never be live. Restoring brings it back as a draft.
alter table public.passages
  drop constraint if exists passages_archived_not_active;
alter table public.passages
  add constraint passages_archived_not_active check (archived_at is null or is_active = false);

create index if not exists passages_archived_at_idx
  on public.passages (archived_at)
  where archived_at is not null;

create index if not exists passages_archived_by_idx
  on public.passages (archived_by)
  where archived_by is not null;

-- True when deleting this test would remove learner records.
create or replace function objective_private.passage_has_student_records(p_passage_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.test_sessions s where s.passage_id = p_passage_id)
      or exists (select 1 from skill_lab_private.library_sessions l where l.source_id = p_passage_id);
$$;

revoke all on function objective_private.passage_has_student_records(uuid) from public, anon, authenticated;

create or replace function public.admin_archive_tests(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Only admins can archive tests' using errcode = '42501';
  end if;

  update public.passages
     set archived_at = now(),
         archived_by = auth.uid(),
         is_active = false
   where id = any(coalesce(p_ids, '{}'))
     and archived_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.admin_restore_tests(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Only admins can restore tests' using errcode = '42501';
  end if;

  -- is_active stays false: a restored test comes back as a draft.
  update public.passages
     set archived_at = null,
         archived_by = null
   where id = any(coalesce(p_ids, '{}'))
     and archived_at is not null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Permanent delete, only for archived tests with no learner records.
-- Returns {"deleted": n, "kept": [ids that have student results]}.
create or replace function public.admin_delete_archived_tests(p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kept uuid[];
  v_deleted integer;
begin
  if not public.is_admin() then
    raise exception 'Only admins can delete tests' using errcode = '42501';
  end if;

  select coalesce(array_agg(p.id), '{}')
    into v_kept
    from public.passages p
   where p.id = any(coalesce(p_ids, '{}'))
     and p.archived_at is not null
     and objective_private.passage_has_student_records(p.id);

  delete from public.passages p
   where p.id = any(coalesce(p_ids, '{}'))
     and p.archived_at is not null
     and not (p.id = any(v_kept));

  get diagnostics v_deleted = row_count;
  return jsonb_build_object('deleted', v_deleted, 'kept', to_jsonb(v_kept));
end;
$$;

-- Usage figures for the archive tab: which archived tests would be kept.
create or replace function public.admin_archived_test_records(p_ids uuid[])
returns table (passage_id uuid, has_student_records boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can read archive details' using errcode = '42501';
  end if;

  return query
    select p.id, objective_private.passage_has_student_records(p.id)
      from public.passages p
     where p.id = any(coalesce(p_ids, '{}'))
       and p.archived_at is not null;
end;
$$;

revoke all on function public.admin_archive_tests(uuid[]) from public, anon;
revoke all on function public.admin_restore_tests(uuid[]) from public, anon;
revoke all on function public.admin_delete_archived_tests(uuid[]) from public, anon;
revoke all on function public.admin_archived_test_records(uuid[]) from public, anon;
grant execute on function public.admin_archive_tests(uuid[]) to authenticated;
grant execute on function public.admin_restore_tests(uuid[]) to authenticated;
grant execute on function public.admin_delete_archived_tests(uuid[]) to authenticated;
grant execute on function public.admin_archived_test_records(uuid[]) to authenticated;

-- Daily purge of tests archived more than 30 days ago.
create or replace function objective_private.purge_expired_archived_tests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.passages p
   where p.archived_at is not null
     and p.archived_at < now() - interval '30 days'
     and not objective_private.passage_has_student_records(p.id);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function objective_private.purge_expired_archived_tests() from public, anon, authenticated;

select cron.unschedule('archived-test-purge')
 where exists (select 1 from cron.job where jobname = 'archived-test-purge');

select cron.schedule(
  'archived-test-purge',
  '23 4 * * *',
  $job$select objective_private.purge_expired_archived_tests()$job$
);
