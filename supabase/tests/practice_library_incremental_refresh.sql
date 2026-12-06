-- Run on an isolated database with migrations applied. Fixtures roll back.
-- The incremental Practice Lab refresh must serve exactly what the full
-- builder would, only rebuild what changed, and never let the catalogue
-- version move ahead of the cached catalogue.
begin;

create function pg_temp.age_dirty_marks() returns void language sql as $$
  update skill_lab_private.practice_library_dirty_passage
  set first_requested_at = first_requested_at - interval '10 minutes',
      last_requested_at = last_requested_at - interval '10 minutes';
$$;

create function pg_temp.catalogue_matches_builder() returns boolean language sql as $$
  select count(*) = 6 and bool_and(
    cache.payload = skill_lab_private.build_practice_library_catalogue(cache.tier, cache.include_explanations)
  )
  from skill_lab_private.practice_library_catalogue_cache cache;
$$;

create function pg_temp.version_of(p_auth uuid) returns text language sql as $$
  select public.practice_library_catalogue_version(p_auth) ->> 'version';
$$;

insert into auth.users (id, email)
values ('95100000-0000-4000-8000-000000000001', 'incremental-refresh@example.invalid');
insert into public.users (auth_id, email, full_name, subscription_tier, subscription_end_date)
values ('95100000-0000-4000-8000-000000000001', 'incremental-refresh@example.invalid',
  'Incremental refresh fixture', 'pro', now() + interval '1 day')
on conflict (auth_id) do update set
  subscription_tier = excluded.subscription_tier,
  subscription_end_date = excluded.subscription_end_date;

-- Settle whatever state the database is in, so the checks below start clean.
select skill_lab_private.refresh_practice_library_catalogue_cache();
select pg_temp.age_dirty_marks();
select skill_lab_private.refresh_practice_library_caches_if_dirty();

create temp table version_before_edit on commit drop as
select pg_temp.version_of('95100000-0000-4000-8000-000000000001') as version;

insert into public.passages (id, title, test_type, test_format, topic, is_active, access_tier, content, audio_url) values
  ('95200000-0000-4000-8000-000000000001', 'Incremental listening', 'listening', 'academic', 'fixture', true, 'free', '[{"section_number":1,"audio_url":"/a.mp3"}]', '/fixture.mp3'),
  ('95200000-0000-4000-8000-000000000002', 'Incremental reading', 'reading', 'academic', 'fixture', true, 'pro', 'Original passage', null),
  ('95200000-0000-4000-8000-000000000003', 'Incremental writing', 'writing', 'academic', 'fixture', true, 'free', 'Prompt', null),
  ('95200000-0000-4000-8000-000000000004', 'Incremental premium', 'reading', 'academic', 'fixture', true, 'premium', 'Premium passage', null);
insert into public.questions (id, passage_id, type, question_text, section, question_number, explanation) values
  ('95300000-0000-4000-8000-000000000001', '95200000-0000-4000-8000-000000000001', 'multiple_choice', 'Q1', 1, 1, 'why'),
  ('95300000-0000-4000-8000-000000000002', '95200000-0000-4000-8000-000000000002', 'multiple_choice', 'Q2', 1, 2, 'why');

do $$
declare
  learner constant uuid := '95100000-0000-4000-8000-000000000001';
  v_before text := (select version from version_before_edit);
begin
  -- 1. Changes are recorded per reading/listening passage, not per writing test.
  assert exists (
    select 1 from skill_lab_private.practice_library_dirty_passage
    where passage_id = '95200000-0000-4000-8000-000000000002'
  ), 'inserted reading passages are marked dirty';
  assert not exists (
    select 1 from skill_lab_private.practice_library_dirty_passage
    where passage_id = '95200000-0000-4000-8000-000000000003'
  ), 'writing passages are not marked';

  -- 2. Debounce: a fresh edit is not processed yet, and the version learners
  --    see does not move ahead of the cache they would be served.
  perform skill_lab_private.refresh_practice_library_caches_if_dirty();
  assert exists (select 1 from skill_lab_private.practice_library_dirty_passage),
    'fresh marks wait for the quiet period';
  assert pg_temp.version_of(learner) = v_before,
    'version is unchanged while the cache is unchanged';

  -- 3. After the quiet period the cache catches up and the version moves.
  perform pg_temp.age_dirty_marks();
  perform skill_lab_private.refresh_practice_library_caches_if_dirty();
  assert not exists (select 1 from skill_lab_private.practice_library_dirty_passage),
    'a refresh consumes the marks it saw';
  assert pg_temp.catalogue_matches_builder(), 'every cached tier equals the full builder';
  assert pg_temp.version_of(learner) <> v_before, 'version moves once the cache changed';
  assert (
    select payload -> 'passages' @> '[{"id":"95200000-0000-4000-8000-000000000002"}]'
    from skill_lab_private.practice_library_catalogue_cache
    where tier = 'pro' and include_explanations
  ), 'pro sees the pro passage';
  assert not (
    select payload -> 'passages' @> '[{"id":"95200000-0000-4000-8000-000000000002"}]'
    from skill_lab_private.practice_library_catalogue_cache
    where tier = 'free' and include_explanations
  ), 'free does not see the pro passage';
  assert not (
    select payload -> 'passages' @> '[{"id":"95200000-0000-4000-8000-000000000004"}]'
    from skill_lab_private.practice_library_catalogue_cache
    where tier = 'pro' and not include_explanations
  ), 'pro does not see the premium passage';
  assert (
    select payload = public.practice_library_dashboard_groups_uncached(learner)
    from skill_lab_private.practice_library_dashboard_cache
    where tier = 'pro'
  ), 'pro dashboard cache equals the uncached groups';
end $$;

-- 4. A touch that changes nothing served leaves the cache and version alone.
do $$
declare
  learner constant uuid := '95100000-0000-4000-8000-000000000001';
  v_before text := pg_temp.version_of(learner);
  v_rows text := (
    select string_agg(ctid::text, ',' order by tier, include_explanations)
    from skill_lab_private.practice_library_catalogue_cache
  );
  v_fragment tid := (
    select ctid from skill_lab_private.practice_library_passage_fragment
    where passage_id = '95200000-0000-4000-8000-000000000001'
  );
begin
  update public.passages set updated_at = now() + interval '1 second'
  where id = '95200000-0000-4000-8000-000000000001';
  perform pg_temp.age_dirty_marks();
  perform skill_lab_private.refresh_practice_library_caches_if_dirty();
  assert (
    select string_agg(ctid::text, ',' order by tier, include_explanations)
    from skill_lab_private.practice_library_catalogue_cache
  ) = v_rows, 'unchanged payloads are not rewritten';
  assert (
    select ctid from skill_lab_private.practice_library_passage_fragment
    where passage_id = '95200000-0000-4000-8000-000000000001'
  ) = v_fragment, 'an unchanged fragment is not rewritten';
  assert pg_temp.version_of(learner) = v_before, 'touch-only edits keep the version';
end $$;

-- 4b. Editing a premium-only test rewrites only the premium rows: free and pro
--     learners keep their catalogue rows and their version.
do $$
declare
  learner constant uuid := '95100000-0000-4000-8000-000000000001';
  v_before text := pg_temp.version_of(learner);
  v_rows text := (
    select string_agg(ctid::text, ',' order by tier, include_explanations)
    from skill_lab_private.practice_library_catalogue_cache
    where tier in ('free', 'pro')
  );
begin
  update public.passages set title = 'Incremental premium edited'
  where id = '95200000-0000-4000-8000-000000000004';
  perform pg_temp.age_dirty_marks();
  perform skill_lab_private.refresh_practice_library_caches_if_dirty();
  assert pg_temp.catalogue_matches_builder(), 'premium edit reaches the premium rows';
  assert (
    select string_agg(ctid::text, ',' order by tier, include_explanations)
    from skill_lab_private.practice_library_catalogue_cache
    where tier in ('free', 'pro')
  ) = v_rows, 'free and pro rows are not rewritten for a premium-only edit';
  assert pg_temp.version_of(learner) = v_before, 'pro version is unchanged by a premium-only edit';
end $$;

-- 5. Question edits and deactivation are applied incrementally.
create temp table version_before_step_5 on commit drop as
select pg_temp.version_of('95100000-0000-4000-8000-000000000001') as version;

update public.questions set explanation = 'changed' where id = '95300000-0000-4000-8000-000000000001';
update public.passages set is_active = false where id = '95200000-0000-4000-8000-000000000002';

do $$
begin
  perform pg_temp.age_dirty_marks();
  perform skill_lab_private.refresh_practice_library_caches_if_dirty();
  assert pg_temp.catalogue_matches_builder(), 'caches equal the full builder after edits';
  assert not exists (
    select 1 from skill_lab_private.practice_library_passage_fragment
    where passage_id = '95200000-0000-4000-8000-000000000002'
  ), 'deactivated passages leave the catalogue';
  assert pg_temp.version_of('95100000-0000-4000-8000-000000000001')
    <> (select version from version_before_step_5),
    'the version moves on every cache change, even within one transaction';
end $$;

-- 6. A new column changes every serialised row, not only edited ones.
alter table public.questions add column incremental_refresh_probe text default 'probe';

do $$
begin
  perform skill_lab_private.refresh_practice_library_caches_if_dirty();
  assert pg_temp.catalogue_matches_builder(), 'a column change triggers a full rebuild';
end $$;

-- 7. Client roles cannot reach the private storage.
do $$
begin
  assert not has_table_privilege('authenticated', 'skill_lab_private.practice_library_passage_fragment', 'SELECT');
  assert not has_table_privilege('authenticated', 'skill_lab_private.practice_library_dirty_passage', 'SELECT');
  assert not has_function_privilege('authenticated', 'public.practice_library_catalogue_version(uuid)', 'EXECUTE');
  assert has_function_privilege('service_role', 'public.practice_library_catalogue_version(uuid)', 'EXECUTE');
end $$;

rollback;
