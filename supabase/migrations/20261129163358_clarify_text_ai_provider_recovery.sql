-- The usage ledger also serves local QA and billing. Keep local reservations
-- in the ledger while reporting hosted provider health from hosted attempts.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.get_ai_provider_health(integer)'::regprocedure);
  old_filter constant text := 'WHERE created_at >= v_since';
  old_impact constant text := ' requests exhausted their provider chain.';
BEGIN
  IF length(definition) - length(replace(definition, old_filter, '')) <> length(old_filter)
     OR length(definition) - length(replace(definition, old_impact, '')) <> 2 * length(old_impact) THEN
    RAISE EXCEPTION 'Unexpected text AI provider health definition';
  END IF;

  definition := replace(
    definition, old_filter,
    old_filter || E'\n          AND request_metadata->>''usageRuntime'' IS DISTINCT FROM ''local-edge'''
  );
  definition := replace(
    definition, old_impact, ' requests recovered through a fallback after an upstream failure.'
  );
  EXECUTE definition;
END;
$migration$;
