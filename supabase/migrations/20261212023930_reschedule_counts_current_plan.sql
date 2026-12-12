-- The four-hour day limit counted every unfinished activity on the date, across
-- all of the learner's plans. Each plan save inserts a fresh learning_paths row
-- with its own activities, and the older plans' unfinished rows keep their
-- dates, so a day that is empty in the current plan could be refused as
-- "already holds four hours". Count only the moved activity's own plan, which is
-- what the web and mobile clients show and check.
--
-- Additive and compatible: same signature, grants and messages. Every move the
-- previous version allowed is still allowed.

create or replace function public.reschedule_learning_path_activity(
  p_activity_id uuid,
  p_scheduled_date date
)
returns public.learning_path_activities
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_activity public.learning_path_activities;
  v_day text;
  v_used integer;
  v_activity_minutes integer;
  v_path_id uuid;
  v_day_limit constant integer := 240;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_scheduled_date < current_date or p_scheduled_date > current_date + 30 then
    raise exception 'Choose a date within the next 30 days' using errcode = '22023';
  end if;

  v_day := pg_catalog.lower(pg_catalog.to_char(p_scheduled_date, 'FMDay'));
  select activity.estimated_minutes, activity.learning_path_id
  into v_activity_minutes, v_path_id
  from public.learning_path_activities as activity
  where activity.id = p_activity_id
    and activity.user_id = public.get_my_public_user_id();

  if v_activity_minutes is null then
    raise exception 'Activity not found for this user' using errcode = '42501';
  end if;

  select coalesce(pg_catalog.sum(other.estimated_minutes), 0)
  into v_used
  from public.learning_path_activities as other
  where other.user_id = public.get_my_public_user_id()
    and other.learning_path_id is not distinct from v_path_id
    and other.scheduled_date = p_scheduled_date
    and other.id <> p_activity_id
    and other.is_completed = false;

  if v_used + v_activity_minutes > v_day_limit then
    raise exception 'That day already holds four hours of study. Pick another day.' using errcode = '22023';
  end if;

  update public.learning_path_activities as activity
  set scheduled_date = p_scheduled_date,
      scheduled_day = v_day
  where activity.id = p_activity_id
    and activity.user_id = public.get_my_public_user_id()
  returning activity.* into v_activity;

  return v_activity;
end;
$$;

grant execute on function public.reschedule_learning_path_activity(uuid, date) to authenticated;
