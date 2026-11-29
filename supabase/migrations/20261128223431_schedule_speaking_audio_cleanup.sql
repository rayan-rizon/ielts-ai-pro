-- The job remains inert until the cleanup token and project URL are in Vault.
select cron.schedule('speaking-audio-cleanup','*/10 * * * *',$job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='project_url') || '/functions/v1/speaking-audio-cleanup',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name='speaking_audio_cleanup_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 180000
  ) where exists(select 1 from vault.decrypted_secrets where name='project_url')
    and exists(select 1 from vault.decrypted_secrets where name='speaking_audio_cleanup_secret');
$job$);
