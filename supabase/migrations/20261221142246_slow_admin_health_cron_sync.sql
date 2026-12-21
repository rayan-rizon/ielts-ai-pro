-- The admin health page only needs cron history fresher than its 5-minute
-- staleness check. Every minute it rewrote scheduled_cron_runs 1,440 times a
-- day; every 2 minutes keeps the page green with half the churn.
select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'sync-admin-health-cron-history'),
  schedule := '*/2 * * * *'
);
