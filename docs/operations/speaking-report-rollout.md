# Speaking report rollout

## Last-credit fix

Apply `20261128222547_speaking_report_use_existing_start_credit.sql` by itself. In staging, start an attempt with exactly one Speaking credit left, finish marking, and generate answer feedback. Confirm that the learner has zero credits afterward and that another attempt cannot start.

## Private recording playback

1. Create the private `ielts-speaking-audio` R2 bucket. Disable public access, leave it disconnected from custom domains, and configure an eight-day object lifecycle rule. Create a bucket-scoped object read/write credential.
2. Set the Edge Function secrets `CLOUDFLARE_ACCOUNT_ID`, `R2_SPEAKING_BUCKET`, `R2_SPEAKING_ACCESS_KEY_ID` and `R2_SPEAKING_SECRET_ACCESS_KEY`. Set `SPEAKING_AUDIO_CLEANUP_SECRET` and put the same value in the Vault secret `speaking_audio_cleanup_secret`. The cron migration uses Vault's `project_url`.
3. Apply the recording-retention and cron migrations. Deploy `processSpeakingSessionV2`, `speaking-audio` and `speaking-audio-cleanup`. Start with `SPEAKING_AUDIO_ROLLOUT=off`.
4. Turn on `VITE_SPEAKING_REPORT_AUDIO` and `VITE_SPEAKING_AUDIO_HEALTH` in staging. Set the server rollout to `admin`. Verify recording, seeking, expiry, cleanup, and cross-account denial with synthetic learner accounts. Check Safari and iPhone playback of recordings from both web and native clients.
5. Check the Speaking recordings tile for overdue files and the last successful cleanup. Monitor cleanup for 48 hours before allowing all learners to save recordings.

Support can expire all retained recordings for a verified user with the service-only `expire_speaking_audio(p_user_id)` RPC. The scheduled cleanup removes the files. Turning off the recording rollout stops new saves. Keep the read and cleanup endpoints running while retained files exist.

## Language and answer feedback

Apply hosted flag changes from a clean working directory with an explicit
`--project-ref`. The Supabase CLI also uploads any secrets resolved from
`[edge_runtime.secrets]`, so keep provider credentials in the ignored local
Edge environment file and manage the hosted credentials separately.

Apply `20261128223126_speaking_report_translation_credits.sql` before turning on the new marking and translation code. Deploy `evaluateSpeakingTest`, `generateDetailedSpeakingFeedback` and `speaking-report-assist`. Set `SPEAKING_REPORT_LANGUAGE=on` on the Edge Functions and `VITE_SPEAKING_REPORT_TRANSLATION=on` in the staging web build. Set `SPEAKING_AUTO_FEEDBACK=on` to generate answer feedback once for new reports.

With synthetic learners, verify that the first language prompt appears before marking and that a newly marked report uses its saved language. Check a historical report, a language already translated, a new translation at 0.15 credits, concurrent requests, a failed translation and a PDF export. Verify that new answer feedback can arrive without a second charge. Measure one approved representative provider translation before rollout.

Once any 0.15-credit use is recorded, keep the decimal quota migration in place. Turning off `SPEAKING_REPORT_LANGUAGE` stops new translation and comparison requests. Turning off `SPEAKING_AUTO_FEEDBACK` stops automatic answer feedback generation.

Enable `EXPO_PUBLIC_SPEAKING_REPORT_V2` in the native staging app after the same backend is available. Verify the iOS and Android report flow on devices and update the store privacy declarations before releasing the app.
