-- German ('de') joins the report languages offered for the Writing and Speaking
-- reports. The list must match supabase/functions/_shared/reportLanguages.ts.

alter table public.writing_report_languages
  drop constraint writing_report_languages_language_check,
  add constraint writing_report_languages_language_check
    check (language in ('en','bn','id','hi','uz','ru','ur','fa','de'));

alter table public.speaking_report_languages
  drop constraint speaking_report_languages_language_check,
  add constraint speaking_report_languages_language_check
    check (language in ('en','bn','id','hi','uz','ru','ur','fa','de'));

create or replace function public.assign_writing_report_language(p_profile_id uuid,p_session_id uuid,p_task text,p_version text)
returns text language plpgsql security definer set search_path to '' as $$
declare
  saved_language text;
begin
  select u.settings->>'report_language' into strict saved_language
  from public.test_sessions s
  join public.users u on u.id=s.user_id
  where s.id=p_session_id and s.user_id=p_profile_id and s.test_type='writing';

  if saved_language is null or saved_language not in ('en','bn','id','hi','uz','ru','ur','fa','de') then
    return null;
  end if;
  insert into public.writing_report_languages(session_id,task,report_version,language)
  values(p_session_id,p_task,p_version,saved_language) on conflict do nothing;
  return (select r.language from public.writing_report_languages r
    where r.session_id=p_session_id and r.task=p_task and r.report_version=p_version);
end
$$;
revoke all on function public.assign_writing_report_language(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.assign_writing_report_language(uuid,uuid,text,text) to service_role;

create or replace function public.assign_speaking_report_language(p_profile_id uuid,p_session_id uuid,p_version text)
returns text language plpgsql security definer set search_path to '' as $$
declare
  saved_language text;
begin
  select u.settings->>'report_language' into strict saved_language
    from public.test_sessions s join public.users u on u.id=s.user_id
    where s.id=p_session_id and s.user_id=p_profile_id and s.test_type='speaking';
  if saved_language in ('en','bn','id','hi','uz','ru','ur','fa','de') then
    insert into public.speaking_report_languages(session_id,report_version,language)
      values(p_session_id,p_version,saved_language) on conflict do nothing;
  end if;
  return (select r.language from public.speaking_report_languages r
    where r.session_id=p_session_id and r.report_version=p_version);
end
$$;
revoke all on function public.assign_speaking_report_language(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.assign_speaking_report_language(uuid,uuid,text) to service_role;
