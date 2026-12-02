# Listening audio: sounding like the real exam

The aim is audio a candidate cannot tell apart from a published IELTS recording: studio-clean actors, an announcer, official-style pauses, natural speech, and answers that are clearly audible. This file is the production spec. **No renderer is built yet** (see the end of this file).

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

**Fixed announcer voice (owner's choice, 2026-12-02):** ElevenLabs "Frederick Surrey - Smooth and Velvety", voice_id `j9jfwdrw7BRfcR43Qohk`, British, middle-aged, calm. Use it for every announcer line in every test, never another voice. Accent mix across actors: British is the default and the majority (at least one British speaker in every part); Australian, North American and New Zealand rotate across the remaining parts. This mix is a design choice, not a measured share of the real exam.
| Part 1 | 2 actors: one service-side (receptionist, agent), one customer; different genders | customer may spell and correct |
| Part 2 | 1 main speaker (guide, manager, radio presenter); optional host intro | warm, informative |
| Part 3 | 2–3 actors: students plus tutor; clearly different ages or genders | debate, agreement and rejection |
| Part 4 | 1 lecturer | measured, signposted |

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

## Status

Not built yet:

- the multi-voice renderer;
- the audio gate script;
- the announcer voice choice.

Until they exist, Listening bundles need audio recorded or rendered outside the repo and passed to `bundle.mjs --audio`. A short sample (one Part 1 exchange plus the announcer) is the right first step, to fix the voices before rendering whole tests.
