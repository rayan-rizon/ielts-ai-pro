-- Make the Practice Lab cache refresh incremental.
--
-- Before: any statement on public.passages or public.questions (including
-- Writing/Speaking tests and no-op updates) bumped one global counter, and the
-- next cron minute rebuilt all six catalogue payloads (about 13 MB of JSON,
-- built from scratch three times over identical data) plus three dashboard
-- payloads, one of which nothing reads. That took about 15 s on an idle
-- database, ran every minute while an admin kept editing, and hit the 2 min
-- statement timeout during a bulk activation on 2026-12-06.
--
-- After:
-- * Triggers record which reading/listening passages changed, using
--   transition tables, in a per-passage dirty set.
-- * The cron job waits for 30 s without new changes (at most 3 min) so a
--   bulk edit is coalesced into one refresh.
-- * Only dirty passages are re-serialised into per-passage fragments. When no
--   fragment actually changed (writing/speaking tests, touch-only updates) the
--   job stops there.
-- * The catalogue payloads are concatenated from fragments, built once per
--   distinct tier view, and only written when they differ.
-- * The dashboard cache is built once for premium and reused for pro when no
--   active test is premium-only. The free row is no longer built: the reader
--   never uses it (free learners are filtered per learner).
--
-- Read contracts are unchanged: practice_library_catalogue_static and
-- practice_library_dashboard_groups(_v2) keep their definitions, and the
-- cached payloads are byte-for-byte equal to the ones the old builder
-- produced. practice_library_catalogue_version keeps its signature and
-- {tier, version} shape but is now derived from the cache rows, so it changes
-- exactly when the served catalogue changes (see the end of this file).

-- Trigger DDL on passages/questions and the compression change on the cache
-- tables need short table locks. Fail fast rather than queue behind a long
-- transaction and hold up learners' reads behind the lock request.
set local lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

create table if not exists skill_lab_private.practice_library_passage_fragment (
  passage_id uuid primary key,
  access_tier text,
  passage_full jsonb compression lz4 not null,
  passage_lean jsonb compression lz4 not null,
  questions_full jsonb compression lz4 not null,
  questions_lean jsonb compression lz4 not null,
  refreshed_at timestamptz not null default now()
);

-- Each catalogue payload is 0.6-3.7 MB. lz4 stores one about 4x faster than
-- the default pglz (64 ms vs 300 ms measured on production data) and reads
-- faster too. Applies to values written from now on; readers are unaffected.
alter table skill_lab_private.practice_library_catalogue_cache
  alter column payload set compression lz4;
alter table skill_lab_private.practice_library_dashboard_cache
  alter column payload set compression lz4;

create sequence if not exists skill_lab_private.practice_library_dirty_generation_seq;

create table if not exists skill_lab_private.practice_library_dirty_passage (
  passage_id uuid primary key,
  generation bigint not null
    default nextval('skill_lab_private.practice_library_dirty_generation_seq'),
  first_requested_at timestamptz not null default clock_timestamp(),
  last_requested_at timestamptz not null default clock_timestamp()
);

-- Fragments serialise whole rows, so a column added to passages or questions
-- must rebuild all of them, not only the next edited one. The refresh compares
-- this fingerprint each run. Migrations that change how rows are serialised
-- (for example dashboard_passage_content) should still call
-- refresh_practice_library_catalogue_cache() themselves.
alter table skill_lab_private.practice_library_cache_refresh_state
  add column if not exists source_columns_fingerprint text;

create or replace function skill_lab_private.practice_library_source_columns_fingerprint()
returns text
language sql
stable
security definer
set search_path to ''
as $function$
  select md5(string_agg(
    a.attrelid::regclass::text || '.' || a.attname || ':' || format_type(a.atttypid, a.atttypmod),
    ',' order by a.attrelid::regclass::text, a.attnum
  ))
  from pg_catalog.pg_attribute a
  where a.attrelid in ('public.passages'::regclass, 'public.questions'::regclass)
    and a.attnum > 0
    and not a.attisdropped;
$function$;

revoke all on function skill_lab_private.practice_library_source_columns_fingerprint()
  from public, anon, authenticated;

revoke all on table skill_lab_private.practice_library_passage_fragment
  from public, anon, authenticated;
revoke all on table skill_lab_private.practice_library_dirty_passage
  from public, anon, authenticated;
revoke all on sequence skill_lab_private.practice_library_dirty_generation_seq
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Change capture
-- ---------------------------------------------------------------------------

create or replace function skill_lab_private.mark_practice_library_passages_dirty(p_passage_ids uuid[])
returns void
language sql
security definer
set search_path to ''
as $function$
  -- Sorted so concurrent writers lock dirty rows in the same order. A new
  -- generation on every mark lets the refresh tell a re-mark that happened
  -- while it was running from the mark it consumed.
  insert into skill_lab_private.practice_library_dirty_passage as dirty (passage_id)
  select distinct changed.passage_id
  from unnest(p_passage_ids) as changed(passage_id)
  where changed.passage_id is not null
  order by changed.passage_id
  on conflict (passage_id) do update
  set generation = nextval('skill_lab_private.practice_library_dirty_generation_seq'),
      last_requested_at = clock_timestamp();
$function$;

create or replace function skill_lab_private.mark_practice_library_passage_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    perform skill_lab_private.mark_practice_library_passages_dirty(array(
      select n.id from new_rows n where n.test_type in ('reading', 'listening')
    ));
  elsif tg_op = 'UPDATE' then
    perform skill_lab_private.mark_practice_library_passages_dirty(array(
      select n.id from new_rows n where n.test_type in ('reading', 'listening')
      union
      select o.id from old_rows o where o.test_type in ('reading', 'listening')
    ));
  elsif tg_op = 'DELETE' then
    perform skill_lab_private.mark_practice_library_passages_dirty(array(
      select o.id from old_rows o where o.test_type in ('reading', 'listening')
    ));
  end if;
  return null;
end;
$function$;

create or replace function skill_lab_private.mark_practice_library_question_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  -- Questions of writing/speaking tests are marked too; their rebuild finds
  -- no fragment and stops without touching the caches.
  if tg_op = 'INSERT' then
    perform skill_lab_private.mark_practice_library_passages_dirty(array(
      select n.passage_id from new_rows n
    ));
  elsif tg_op = 'UPDATE' then
    perform skill_lab_private.mark_practice_library_passages_dirty(array(
      select n.passage_id from new_rows n
      union
      select o.passage_id from old_rows o
    ));
  elsif tg_op = 'DELETE' then
    perform skill_lab_private.mark_practice_library_passages_dirty(array(
      select o.passage_id from old_rows o
    ));
  end if;
  return null;
end;
$function$;

revoke all on function skill_lab_private.mark_practice_library_passages_dirty(uuid[])
  from public, anon, authenticated;
revoke all on function skill_lab_private.mark_practice_library_passage_change()
  from public, anon, authenticated;
revoke all on function skill_lab_private.mark_practice_library_question_change()
  from public, anon, authenticated;

-- Transition tables need one trigger per event. TRUNCATE keeps the existing
-- counter trigger function, which now means "rebuild everything".
drop trigger if exists practice_library_refresh_passage_cache on public.passages;
drop trigger if exists practice_library_refresh_question_cache on public.questions;
drop trigger if exists practice_library_mark_passage_insert on public.passages;
drop trigger if exists practice_library_mark_passage_update on public.passages;
drop trigger if exists practice_library_mark_passage_delete on public.passages;
drop trigger if exists practice_library_refresh_passage_truncate on public.passages;
drop trigger if exists practice_library_mark_question_insert on public.questions;
drop trigger if exists practice_library_mark_question_update on public.questions;
drop trigger if exists practice_library_mark_question_delete on public.questions;
drop trigger if exists practice_library_refresh_question_truncate on public.questions;

create trigger practice_library_mark_passage_insert
  after insert on public.passages
  referencing new table as new_rows
  for each statement execute function skill_lab_private.mark_practice_library_passage_change();
create trigger practice_library_mark_passage_update
  after update on public.passages
  referencing old table as old_rows new table as new_rows
  for each statement execute function skill_lab_private.mark_practice_library_passage_change();
create trigger practice_library_mark_passage_delete
  after delete on public.passages
  referencing old table as old_rows
  for each statement execute function skill_lab_private.mark_practice_library_passage_change();
create trigger practice_library_refresh_passage_truncate
  after truncate on public.passages
  for each statement execute function skill_lab_private.refresh_practice_library_catalogue_cache_trigger();

create trigger practice_library_mark_question_insert
  after insert on public.questions
  referencing new table as new_rows
  for each statement execute function skill_lab_private.mark_practice_library_question_change();
create trigger practice_library_mark_question_update
  after update on public.questions
  referencing old table as old_rows new table as new_rows
  for each statement execute function skill_lab_private.mark_practice_library_question_change();
create trigger practice_library_mark_question_delete
  after delete on public.questions
  referencing old table as old_rows
  for each statement execute function skill_lab_private.mark_practice_library_question_change();
create trigger practice_library_refresh_question_truncate
  after truncate on public.questions
  for each statement execute function skill_lab_private.refresh_practice_library_catalogue_cache_trigger();

-- ---------------------------------------------------------------------------
-- Rebuild
-- ---------------------------------------------------------------------------

-- Re-serialise the given passages. Returns how many fragments were added,
-- changed or removed; zero means the caches are already correct.
create or replace function skill_lab_private.rebuild_practice_library_fragments(p_passage_ids uuid[])
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_written integer;
  v_removed integer;
begin
  -- Same serialisation as build_practice_library_catalogue, split per passage.
  insert into skill_lab_private.practice_library_passage_fragment as fragment (
    passage_id, access_tier, passage_full, passage_lean, questions_full, questions_lean, refreshed_at
  )
  select
    p.id,
    p.access_tier,
    to_jsonb(p) - 'transcript' - 'created_at' - 'updated_at',
    (to_jsonb(p) - 'transcript' - 'created_at' - 'updated_at' - 'content')
      || jsonb_build_object('content', skill_lab_private.dashboard_passage_content(p)),
    coalesce(question_rows.full_rows, '[]'::jsonb),
    coalesce(question_rows.lean_rows, '[]'::jsonb),
    now()
  from public.passages p
  left join lateral (
    select
      jsonb_agg(to_jsonb(q) - 'created_at' - 'updated_at'
        order by q.question_number, q.id) as full_rows,
      jsonb_agg(to_jsonb(q) - 'created_at' - 'updated_at' - 'explanation_data' - 'explanation'
        order by q.question_number, q.id) as lean_rows
    from public.questions q
    where q.passage_id = p.id
  ) question_rows on true
  where p.id = any(p_passage_ids)
    and p.is_active
    and p.test_type in ('reading', 'listening')
  on conflict (passage_id) do update
  set access_tier = excluded.access_tier,
      passage_full = excluded.passage_full,
      passage_lean = excluded.passage_lean,
      questions_full = excluded.questions_full,
      questions_lean = excluded.questions_lean,
      refreshed_at = excluded.refreshed_at
  where (fragment.access_tier, fragment.passage_full, fragment.passage_lean,
         fragment.questions_full, fragment.questions_lean)
    is distinct from
        (excluded.access_tier, excluded.passage_full, excluded.passage_lean,
         excluded.questions_full, excluded.questions_lean);
  get diagnostics v_written = row_count;

  delete from skill_lab_private.practice_library_passage_fragment fragment
  where fragment.passage_id = any(p_passage_ids)
    and not exists (
      select 1
      from public.passages p
      where p.id = fragment.passage_id
        and p.is_active
        and p.test_type in ('reading', 'listening')
    );
  get diagnostics v_removed = row_count;

  return v_written + v_removed;
end;
$function$;

-- Equal to build_practice_library_catalogue(p_tier, p_include_explanations),
-- but concatenated from fragments instead of serialised from scratch.
create or replace function skill_lab_private.assemble_practice_library_catalogue(
  p_tier text,
  p_include_explanations boolean
)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_passages jsonb;
  v_questions jsonb;
begin
  select jsonb_agg(
    case when p_include_explanations then f.passage_full else f.passage_lean end
    order by f.passage_id
  )
  into v_passages
  from skill_lab_private.practice_library_passage_fragment f
  where f.access_tier = 'free'
    or p_tier = 'premium'
    or (f.access_tier = 'pro' and p_tier = 'pro');

  select jsonb_agg(question.item order by f.passage_id, question.position)
  into v_questions
  from skill_lab_private.practice_library_passage_fragment f
  cross join lateral jsonb_array_elements(
    case when p_include_explanations then f.questions_full else f.questions_lean end
  ) with ordinality as question(item, position)
  where f.access_tier = 'free'
    or p_tier = 'premium'
    or (f.access_tier = 'pro' and p_tier = 'pro');

  return jsonb_build_object(
    'passages', coalesce(v_passages, '[]'::jsonb),
    'questions', coalesce(v_questions, '[]'::jsonb)
  );
end;
$function$;

create or replace function skill_lab_private.write_practice_library_catalogue_cache()
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_pro_sees_everything boolean;
  v_free_sees_pro_view boolean;
  v_include_explanations boolean;
  v_tier text;
  v_payload jsonb;
  v_written integer := 0;
  v_rows integer;
begin
  -- Tier views are nested (free within pro within premium). Build a view only
  -- when it differs from the one above it.
  select
    not exists (
      select 1 from skill_lab_private.practice_library_passage_fragment f
      where f.access_tier is null or f.access_tier not in ('free', 'pro')
    ),
    not exists (
      select 1 from skill_lab_private.practice_library_passage_fragment f
      where f.access_tier = 'pro'
    )
  into v_pro_sees_everything, v_free_sees_pro_view;

  foreach v_include_explanations in array array[false, true] loop
    v_payload := null;
    foreach v_tier in array array['premium', 'pro', 'free'] loop
      if v_payload is null
        or (v_tier = 'pro' and not v_pro_sees_everything)
        or (v_tier = 'free' and not v_free_sees_pro_view) then
        v_payload := skill_lab_private.assemble_practice_library_catalogue(
          v_tier,
          v_include_explanations
        );
      end if;

      insert into skill_lab_private.practice_library_catalogue_cache as cache (
        tier, include_explanations, payload, refreshed_at
      ) values (
        -- clock_timestamp: the version is derived from this stamp, so two
        -- writes must never share it, even inside one transaction.
        v_tier, v_include_explanations, v_payload, clock_timestamp()
      )
      on conflict (tier, include_explanations) do update
      set payload = excluded.payload,
          refreshed_at = excluded.refreshed_at
      where cache.payload is distinct from excluded.payload;
      get diagnostics v_rows = row_count;
      v_written := v_written + v_rows;
    end loop;
  end loop;

  return v_written;
end;
$function$;

revoke all on function skill_lab_private.rebuild_practice_library_fragments(uuid[])
  from public, anon, authenticated;
revoke all on function skill_lab_private.assemble_practice_library_catalogue(text, boolean)
  from public, anon, authenticated;
revoke all on function skill_lab_private.write_practice_library_catalogue_cache()
  from public, anon, authenticated;

-- Full rebuild, kept under its old name for migrations and tests.
create or replace function skill_lab_private.refresh_practice_library_catalogue_cache()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform skill_lab_private.rebuild_practice_library_fragments(array(
    select p.id
    from public.passages p
    where p.is_active and p.test_type in ('reading', 'listening')
    union
    select fragment.passage_id
    from skill_lab_private.practice_library_passage_fragment fragment
  ));
  perform skill_lab_private.write_practice_library_catalogue_cache();
end;
$function$;

-- The dashboard groups depend on the learner only through the tier for pro
-- and premium (objective_private.can_start_passage), so any learner of the
-- tier is a valid representative. Admins are always premium, which avoids
-- resolving the tier of every user.
create or replace function skill_lab_private.refresh_practice_library_dashboard_cache()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_auth uuid;
  v_premium jsonb;
  v_pro jsonb;
begin
  select u.auth_id into v_auth
  from public.users u
  where u.auth_id is not null and u.role = 'admin'
  order by u.created_at, u.id
  limit 1;

  if v_auth is null then
    select u.auth_id into v_auth
    from public.users u
    where u.auth_id is not null and skill_lab_private.tier(u.id) = 'premium'
    order by u.created_at, u.id
    limit 1;
  end if;

  if v_auth is not null then
    v_premium := public.practice_library_dashboard_groups_uncached(v_auth);
  end if;

  if v_premium is not null and not exists (
    select 1
    from public.passages p
    where p.is_active
      and p.test_type in ('reading', 'listening')
      and (p.access_tier is null or p.access_tier not in ('free', 'pro'))
  ) then
    v_pro := v_premium;
  else
    select u.auth_id into v_auth
    from public.users u
    where u.auth_id is not null and skill_lab_private.tier(u.id) = 'pro'
    order by u.created_at, u.id
    limit 1;
    if v_auth is not null then
      v_pro := public.practice_library_dashboard_groups_uncached(v_auth);
    end if;
  end if;

  insert into skill_lab_private.practice_library_dashboard_cache as cache (
    tier, payload, refreshed_at
  )
  select cached.tier, cached.payload, now()
  from (values ('premium', v_premium), ('pro', v_pro)) as cached(tier, payload)
  where cached.payload is not null
  on conflict (tier) do update
  set payload = excluded.payload,
      refreshed_at = excluded.refreshed_at
  where cache.payload is distinct from excluded.payload;
end;
$function$;

-- ---------------------------------------------------------------------------
-- Scheduled entry point (cron job practice-library-cache-refresh, unchanged)
-- ---------------------------------------------------------------------------

create or replace function skill_lab_private.refresh_practice_library_caches_if_dirty()
returns void
language plpgsql
security definer
set search_path to ''
set statement_timeout to '5min'
as $function$
declare
  v_requested_generation bigint;
  v_refreshed_generation bigint;
  v_stored_fingerprint text;
  v_fingerprint text;
  v_full boolean;
  v_passage_ids uuid[];
  v_generations bigint[];
  v_changed integer;
begin
  if not pg_try_advisory_xact_lock(hashtext('skill_lab_private.practice_library_cache_refresh')) then
    return;
  end if;

  select state.requested_generation, state.refreshed_generation, state.source_columns_fingerprint
    into v_requested_generation, v_refreshed_generation, v_stored_fingerprint
  from skill_lab_private.practice_library_cache_refresh_state as state
  where state.singleton;

  v_fingerprint := skill_lab_private.practice_library_source_columns_fingerprint();

  -- A pending generation (TRUNCATE, or this migration), changed source columns
  -- or a missing fragment set means fragments cannot be trusted: rebuild all.
  v_full := coalesce(v_requested_generation > v_refreshed_generation, false)
    or v_stored_fingerprint is distinct from v_fingerprint
    or (
      not exists (select 1 from skill_lab_private.practice_library_passage_fragment)
      and exists (
        select 1 from public.passages p
        where p.is_active and p.test_type in ('reading', 'listening')
      )
    );

  if not v_full then
    if not exists (select 1 from skill_lab_private.practice_library_dirty_passage) then
      return;
    end if;

    -- Debounce: wait until edits pause for 30 s, but never more than 3 min.
    if exists (
      select 1
      from skill_lab_private.practice_library_dirty_passage dirty
      having max(dirty.last_requested_at) > now() - interval '30 seconds'
        and min(dirty.first_requested_at) > now() - interval '3 minutes'
    ) then
      return;
    end if;
  end if;

  select
    coalesce(array_agg(dirty.passage_id order by dirty.passage_id), '{}'),
    coalesce(array_agg(dirty.generation order by dirty.passage_id), '{}')
  into v_passage_ids, v_generations
  from skill_lab_private.practice_library_dirty_passage dirty;

  if v_full then
    v_changed := skill_lab_private.rebuild_practice_library_fragments(array(
      select p.id
      from public.passages p
      where p.is_active and p.test_type in ('reading', 'listening')
      union
      select fragment.passage_id
      from skill_lab_private.practice_library_passage_fragment fragment
      union
      select unnest(v_passage_ids)
    ));
  else
    v_changed := skill_lab_private.rebuild_practice_library_fragments(v_passage_ids);
  end if;

  if v_full or v_changed > 0 then
    perform skill_lab_private.write_practice_library_catalogue_cache();
    perform skill_lab_private.refresh_practice_library_dashboard_cache();
  end if;

  -- Consume only the marks this run saw. A passage re-marked meanwhile has a
  -- new generation and stays dirty for the next run.
  delete from skill_lab_private.practice_library_dirty_passage dirty
  using unnest(v_passage_ids, v_generations) as consumed(passage_id, generation)
  where dirty.passage_id = consumed.passage_id
    and dirty.generation = consumed.generation;

  if v_full then
    update skill_lab_private.practice_library_cache_refresh_state
    set refreshed_generation = greatest(refreshed_generation, v_requested_generation),
        source_columns_fingerprint = v_fingerprint,
        updated_at = now()
    where singleton;
  end if;
end;
$function$;

revoke all on function skill_lab_private.refresh_practice_library_caches_if_dirty()
  from public, anon, authenticated;

-- The skill-lab edge function caches practice_library_catalogue_static for
-- 30 min under this version. Computed from the live tables, the version could
-- move before the cache was rebuilt, and an isolate would then keep the old
-- catalogue under the new version. Derive it from the cache rows themselves:
-- it now changes exactly when the served catalogue changes. Same signature,
-- same {tier, version} shape, still volatile and service_role only.
create or replace function public.practice_library_catalogue_version(p_auth uuid)
returns jsonb
language sql
volatile
security definer
set search_path to ''
as $function$
  with learner as (
    select skill_lab_private.tier(u.id) as tier
    from public.users u
    where u.auth_id = p_auth
  )
  select jsonb_build_object(
    'tier', l.tier,
    'version', md5(concat_ws(
      '|',
      l.tier,
      (
        select string_agg(
          cache.include_explanations::text || ':' || cache.refreshed_at::text,
          ',' order by cache.include_explanations
        )
        from skill_lab_private.practice_library_catalogue_cache cache
        where cache.tier = l.tier
      )
    ))
  )
  from learner l;
$function$;

-- Nothing reads the free dashboard row (practice_library_dashboard_groups_v2
-- skips it), and it is no longer refreshed.
delete from skill_lab_private.practice_library_dashboard_cache where tier = 'free';

-- Fill the fragments on the next cron run. Until then the existing caches keep
-- serving, so this migration does no heavy work itself.
update skill_lab_private.practice_library_cache_refresh_state
set requested_generation = requested_generation + 1,
    updated_at = now()
where singleton;
