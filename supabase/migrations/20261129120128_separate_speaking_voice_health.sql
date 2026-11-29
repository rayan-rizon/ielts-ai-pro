-- Practice and exam voices share a quota endpoint, but have distinct routes.
-- Keep the historical untagged examiner rows and route practice failures
-- exclusively to the speaking sessions card and incident stream.
DO $migration$
DECLARE
  patch record;
  definition text;
BEGIN
  FOR patch IN
    SELECT * FROM (VALUES
      (
        'public.get_platform_health_core_v2(integer)'::regprocedure,
        $old$WHERE created_at >= v_since AND endpoint = 'synthesizeSpeech'
      AND COALESCE(request_metadata->>'reservationStatus', 'completed') <> 'reserved';$old$,
        $new$WHERE created_at >= v_since AND endpoint = 'synthesizeSpeech'
      AND (request_metadata->>'route' IS NULL OR request_metadata->>'route' = 'exam-tts')
      AND COALESCE(request_metadata->>'reservationStatus', 'completed') <> 'reserved';$new$
      ),
      (
        'public.get_platform_health_incidents_core_v2(integer,integer)'::regprocedure,
        $old$WHERE created_at >= v_since AND request_metadata->>'reservationStatus' = 'failed'$old$,
        $new$WHERE created_at >= v_since AND request_metadata->>'reservationStatus' = 'failed'
              AND (endpoint IS DISTINCT FROM 'synthesizeSpeech'
                   OR request_metadata->>'route' IS NULL
                   OR request_metadata->>'route' = 'exam-tts')$new$
      ),
      (
        'public.get_platform_health_core_v9(integer)'::regprocedure,
        $old$'source', 'ai_api_usage synthesizeSpeech rows (cache misses only)',$old$,
        $new$'provider', 'Gemini TTS',
                        'source', 'ai_api_usage examiner synthesis attempts (cache misses only)',$new$
      ),
      (
        'public.get_platform_health_core_v9(integer)'::regprocedure,
        $old$' synthesis attempt(s) failed and fell back to browser speech. Already-cached prompts are unaffected.'$old$,
        $new$' attempt(s) to generate new examiner audio failed. Cached examiner audio can still play.'$new$
      ),
      (
        'public.get_platform_health_core_v16(integer)'::regprocedure,
        $old$      OR (v_voice_lines >= 5 AND v_voice_error_rate >= 25)
$old$,
        ''
      ),
      (
        'public.get_platform_health_core_v16(integer)'::regprocedure,
        $old$WHEN v_voice_errors > 0 THEN v_voice_errors || ' practice coach line(s) fell back to the standard examiner voice.'$old$,
        $new$WHEN v_voice_errors > 0 THEN format(
      '%s of %s practice coach voice generation attempts failed (%s%%).',
      v_voice_errors, v_voice_lines, v_voice_error_rate
    )$new$
      )
    ) AS changes(routine, old_fragment, new_fragment)
  LOOP
    definition := pg_get_functiondef(patch.routine);
    IF length(definition) - length(replace(definition, patch.old_fragment, ''))
      <> length(patch.old_fragment) THEN
      RAISE EXCEPTION 'Expected one matching fragment in %', patch.routine;
    END IF;
    EXECUTE replace(definition, patch.old_fragment, patch.new_fragment);
  END LOOP;
END;
$migration$;
