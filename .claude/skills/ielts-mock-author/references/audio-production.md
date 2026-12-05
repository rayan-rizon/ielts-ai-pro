# Listening audio: sounding like the real exam

The aim is audio a candidate cannot tell apart from a published IELTS recording: studio-clean actors, an announcer, official-style pauses, natural speech, and answers that are clearly audible. This file is the production spec. The renderer is a flow of ElevenLabs MCP calls plus `scripts/assemble-audio.py` (see Rendering method and Status).

## What real IELTS recordings sound like

- **Studio, dry, mono-compatible.** No music, no sound effects, no room echo. Part 1 phone calls are recorded clean, not telephone-filtered.
- **An announcer** (neutral Southern British, calm and unhurried) frames everything. The announcer is never one of the actors.
- **Actors, not readers.** Natural intonation, turn-taking with tiny overlaps of hesitation ("erm", "right", "oh, I see"), occasional false starts, and polite reactions. They avoid both theatrical acting and flat reading.
- **Pace:** about 150–170 words per minute in conversation, 140–160 in the Part 4 lecture. Numbers, names and spellings are slower and distinct: letters spaced, digits grouped ("oh-one-six-three, double-four…").
- **Clarity first.** Standard accents (British majority; Australian, New Zealand and North American for variety). Difficulty comes from distractors and density, never from mumbling, noise or speed.
- **Each part has distinct voices:** speakers differ in gender, age or pitch, so who-said-what is never ambiguous.

## Announcer script (exact wording style)

Before Part 1:

> "IELTS Listening. Practice Test [n]. Part 1. You will hear a conversation between [a man and a woman] about [situation]. First you have some time to look at questions 1 to [k]." (pause 30 s)
> "Now listen carefully and answer questions 1 to [k]."

There is no worked example: IELTS removed it in January 2020. The recording is heard once.

Mid-part (Parts 1–3):

> "Before you hear the rest of the [conversation / talk], you have some time to look at questions [k+1] to 10." (pause 30 s) "Now listen and answer questions [k+1] to 10."

Part 4 (no mid-part break):

> "Part 4. You will hear [a lecturer / a student] giving [a lecture / a presentation] on [topic]. First you have some time to look at questions 31 to 40." (pause 45 s)

End of each part:

> "That is the end of Part [n]. You now have 30 seconds to check your answers to Part [n]." (pause 30 s)

End of test:

> "That is the end of the Listening test. You now have two minutes to check your answers." (computer-delivered timing)

## Casting

| Role      | Voice                                                               | Notes                            |
| --------- | ------------------------------------------------------------------- | -------------------------------- |
| Announcer | Southern British (RP), mid-age; the same voice across all our tests | the signature of the "exam feel" |

| Part 1 | 2 actors: one service-side (receptionist, agent), one customer; different genders | customer may spell and correct |
| Part 2 | 1 main speaker (guide, manager, radio presenter); optional host intro | warm, informative |
| Part 3 | 2–3 actors: students plus tutor; clearly different ages or genders | debate, agreement and rejection |
| Part 4 | 1 lecturer | measured, signposted |

**Fixed announcer voice (owner's choice, 2026-12-02):** ElevenLabs "Frederick Surrey - Smooth and Velvety", voice_id `j9jfwdrw7BRfcR43Qohk`, British, middle-aged, calm. Use it for every announcer line in every test, never another voice. Accent mix across actors: British is the default and the majority (at least one British speaker in every part); Australian, North American and New Zealand rotate across the remaining parts. This mix is a design choice, not a measured share of the real exam.

Rotate accents across parts and tests (the variety ledger warns on repeats). Keep one accent per speaker for the whole part.

## Rendering method

1. Write `audio_script.json` per part: announcer steps, `say` turns with speaker ids, and `pause` steps (see `listening-item-spec.md` → Recording structure).
2. Cast a `voices.json` map from speaker id to engine voice. Use high-quality expressive TTS: ElevenLabs multilingual or v3, or Gemini TTS. Choose voices with British, Australian, NZ and American English, and render one turn per call, so each speaker keeps a stable voice.
3. Delivery settings:
   - moderate stability, so the voice is natural but consistent;
   - no "style exaggeration";
   - add light fillers only where the script has them;
   - spell letters as separate tokens ("K. A. R. L.") so TTS does not read them as a word.
4. Assemble:
   - 0.3–0.8 s gaps between turns (shorter for quick replies, longer after questions);
   - silence for each `pause`;
   - loudness normalised to about −16 LUFS, peaks below −1 dBFS;
   - 44.1 kHz, MP3 at 128–192 kbps, one file per part;
   - an `.srt` file with turn timings.

## Audio gate (to run before bundling a Listening test)

1. **Transcribe** each rendered part with the existing speech-to-text (`transcribeAudio`). Word error rate against the script must be ≤ 3%.
2. **Every answer is heard.** Each key (or its `spoken_form`, or its spelled letters) appears in the transcription with a timestamp, in question order.
3. **Duration:** each part is 4–8 minutes including pauses; the whole test is about 30 minutes plus 2 minutes of checking time.
4. **Human listen-through** (the review checklist item `listeningNatural`): voices distinct, nothing robotic at the answer moments, spellings and numbers unmistakable.

## Voices used so far (ElevenLabs, 2026-12-02)

Record each test's cast in `blueprint.json` as `voices` (voice_id per part); the variety check only warns when an actor voice repeats from the immediately previous Listening test. Occasional reuse is fine (owner, 2026-12-02); just do not reuse the same cast every time. The announcer is exempt.

| Test | Part | Voices (voice_id)                                                                                                                                     |
| ---- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | 1    | Florence `aPS7uh3HYtOcVW1TGy2d` (British F), Liam `v7O9mv7bFwcJWzbi7zc4` (British M)                                                                  |
| 1    | 2    | Scotty `jFRMk1U1iyAQ8goTyLZa` (Australian M)                                                                                                          |
| 1    | 3    | Catherine `lrivmCHEM3HUU4GFbeDS` (British F tutor), Jessica `cgSgspJ2msm6clMCkdW9` (American F), Peter `Y8bH5VlCiEtvsc2vu6df` (British M)             |
| 1    | 4    | Trinity X `EtBr43MW0sMHh44Pdij6` (British F)                                                                                                          |
| 2    | 1    | Catherine `lrivmCHEM3HUU4GFbeDS` (British F), George `JBFqnCBsd6RMkjVDRZzb` (British M)                                                               |
| 2    | 2    | Bella `hpp4J3VqNfWAUOO0d1Us` (American F)                                                                                                             |
| 2    | 3    | Kareem `e3PGPlJuknLNJ4qS9Mzg` (Australian M tutor), Eryn `DXFkLCBUTmvXpp2QwZjA` (American F), Roger `CwhRBWXzGAHq8TQ4Fs17` (American M)               |
| 2    | 4    | Maurice `NuKmd2SdjmAFaiRGFW7W` (Australian M)                                                                                                         |
| 3    | 1–4  | Same cast as Test 1 (Florence, Liam; Scotty; Catherine/Trinity X, Jessica, Peter; Trinity X/Catherine), reordered. Owner approved Test 2 and 3 voices |

**Rejected:** Mia `6M6w154nmTpnBXJmNrnz` is labelled American but the owner heard an Indian accent. Always have the owner listen to one line of any new voice before rendering a whole test, and never trust the accent label.

## Producing a test's audio (the working procedure)

1. Gate the text first (`SKILL.md` steps 6–8). Render nothing until the blind solve passes.
2. Write `audio_script.json`: `{ "P1": [ { id, who, voice, text } | { pause: 30 } ], ... }`. Number-and-spelling lines are written for speech (`K. A. R. L.`, digits as words). Chunk a monologue to about 1,100 characters per call; render each dialogue turn on its own.
3. Render each step with `creative_generate_speech` (model `eleven_v4`, one generation each), one flow for the whole test, and read the URLs back with `creative_get_flow_run_status` (it returns `content_url` per prompt). Save `audio/render-*.json` as `{ id: { text, url } }`.
   - **Render sequentially, two calls at a time.** A free ElevenLabs account was blocked ("unusual activity") after several agents sent parallel bursts. Pass the prompt exactly as planned: a subagent once shortened a line, so compare the returned `prompt` with the script.
   - Cost is about 1 credit per character; a full test is about 15,000 credits.
4. `python3 .claude/skills/ielts-mock-author/scripts/assemble-audio.py <test-folder>` downloads the clips, trims silence, adds gaps and pauses, normalises to -16 LUFS and writes `audio/listening-p1..p4.mp3` and `.srt`.
5. Transcribe each part with Whisper (`whisper … --model base --output_format json --output_dir <test-folder>/audio/stt`), then run `python3 .claude/skills/ielts-mock-author/scripts/audio-gate.py <test-folder>`. Numeric and spelling differences are normalised; any other mismatch is a real defect.
6. Upload to R2: `node node_modules/wrangler/bin/wrangler.js r2 object put ielts-ai-media/listening-mocks/<name>.mp3 --file … --content-type audio/mpeg --remote`. The public URL is `https://media.ieltsai.pro/listening-mocks/<name>.mp3`. Re-uploading the same key replaces the audio without changing the bundle.
7. `bundle.mjs … --audio url1,url2,url3,url4`, then import in the admin and save as an inactive draft.
8. **Sync the transcript.** The import leaves `srt_content` empty, and then the student transcript does not follow the audio, seek on click or highlight the playing line. Run `python3 .claude/skills/ielts-mock-author/scripts/sync-srt.py <test-folder> <passage-id>` and apply its SQL with `supabase db query --linked -f <test-folder>/audio/set-srt.sql` (a targeted UPDATE of that one row, never a db push). It splits each turn into sentences and times them inside the clip's exact start and end.
9. **Show numbers as digits.** Scan every transcript for number words, write the phrases to `<test-folder>/display-numbers.json` as `[["…words…","…digits…"], …]`, run `python3 .claude/skills/ielts-mock-author/scripts/display-numbers.py <test-folder> <passage-id>` and apply `audio/set-numbers.sql` with `supabase db query --linked -f`. House style is in `listening-item-spec.md` → How numbers appear in the transcript.
10. The owner listens to every part (`listeningNatural`) before activating.

## Credit budget (check before writing a test)

A full test needs about 14–15k ElevenLabs characters: the gate's minimum is 2,300 script words (about 13k characters) plus about 1.6k of announcer lines. A 30k starter plan therefore covers two tests a month at most, and fewer if any line is re-rendered. Run `mkplan.mjs`, add up the `text` lengths, and compare with `account_get_usage` (`character_limit` minus `character_count`) before rendering. Keep a few hundred characters in reserve for fixes.

## Status

Built: the casting above, the assemble script, the audio gate (local Whisper) and the R2 upload route. Not built: one-command rendering (steps 2–3 are driven by hand through the MCP). A Part 2 map still needs a plan image drawn separately; Test 1 has no map.
