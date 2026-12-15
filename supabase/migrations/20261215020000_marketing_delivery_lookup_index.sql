-- Resend delivery webhooks look up a delivery by provider_message_id. With no
-- index each lookup scanned the whole table (1.8 s on average in
-- pg_stat_statements). The partial index covers only sent messages.
create index if not exists marketing_deliveries_provider_message_idx
  on public.marketing_deliveries (provider_message_id)
  where provider_message_id is not null;

-- Deliveries are updated several times each (accepted, delivered, viewed,
-- clicked). Vacuum this table sooner than the 20% default so dead rows are
-- reused instead of growing the table.
alter table public.marketing_deliveries set (
  autovacuum_vacuum_scale_factor = 0.02,
  autovacuum_vacuum_threshold = 200,
  autovacuum_analyze_scale_factor = 0.02
);
