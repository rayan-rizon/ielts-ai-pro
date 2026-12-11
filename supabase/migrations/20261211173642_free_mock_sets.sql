-- Free learners get the first N full mock sets ("… Mock Test 1" … "Mock Test N")
-- in every skill, on web and mobile. N is an Admin setting on the Free tier
-- row (tier_rate_limits.free_mock_sets): 0 = none, -1 = every set.
--
-- The rule sits in objective_private.can_start_passage, the single gate every
-- Reading/Listening path already uses (start_objective_test, question reads,
-- paired rooms, Practice Lab), so no caller changes. It adds an OR to the Free
-- branch and leaves the newest-free-papers window untouched: Mock papers keep
-- their stored access_tier, so the Cambridge starter window on the web does not
-- move. The lifetime start allowance (reading/listening_test_limit) is checked
-- before this gate in start_objective_test and still applies.
--
-- Writing and Speaking papers have no server-side tier gate today (clients lock
-- them; the monthly evaluation quota is enforced server-side), so clients read
-- free_mock_sets from tier_rate_limits, which authenticated users can select.

alter table public.tier_rate_limits
  add column free_mock_sets integer not null default 0,
  add constraint free_mock_sets_valid check (free_mock_sets >= -1);

comment on column public.tier_rate_limits.free_mock_sets is
  'Free tier only: how many full mock sets (by "Mock Test N" number) are open in every skill. 0 = none, -1 = all.';

update public.tier_rate_limits set free_mock_sets = 2 where tier = 'free';
update public.tier_rate_limits set free_mock_sets = -1 where tier <> 'free';

-- "IELTS Reading Mock Test 12" -> 12; null when the title names no mock set.
create function objective_private.mock_set_number(p_title text)
returns integer language sql immutable set search_path = '' as $$
  select nullif(substring(lower(coalesce(p_title, '')) from 'mock test\s*(\d+)'), '')::integer
$$;
revoke all on function objective_private.mock_set_number(text) from public, anon, authenticated;

create function objective_private.free_mock_set_limit(p_currency text)
returns integer language sql stable set search_path = '' as $$
  select coalesce((
    select free_mock_sets
    from public.tier_rate_limits
    where tier = 'free' and currency in (coalesce(upper(p_currency), 'ALL'), 'ALL')
    order by (currency = coalesce(upper(p_currency), 'ALL')) desc
    limit 1
  ), 0)
$$;
revoke all on function objective_private.free_mock_set_limit(text) from public, anon, authenticated;

create function objective_private.is_free_mock(p_passage uuid, p_user_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1
    from public.passages target
    left join public.users u on u.id = p_user_id
    cross join lateral (
      select objective_private.mock_set_number(target.title) as set_number,
             objective_private.free_mock_set_limit(u.subscription_currency) as set_limit
    ) mock
    where target.id = p_passage
      and target.is_active
      and not coalesce(target.is_official_cambridge, false)
      and mock.set_number is not null
      and mock.set_limit <> 0
      and (mock.set_limit = -1 or mock.set_number <= mock.set_limit)
  )
$$;
revoke all on function objective_private.is_free_mock(uuid, uuid) from public, anon, authenticated;

create or replace function objective_private.can_start_passage(p_passage uuid, p_access text, p_tier text, p_user_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select case p_tier
    when 'premium' then true
    when 'pro' then p_access in ('free', 'pro')
    when 'free' then (p_access = 'free' and objective_private.is_recent_free_test(p_passage, p_user_id))
      or objective_private.is_free_mock(p_passage, p_user_id)
    else false
  end
$$;
