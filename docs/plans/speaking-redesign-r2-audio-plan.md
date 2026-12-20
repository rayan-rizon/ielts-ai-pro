# Speaking report redesign, 24-hour / 7-day audio in R2, Writing-style translation

Revised 2026-11-29 against commit `72c44a02`. **Planning only: nothing is built,
deployed or changed.** This repo is public, so usage figures are kept out of it.

## 1. Read this first: the design

The report must follow the **Speaking report v2** board of the design
**Feedback Report Redesign**. Look at it before reading on.

- **Live:** https://claude.ai/artifact/AN9NDqM4Xqf9p7imgX4mQS (private, the
  owner's). Read it with the `Artifact` tool, not WebFetch or curl:
  `action: "read"`, that `url`, `paths: ["project/canvas.json",
"project/Main.dc.html", "project/Writing.dc.html"]`. `Main` is Speaking.
  Version read: `1795796522-a095`. If it is newer, the live one wins; tell the owner.
- **Copy beside this plan** (untracked, so a new worktree will not have it):
  `speaking-report-design/`. It is no longer in this folder; use the live artifact.

| File                   | Shows                                                        |
| ---------------------- | ------------------------------------------------------------ |
| `speaking-en-1280.png` | Desktop, English. The main reference                         |
| `speaking-bn-1280.png` | Bangla, with the language note                               |
| `speaking-en-390.png`  | Phone width (left 390 px; the black strip is not part of it) |
| `writing-en-1280.png`  | The sister Writing board, already shipped in the product     |
| `*-board.dc.html`      | Board source: spacing, colours, copy in en, bn, ru, uz       |

Rules for using it:

- Compare **every card**, not only the ones this plan names. On Writing, the owner
  had to point out a missed card.
- Its learner data is invented.
- It shows layout, order and wording. Build with the Learner Panel system
  (`.claude/skills/learner-panel-design/SKILL.md`) and the look of the **shipped**
  Writing report, not the board's own fonts or raw colours. Add dark mode, which
  the board lacks.
- To redraw it, save the artifact's `artifact-type/dc-runtime.js` as `support.js`
  beside a copy of the board and open it in a browser (it loads React from jsDelivr).

## 2. Goal and the owner's decisions

A learner opens a Speaking report, hears their own answers next to the
corrections, and reads the explanations in their own language. Free keeps
recordings 24 hours, Pro and Premium 7 days.

| Topic                  | Decision                                                                          |
| ---------------------- | --------------------------------------------------------------------------------- |
| Replay                 | On each answer, as on the design                                                  |
| Scope                  | The report. Test room and list page stay as they are                              |
| Phone app              | Same report and replay, after the web                                             |
| Languages              | The same 8 as Writing                                                             |
| **Translation credit** | **Follow Writing's credit system** (§9). Replaces the earlier "free for everyone" |
| Where 0.15 comes from  | The owner measured what a real Writing translation costs                          |
| Audio notice           | One tiny line below the report. No start-screen line                              |
| Audio controls         | Note only. No delete button, no off switch                                        |
| Plan change            | Upgrading extends live recordings. Downgrading never shortens                     |
| "Hear it spoken"       | Later                                                                             |
| **Answer feedback**    | Created automatically with each new report (§8.3)                                 |
| **Stronger version**   | Under every answer, at the learner's next band, keeping their own facts (§8.5)    |
| **Better words**       | From the learner's own answers, saveable to the word list (§8.6)                  |

The last three came from a second look at the IELTSNexa report. The board shows
neither a per-answer stronger version nor a Speaking word card: **add both anyway.**

Not chosen, so not planned: download, re-marking from audio, staff playback,
recorded retries, progress across attempts. Also not added from that review: a
translation tone rule, and an exact expiry date in place of the countdown. Rejected:
filler and pause counts, six "communication pillars", repeated "too short" cards,
time markers, a separate accuracy panel and a session rating.

**Accepted:** someone who quits mid-test is recorded without seeing the notice.
The Privacy Policy and support deletion are the cover.

**Accepted with "follow Writing":** a Speaking credit is a whole test, with no
exception. A Free learner has 2 a month. One test uses 1.00 and one extra language
0.15, which leaves 0.85: not enough to start the second test. The owner was told
this and said to follow the credit system. Add no "protect the test" rule, and do
not ask again.

## 3. Before building

1. **Live bug, fix first, separately.** A test is charged at start. Marking and
   answer feedback then reserve against the same allowance, which only passes while
   a whole credit is left. So the test that uses the last credit is refused marking
   (HTTP 429). For Free, that is the second test of the month. Confirmed from the
   live SQL functions, session records and 429 responses; not reproduced on screen.
   Proposed as its own session, "Fix Free users' 2nd Speaking report being refused"
   (not started when this was written; check). §9.4 changes the same SQL, so it
   must come after the fix and keep it fixed.
2. **Saved answers lack data the design needs** (§8.2).
3. **Answer feedback is on demand today.** It exists only after the learner taps
   _Get answer feedback_ (`generateDetailedSpeakingFeedback`), and very few recent
   reports have it. This plan makes it automatic (§8.3), which depends on item 1.
   Every card must still work while it is loading, missing or failed.
4. **Check the tree.** Compare live function source with git HEAD before any
   deploy. Check migration history; no blind `db push`. Deploy only named functions.
   **Never deploy the repo `generateDetailedFeedback`.** Pushing `main` releases the
   site. The app repo had another session's uncommitted Writing-translation work.

## 4. What happens today

- **No Speaking audio is stored.** `processSpeakingSessionV2` takes one multipart
  upload per answer, transcribes it, optionally scores pronunciation from a short
  WAV sample, and drops the bytes.
- **Web format:** `audio/webm;codecs=opus`, else `audio/mp4`; 24 kbps requested;
  120 s per answer. **App:** 16 kHz mono WAV, about 256 kbps.
- **Server limits:** 5 MB per answer; the database caps an answer at 120 s.
- **The existing R2 bucket is public** (`media.ieltsai.pro`). Learner audio must
  never go there.
- Skill Lab keeps WAVs in a private _Supabase_ bucket, registers each before
  upload and deletes them hourly. Same pattern, different store.
- The Privacy Policy already lists R2 for "audio file storage" with no period.
- Learners can delete their own `test_sessions` rows (RLS `sessions_all_policy`);
  account deletion cascades. A cascading audio table would strand files in R2.
- The v2 plan (removed, see git history) shipped 2026-10-12. This plan replaces its layout
  and keeps its rules-based top fix, drills and free re-answer.

## 5. Audio approaches

| Question | Chosen                                                       | Rejected, and why                                                                                                         |
| -------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Upload   | **Server saves the bytes it already receives**               | Direct to R2: learner uploads twice, bucket CORS, wider CSP, orphans. Worker binding: second auth path and deploy surface |
| Playback | **Short-lived signed URL from R2** (no egress fee)           | Public URL: not private. Edge Function stream: pays egress twice, `<audio>` cannot send auth                              |
| Expiry   | **Database expiry + cleanup job + 8-day lifecycle backstop** | Lifecycle only: whole days, removal can lag 24 h, upgrade would copy files                                                |

## 6. Audio storage

### 6.1 Bucket and secrets

- New bucket `ielts-speaking-audio`: **no custom domain, r2.dev disabled**,
  location hint near the Supabase region. Lifecycle: delete after 8 days.
- New token for this bucket only. Secrets `R2_SPEAKING_BUCKET`,
  `R2_SPEAKING_ACCESS_KEY_ID`, `R2_SPEAKING_SECRET_ACCESS_KEY`. No default bucket
  name: if one is missing, saving is off. Never fall back to the public bucket.
- Add `delete` and `presignGet` to `_shared/r2Objects.ts`.
- Key `a/<random uuid>.<webm|m4a|wav>`, with no user or session ID.

### 6.2 Table `speaking_audio_clips` (service role only; RLS on, no policies)

`id`, `turn_id` (unique), `test_session_id`, `user_id`, `part`, `object_key`
(unique), `content_type`, `byte_size`, `duration_ms`, `peaks smallint[]` (48),
`status` (`pending`/`ready`), `created_at`, `expires_at`, `deleted_at`,
`delete_reason`.

- **No foreign keys**, so deleting a session or user cannot erase the record of a
  file that still exists.
- A `BEFORE DELETE` trigger on `test_sessions` sets that session's clips to
  `expires_at = now()`. Account deletion cascades through it.
- Never put keys or URLs in `test_sessions.content_data`; learners can edit it.
- Deleted rows stay as markers so the report can say "deleted". Purge rows whose
  session is gone once the file is deleted.

### 6.3 Saving

In `processSpeakingSessionV2`, only after a turn is finalised and is a valid answer:

1. Flag `SPEAKING_AUDIO_ROLLOUT` (`off`/`admin`/`all`).
2. The client sent `audioKeep=1`. Only versions with the player and notice send it,
   so old app builds and cached web bundles save nothing.
3. In `EdgeRuntime.waitUntil`: insert `pending`, upload with
   `Cache-Control: private, no-store`, mark `ready`.

A storage failure never fails or delays the turn. A retried request returns the
cached response early. Accept webm, mp4 and WAV with a signature check; keep the
5 MB cap. Do **not** store the pronunciation sample.

### 6.4 How long

| Who                                      | Kept from when the answer was recorded |
| ---------------------------------------- | -------------------------------------- |
| Free                                     | 24 hours                               |
| Pro, Premium, institution learner, admin | 7 days                                 |

Resolve with `institution_learner_profiles` and `entitled_subscription_tier`.
**Upgrade extends** with no payment-code hooks: before deleting, and before
playback, one SQL function sets
`expires_at = greatest(expires_at, created_at + 7 days)` for undeleted clips of
currently paid learners. It only lengthens. It skips deleted sessions.

### 6.5 Enforcing expiry

1. Playback refuses from the exact second of `expires_at`.
2. New `speaking-audio-cleanup`, `pg_cron` every 10 minutes, secret in Vault:
   extend, select expired and `pending` rows over 1 h old, delete, set
   `deleted_at`. Batches of 200; one failure does not stop the rest.
3. The 8-day lifecycle rule catches bugs and orphans. R2 may take 24 h more, so
   the worst case with the job fully broken is about 9 days.

Admin health: undeleted clips over 1 h late (alert), failed saves, last success.

| Event                       | Result                                                                  |
| --------------------------- | ----------------------------------------------------------------------- |
| Expiry                      | Unplayable at once; normally erased within 10 minutes                   |
| Test or account deleted     | Expired by the trigger; erased on the next run                          |
| Downgrade, refund, plan end | Existing clips keep their date; new ones get 24 h                       |
| Email request               | Support runs service-only `expire_speaking_audio(user_id)`; document it |

## 7. Playback, optimisation and CSP

- New `speaking-audio`: signed in, `POST {sessionId}`, **owner only**, rate
  limited, `no-store`. Returns `state` (`available`/`expired`/`none`), `expiresAt`,
  and per clip `turnId`, `part`, `durationMs`, `peaks`, `contentType`, `url`.
- URL life: 10 minutes or the time left, if shorter. It is a bearer link until
  then. On a playback error, refetch once. If a clip is `pending`, retry once.
- Use `new Audio()`, not an `<audio>` element in the page. Keep URLs out of logs,
  Sentry, PostHog and Clarity.
- No second upload and no added wait. Web stays at 24 kbps. Only valid answers.
- The device computes the 48 waveform bars and sends `audioPeaks` (server checks
  range). Without them, show a plain progress bar. Take duration from the database;
  recorder WebM often lacks it. Load audio only on Play.
- App WAV is stored as received. The same bytes feed transcription and
  pronunciation, so test compression separately; revisit at 5 GB stored.
- CSP: add only
  `https://<R2 account id>.r2.cloudflarestorage.com/ielts-speaking-audio/` to
  `media-src` in `cloudflare/routes.json`. No `connect-src` or bucket CORS change.
  **Verify** the account ID against `cloudflare/wrangler.jsonc`. No Meta Open
  Bridge hosts.

## 8. Report redesign

### 8.1 Card by card (design order)

Paths: `W/` = `src/features/testing/writing/report/`,
`S/` = `src/features/testing/speaking/`. "Feedback" means the per-answer feedback
(§8.3).

| #   | Card on the board                                                                                                                                                                                                                        | Data                                                                                  | Reuse / new work                                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Top bar: back, **Report language**, Download PDF                                                                                                                                                                                         | Saved language                                                                        | `W/components/ReportToolbar` picker with Speaking cost and strings                                                                                              |
| 2   | Dark result card: title and date, big band, change from last test, "What the examiner noticed", ladder with target and Band 8, lowest in amber "Holding you back"                                                                        | `finalEvaluation.overallBand`, four criteria, `.feedback`; `target_band_score`        | Extract the ladder and legend from `W/components/ResultSlip` (local functions today). New Speaking last-band query like `W/useLastBand`, owner named explicitly |
| 3   | Language note when not English                                                                                                                                                                                                           | Translation state                                                                     | `LanguageNotice` states (§9.3)                                                                                                                                  |
| 4a  | One fix: headline, `criterion 5.5 → 7.0`, "What you do now" / "What band 7 sounds like"                                                                                                                                                  | `deriveTopFix` (`title`, `body`, `evidence`, `criterion`, `answer`); `bandGoal` logic | Shape of `W/components/FocusCard`. New: Speaking target descriptions, 8 languages. `general` fallback has no answer: hide compare                               |
| 4b  | Compare: "You said" with marks, words · time, **Play my answer** / Band 7 or 8 sample, numbered highlights, "Why this is band 7"                                                                                                         | Fix answer, clip, new sample                                                          | New `model` operation (§9.5). Layout from `W/components/CompareSection`. **Omit "Hear it spoken"**                                                              |
| 4c  | **Answer it again** under compare                                                                                                                                                                                                        | Re-answer                                                                             | Existing `RehearsalPanel`. State only the checks `checkRehearsal` really does                                                                                   |
| 5   | Side: What's already working                                                                                                                                                                                                             | `finalEvaluation.strengths`                                                           | `StrengthsCard` look                                                                                                                                            |
| 6   | Side: How you spoke (Time, Pace, Clarity)                                                                                                                                                                                                | `buildDelivery`                                                                       | Needs durations (§8.2). Clarity needs pronunciation data, often absent. Hide any empty figure                                                                   |
| 7   | Side: answer length by part, bars, dashed target, tap to open                                                                                                                                                                            | `lengthRatio`, `LENGTH_TARGETS`                                                       | Rebuild `AnswerLengthMap` to match                                                                                                                              |
| 8   | Every answer: part tabs **with part band**; open answer: pills, **player**, marked transcript, corrections, **Stronger version** (collapsed, not on the board, §8.5), Answer it again, last try; other rows closed with words and status | `partScores`, answers, feedback, clips, `reportPractice.reanswers`                    | `AnswersSection`, `AnswerCard`; `W/components/SlidingTabs`. No band pill if null                                                                                |
| 8b  | **Better words** (not on the Speaking board, §8.6)                                                                                                                                                                                       | Answer feedback                                                                       | Look of `WordSwaps` in `W/components/PracticeNext`; share the word-save hook                                                                                    |
| 9   | Practise next: three numbered drills, minutes, action, **Add all to my study plan**                                                                                                                                                      | `selectPracticeDrills`                                                                | `W/components/PracticeNext`, `AddToPlan`, `usePlanPractice` are Writing-coupled: parametrise. Pro/Premium only, as Writing                                      |
| 10  | Ask Ava, Take another speaking test                                                                                                                                                                                                      | Existing                                                                              | Keep                                                                                                                                                            |
| 11  | Disclaimer, then **tiny audio note** (not on the board)                                                                                                                                                                                  | `speaking-audio`                                                                      | New                                                                                                                                                             |

Order on desktop: 1, 2, 3, then 4 (wide) beside 5–7, then 8, 8b, 9, 10, 11. On a phone,
one column in that order. Move generic pieces to a shared folder instead of
importing across skills. Writing must look and behave the same; its tests stay green.
Also cover insufficient evidence, loading, errors, 375 px and keyboard use.

### 8.2 Two data fixes

- Saved `allPartsConversation` entries hold only `speaker` and `text`:
  `evaluateSpeakingTest` rebuilds it with `buildAuthoritativeV2Conversation` and
  selects neither `id` nor `audio_duration_ms`. Select both and add `turnId` and
  `durationMs` to learner entries. `extractAnswers` already reads `durationMs`;
  make it collect `turnIds[]` for merged answers. The text sent for marking must
  not change. Never match clips by text.
- Old reports have neither: measure length by words, hide time and pace, no player.
- There is no `summary` field. "What the examiner noticed" is
  `finalEvaluation.feedback`.

### 8.3 Automatic answer feedback

Create it **once** with each new report, at no credit cost to the learner. It needs
the §3 fix first, or the learner's last-credit report is refused.

- Start it when a report with a successful marking opens and has no feedback:
  straight after the test, or later if they left. Never for insufficient evidence.
- **New reports only:** `finalEvaluation.generatedAt` after the release time. Older
  reports keep the button. No backfill.
- One paid run per marking. The function already returns saved feedback, or the
  stored result of a completed reservation, without a second call. A "still
  running" reply is loading, not failure: check again, with a limit.
- **No automatic retry after a failure.** A failed reservation can be reserved
  again, so reopening would pay again. Send `automatic: true` and have the server
  refuse it when that marking already has a failed attempt. _Try again_ stays manual.
- Save through the `useDeepDive` path. The fallback `handleGenerateDetailed` in
  `SpeakingReport` calls the function and neither shows nor saves the result; fix or
  remove it.
- The rest of the report shows at once. Cards fill in when feedback arrives.
- Keep the function's burst and quota protections.

| Card                | Loading, missing or failed        | With feedback                                 |
| ------------------- | --------------------------------- | --------------------------------------------- |
| Compare, "You said" | Plain transcript, player          | Corrections marked                            |
| Answer rows         | Transcript, player, length status | Pills, corrections, stronger version          |
| One fix             | From length and scores            | Can also use grammar, reason and example tags |
| Better words        | Hidden                            | Shown if any are valid                        |

**Wait before comparing.** Feedback can change which answer `deriveTopFix` picks.
While it loads, show the compare area as loading; choose the answer and load a band
sample only once feedback is ready, missing (old report) or failed.

### 8.4 Audio states

```text
Available     [▶] ▮▮▮▮▮▯▯▯▯▯▯  0:06 / 0:18
Loading       [◌] ▯▯▯▯▯▯▯▯▯▯▯  0:18
Deleted       (no player)  "Recording deleted"
Never saved   (nothing)
Can't play    "This device can't play this recording. Open it on ieltsai.pro."
Failed        [↻] "Couldn't load the recording"

Tiny note below the report, from the earliest live clip:
  Free     Recordings are deleted in 23 hours.
  Paid     Recordings are deleted in 6 days.
  After    Recordings have been deleted. Free keeps them 24 hours, Pro 7 days.
```

"Play my answer" and the row player use one player; only one clip plays at a time.
The PDF has no audio and no note.

### 8.5 Stronger version under every answer

The shipped report already shows it once feedback exists. **Keep it**, collapsed,
in each open answer, with its one-line "why".

- **Level:** today the prompt asks for **Band 9**. Use `bandGoal`: 7 or 8 from the
  saved overall band and `target_band_score`, both read **by the server**. Label it
  "Stronger version · Band 7". At 8 or above there is none: allow an empty
  `suggestedAnswer` and hide the block; corrections stay.
- **The learner's own facts:** add a prompt rule. Keep their opinion, yes or no,
  and every fact they gave. Improve language and organisation. Where a reason or
  example is needed, keep it small and consistent with what they said; never add a
  history, habit or opinion that contradicts or replaces theirs. The current prompt
  has no such rule. Label the text as a sample.
- **One target-level text per answer.** For the fix answer, the compare card's
  target-level sample **is** this saved text: `model` (§9.5) returns only its "why"
  points and highlights. It writes new text only for the other level, or when
  there is no new-format feedback.
- Stronger versions stay in English; "why" is translated. Keep them in the PDF.
- **Do not change `FEEDBACK_EVALUATOR_VERSION`.** Writing and Speaking marking
  share it, and saved reports are matched on it. Mark the new shape with its own
  field, such as `answerFeedbackFormat: 2`, plus the level used. Older saved
  feedback (Band 9) still shows, with no band label, and is not regenerated.

### 8.6 Better words to save

- From the **same** answer-feedback call. No new route.
- Per answer, up to two `{ original, better, reason }`. `original` must be an exact
  substring of that answer. Show at most **5** per report, without duplicates, aimed
  at Lexical Resource and the target band. Show fewer rather than pad; hide the card
  when there are none. A grammar fix is not a better word, and a correct simple
  word is not labelled a mistake.
- Update the response schema and `normalizeDetailedSpeakingEvaluation`. Drop an
  invalid entry; never fail the whole feedback for it. Check the output budget in
  `aiModelRegistry.ts` and change it in the same commit if needed.
- Card title "Better words for Band 7" (the `bandGoal` level; plain "Better words"
  at 8 or above). Each row: old → better, reason, **Save to my word list**.
- Saving: share `useWritingVocabularySave`, passing the source as `Speaking` (it is
  hard-coded `Writing`; the column has no constraint). Keep its sign-in, duplicate
  and plan word-limit checks. Writing behaviour must not change.
- Words stay in English; reasons are translated. Include the list in the PDF.

## 9. Languages and translation credit

### 9.1 How Writing works today (the system to copy)

Shipped in `ea23447f` and `ed4068e9`. Migrations `20261128154341` and
`20261128163222` are applied to the live database.

**Server** (`_shared/writingReportAssist.ts`, `_shared/writingReportCredit.ts`,
`writing-report-assist/index.ts`):

- Operations `language`, `translate`, `model`.
- **One language is included per report version.** On first access,
  `assign_writing_report_language` stores the learner's saved
  `users.settings.report_language` in `writing_report_languages`. A later settings
  change does not move it. No saved language means nothing is included.
- Any other language costs **0.15**. A paid key is remembered, so reopening is free.
- Unpaid and no consent: **402** `credit_required` with `creditCost: 0.15` and
  `creditBalance`. Not enough: **429** `no_credit`. Already running: **409**.
- Reserve, run, finalise. A failed run is not charged; stale reservations stop
  counting after 15 minutes.
- Allowed only if cost ≤ the smaller of daily and monthly credit left.
- A translation must be **100% complete**, including a cached one.
- Uncached work: 30 per learner per hour, 150 overall.

**Balance** (SQL): `writing_usage_credits` prices each row (task review 0.50,
included translation 0, extra 0.15); `writing_credit_status` returns decimals;
`check_user_rate_limit('writing')` returns integers in half-credit units;
`reserve_ai_api_usage` accepts only `writingCreditHundredths` 0 or 15.

**Screen:**

- The language is asked **before the first review**
  (`useWritingEvaluationLanguage` holds the request, then resumes it).
  `LanguagePromptDialog` cannot be dismissed and offers Keep English. Its text:
  feedback in the chosen language is included; essay and examples stay in English.
- The report picker changes **this view only**. Settings changes the default.
- The only consent step is the picker note, "A new translation may use 0.15 Writing
  credits." There is no confirm button.
- The client pays by itself only if the learner chose that language in the report
  picker, the quoted cost equals its own 0.15, and the choice is still current.
- States: `loading`, `ready`, `no_credit` ("You need 0.15 Writing credits to create
  this translation."), `failed` (Try again), `unavailable`, `price_unavailable`.
  `no_credit`, `failed` and `unavailable` offer View in English. After an explicit
  choice the English report stays visible; with the default language the report
  waits.
- The PDF never pays. If a translation is not available it prints English.
- `creditTitle`, `creditBalance`, `creditOffer`, `creditButton` have no code
  references. Do not copy them or build a confirm step from them.

### 9.2 Speaking: same rules

Everything in §9.1 applies, with "Speaking credits".

- Same list (`_shared/reportLanguages.ts`) and the same saved setting. Urdu and
  Persian are right-to-left. Share the language hook, dialog, fonts and setting;
  make the Settings help text cover both skills.
- Ask **before the first marking**. Marking starts by itself after a Speaking test
  (`useFinalEvaluation`, `utils/autoFinalEvaluation.js`), so hold it and resume
  once, as Writing does. Someone who already chose is not asked. Leaving during the
  question must not lose the test: marking can still be requested from history.
- Questions, transcripts, corrections and samples stay in English. Fixed labels,
  top-fix and drill text live in local string files. AI explanations are translated:
  `feedback`, `strengths`, `improvements`, `targetBandTips`, `criterionNotes`,
  part observations, and answer feedback's `why`, `feedback`, `topicDrift`,
  grammar explanations and better-word reasons.
- New `speaking-report-assist` sharing the generic translate, cache, check and
  credit code. Needs its own field list and translator prompt (the current one says
  Writing), cache prefix `sra:`, and separate rate-limit keys. Owner only; the
  report is read from the database, with size caps.
- **Never charge twice because answer feedback arrived.** Writing identifies a
  version by hashing the text. Speaking text grows when feedback is generated, so
  identify the **credit** version by the marking (`finalEvaluation.generatedAt` and
  `evaluationVersion`): included key `(session, marking version)`, paid key
  `speaking-report-translate:{session}:{language}:{marking version}`. Only the
  **cache** key hashes the text. New feedback is translated at no extra charge. A
  re-marked report is a new version. Test this case.

### 9.3 Speaking screen

Reuse Writing's states, wording and behaviour, with "Speaking" in the cost
messages in all 8 languages. `reportAssistClient` has the function name built in;
parametrise it. `useTranslatedReport` is Writing-shaped (task type, text helpers):
share the generic part.

### 9.4 Speaking allowance with decimals (new; after the §3 bug fix)

Today `check_user_rate_limit('speaking')` **counts** `processSpeakingSession_start`
rows. Build:

1. `speaking_usage_credits(endpoint, metadata)`: test start **1.00**; included
   translation **0**; extra **0.15**.
2. Record translations under a **new endpoint `speakingReportTranslation`**, with
   `speakingCreditHundredths` 0 or 15. Not under the start endpoint: those rows are
   counted as tests, and `ai_usage_endpoint_class` treats `_start` as no-AI
   bookkeeping. The new one classes as learner AI use. Confirm that refund
   eligibility then treats it as Writing translation is treated.
3. `speaking_credit_status(p_user_id)`, mirroring `writing_credit_status`: access
   check, institution view, tier and currency, `bonus_speaking_credits` while the
   referral is valid, `-1` unlimited. Sum start rows as today (`cached = false`,
   not failed; includes speaking grammar transfers) plus translations (not failed,
   no reservation over 15 minutes old). Declare it **volatile** from the start.
4. `check_user_rate_limit` speaking branch: same return shape; a test needs
   **≥ 1.00**; remaining rounds **down** to whole tests, used rounds up.
5. `reserve_ai_api_usage`: validate the amount, require cost ≤ remaining, follow
   Writing's retry rules.
6. Keep the §3 fix: marking and answer feedback for a started test never need a
   spare credit.

Check each reader of the allowance:

| Reader                                                                                             | Expected change                                                          |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `settings/hooks/useUserUsageStats.js`                                                              | Counts rows itself: use the new status and show decimals as Writing does |
| `shared/quota/productiveAllowanceQueries.js`, `useSpeakingQuotaCheck.js`, app `SpeakingScreen.tsx` | Integers stay valid; check 0.85 reads as 0 tests, with sensible wording  |
| `processSpeakingSessionV2`, `processSpeakingSession`, `evaluateGrammarTransfer`                    | Start blocked below 1.00; verify                                         |
| `evaluateSpeakingTest`, `generateDetailedSpeakingFeedback`                                         | Not blocked by the decimal balance                                       |
| `retention-autopilot`, `marketing_segment_members`                                                 | Check how they count Speaking usage                                      |
| `get_report_assist_cost`, `billingFormat.js`                                                       | Include `sra:` cost; label the new endpoint                              |
| `src/types/supabase.ts`                                                                            | Regenerate if signatures are added                                       |

Models to copy for tests: `supabase/tests/writing_report_translation_credits.sql`
and its fixture, `src/__tests__/lib/writingReportAssist.test.ts`,
`src/__tests__/features/writing-report-credit-and-bands.test.jsx`.

### 9.5 Band 7 / Band 8 sample

- `model` operation, free as in Writing, cached, for the fix answer only.
- `bandGoal` logic: the learner's target while ahead, else the next step; none at
  8 or above. Load that one automatically, as Writing does, after feedback settles
  (§8.3); the other on tap. Reuse the saved stronger version as the target-level
  text (§8.5).
- Returns the sample, three "why" points, and highlights that are exact substrings
  of the sample (validate). Why points are translated; the sample stays English.
- Add the route to `aiModelRegistry.ts` in the same commit.

### 9.6 Does 0.15 hold for Speaking?

Checked the owner's way, against real cost, with no new AI calls:

- Stored Writing translation cost: about $0.0002 on average, $0.0004 at most
  (a small, recent cache sample).
- Translatable summary text in a Speaking report is about the size of a Writing
  task report: median about 2,000 characters against 1,700, similar at the 95th
  percentile. Measured as lengths only.
- With answer feedback, a Speaking report reaches about twice a large Writing task
  report (very few samples). That is still a fraction of a cent.

With automatic feedback (§8.3), a new report's translation will normally **include**
it, plus better-word reasons. So the larger size is the normal case, and its small
sample makes it the weakest figure. Stronger versions are English and add nothing.
Check the text still fits the 90-item, 20,000-character and output-token limits.

**Inference:** 0.15 is reasonable for Speaking. It is not a direct measurement.
Before release, translate one invented sample report, with feedback, and read the
billed cost. That is a paid call, so ask first. If it is far above Writing's, tell
the owner; do not change the price yourself.

## 10. Phone app

- Send `audioKeep=1` and `audioPeaks` once the player and note ship.
- Same cards in `components/report`, `expo-audio` playback, languages and strings
  ported into `core/ported`. Compact phone text, the app's own layouts.
- Reuse the app's Writing translation pattern (`core/reportAssist.ts`) once its
  owner's work is committed. Never overwrite another session's changes.
- **Test first:** iOS probably cannot play web WebM (not verified); app WAV should
  play. If it fails, use "Can't play". Changing the web recorder affects
  transcription and needs its own test.
- The app also gets automatic feedback, stronger versions and better words. The one
  first run follows §8.3; the app never repeats a paid AI call by itself.
- No web code, dependency or CSP changes from app work. Backend stays in this repo.
  The app repo has no git remote.
- Update Apple App Privacy and Google Play Data safety before release.

## 11. Privacy wording (draft; not legal advice)

- "Speaking recordings: your spoken answers in Speaking tests, kept so you can
  replay them in your report."
- "24 hours (Free) or 7 days (Pro, Premium and institution access) from recording.
  Upgrading extends recordings that still exist. Files are normally erased within
  an hour after that. To delete sooner, email mail@ieltsai.pro."
- Add recordings to the account-deletion list. Say "Answer it again" uses the
  browser's speech recognition, which the browser maker may process.
- Check Terms and `scripts/generate-public-seo-pages.mjs` (pages render twice).

## 12. Cost

R2 list prices: $0.015 per GB-month; writes $4.50 and reads $0.36 per million;
egress and deletes free; free tier 10 GB-month, 1M writes, 10M reads a month;
usage rounds up to whole units.

Per 10,000 recorded minutes a month (far above today's), about 12% paid minutes,
21k clips, two plays each:

| Mix                  | Uploaded     | Average stored |
| -------------------- | ------------ | -------------- |
| All web              | about 1.8 GB | about 0.1 GB   |
| All app (WAV)        | about 19 GB  | about 1.1 GB   |
| All app and all paid | about 19 GB  | about 4.5 GB   |

R2 is $0 if the account's free tier is unused by the media bucket (**not
checked**), and under $1 a month without it. Safari may ignore 24 kbps; `byte_size`
will show. Supabase-to-R2 upload probably counts as Supabase egress. Translation
cost: §9.6; samples are similar in size.

**Automatic answer feedback** is now paid for on every new report: about $0.0015
each from only a handful of recent calls, so about $1.50 per 1,000 reports. Better
words add some output, and fallbacks cost more. Check admin AI spend after release.

## 13. Order of work

Each stage ends at its gate. Ask before migrations, deploys, Cloudflare changes,
paid test calls and pushes.

| Stage | Work                                                                                                                                                                | Gate                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 0     | §3 bug fix, shipped alone                                                                                                                                           | Last-credit test can be marked and get feedback, once                                                                  |
| 1     | iOS WebM playback, Safari format and size, R2 account ID and usage                                                                                                  | Answers written down                                                                                                   |
| 2     | Bucket, lifecycle, token, table, cleanup + cron, flag `off`                                                                                                         | A hand-made clip is deleted on time                                                                                    |
| 3     | Save + `speaking-audio` + CSP, flag `admin`                                                                                                                         | Admin playback on target browsers                                                                                      |
| 4     | Web redesign in English, §8.2 data fixes, replay, automatic feedback, stronger versions, better words, Privacy Policy, health tiles; then flag `all`. Needs stage 0 | Every card compared with the board, plus the two additions; one paid feedback run per marking; 48 h with no late clips |
| 5     | Band sample; languages with the decimal allowance, `speaking-report-assist`, prompt, picker, PDF                                                                    | Credit tests pass; allowance readers checked; §9.6 price check                                                         |
| 6     | Phone app and store privacy forms                                                                                                                                   | Owner's device test                                                                                                    |
| 7     | Later: "Hear it spoken", cached **privately**                                                                                                                       |                                                                                                                        |

Stage 4 has no non-working language picker or sample button. Stage 5 releases the
allowance migration and charging together, database first. Publish the Privacy
Policy no later than the first real recording.

**Rollback:** audio flag `off` stops saving; playback and cleanup continue. Never
stop cleanup while files exist. For translation, disable generation but keep the
decimal accounting once any 0.15 row exists, or balances become wrong.

## 14. Testing

- **Retention:** both periods, institution and admin; upgrade extends; downgrade and
  lapse do not shorten; deleted sessions are not revived.
- **Access:** other user, signed out and unsigned bucket requests fail; clients
  cannot read the table; expired clips return no URL.
- **Failures:** R2 down during a turn; upload fails after insert; one delete fails
  mid-batch; duplicate request; delete a test and a test account.
- **Credit:** included language free; setting change later; extra costs 0.15 once;
  failed run not charged; two tabs; stale reservation; no credit; answer feedback
  after translation; re-marked report; referral bonus; unlimited tier; start refused
  at 0.85; marking and feedback still work at 0.
- **Feedback:** one run after the test, on reopen and with two tabs; none for old
  or insufficient-evidence reports; no automatic retry after failure; manual retry;
  leaving mid-run; learner on their last credit.
- **Stronger version:** level 7, 8 and none; target above and below the score; a
  "no" answer stays "no"; no invented history; same text in compare and answer row;
  old Band 9 feedback; Writing reports unaffected.
- **Better words:** invalid and duplicate entries dropped; at most 5; empty hides
  the card; save, already saved, word limit reached; source `Speaking`.
- **Report:** every card against the board; with and without feedback; old reports;
  merged answers; every audio state; 8 languages with right-to-left; PDF never
  charges; dark mode; 375 px.
- **Browsers:** Chrome, Edge, Safari on Mac and iPhone, Android Chrome; play and
  seek; no CSP errors. Android app proof is still outstanding.
- `npx tsc --noEmit`, unit and SQL tests, CodeScene safeguard. Invented data only.

## 15. Calls made for the owner (confirm or change)

- Each clip's clock starts when that answer is recorded.
- Only valid answers are saved. Admins and institution learners get 7 days.
- Clients without the player and notice save nothing.
- Automatic feedback is for new reports only, with no backfill or automatic retry.
- No stronger version at band 8 or above. Old Band 9 feedback is not regenerated.
- The compare card reuses the stronger version as its target-level sample.
- Better words: up to 5, in their own card before Practise next; also in the PDF.
- Band sample is free and for the fix answer only (as Writing).
- Add to study plan is Pro/Premium (as Writing).
- App audio stays WAV.
- "Same as Writing" includes asking for the language before the first marking.

Left to the builder: names, exact copy, waveform scaling, indexes, and how code is
shared, provided Writing's behaviour does not change.

## 16. Found on the way, separate from this plan

The app allows 150 s answers in Parts 1 and 3, but the server rejects over 120 s.
From code only. Proposed as "Fix long Speaking answers failing in the app".
