# Listening: script and item-writing specification

These rules bind generation. Every number traces back to `research-findings.md`. Some ideas are adapted from the MIT-licensed `LuchoBazz/skills` ielts-listening-generator (© Luis Miguel Báez) and rewritten in our words.

## Test blueprint

| Part | Situation                                                                    | Speakers            | Script length                  | Questions (10 each)                                                                                           | Traps                                                                                                                                                   |
| ---- | ---------------------------------------------------------------------------- | ------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | everyday transaction (booking, enquiry, registration, lost property, rental) | 2                   | 500–750 words (measured ≈ 610) | form/note/table completion for 6–10 items (names, numbers, dates, single words); optional 2–4 MCQs at the end | ≥ 2 self-corrections, ≥ 1 competing number, ≥ 1 competing day/time, **one name spelled letter by letter**, one number dictated (phone, postcode, price) |
| 2    | everyday monologue (tour, facility talk, radio notice, induction)            | 1 (+ optional host) | 600–800 words (≈ 710)          | **map/plan labelling (4–6) + MCQ or matching**; or MCQ + matching                                             | ≥ 1 heard-but-wrong MCQ option per MCQ; map anchor and old/new layout trap; **at least one trapped answer**                                             |
| 3    | educational discussion (assignment, project, feedback with tutor)            | 2–3                 | 600–820 words (≈ 715)          | MCQ (3 options) + matching; one "choose TWO" pair                                                             | each MCQ: distractors heard verbatim, the correct option paraphrased; ≥ 2 rejected suggestions; attribution trap                                        |
| 4    | academic lecture                                                             | 1                   | 600–800 words (≈ 680)          | note completion, ONE WORD ONLY, 10 items                                                                      | signposted ("First…", "Turning to…", "Finally…"); answers spaced ~50 words apart; a competing noun near some gaps; **at least one trapped answer**      |

- Accents: rotate British (default), Australian, North American and New Zealand across parts. Speech is always clear and standard.
- Script format: **CAPITALISED** speaker labels at the start of each turn (`MAN:`, `WOMAN:`, `TUTOR:`, `ANNA:`). The gate counts speakers by these labels, so mixed-case words before a colon ("Note:", "First:") are not speakers. Use plain text, with no stage directions inside lines. The transcript holds speech only: the scene line, preview pauses and "Now listen carefully…" belong in `audio_script.json` (see Recording structure).
- **Answers follow recording order in every part.** Leave at least 15 words of talk between consecutive answers (published median: 50–60).

## Rotation (keeps every test different)

The variety ledger fails a test that reuses a part's situation from the last 3 tests, or repeats a map. Pick from these lists and log the choice as `category` in the blueprint.

| Part | Situations (`category`)                                                                                                                                         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | booking, enquiry, registration, rental, lost-property, complaint, job-enquiry, travel-arrangement, club-membership, delivery, insurance-claim, course-enrolment |
| 2    | tour, facility-talk, radio-notice, induction, event-programme, volunteer-briefing, local-history-talk, transport-update                                         |
| 3    | assignment-planning, project-feedback, presentation-prep, research-methods, placement-review, field-trip-debrief, seminar-discussion                            |
| 4    | science, environment, history, psychology, business, arts, technology, health, linguistics, archaeology                                                         |

**Map kinds to rotate:**

- indoor building plan (sports centre, library, museum floor, hospital wing, office);
- outdoor site (park, farm, campus, zoo, nature reserve);
- town or street map (village centre, shopping district);
- floor plan of a single room or exhibition hall.

Change the anchor ("main entrance", "car park", "reception desk", "bus stop", "where we're standing") and the set of places every time.

## Writing the script around the items

1. Draft the question set first: the form, the notes, the MCQs and the map with lettered places.
2. For each item, write its moment in the script:
   - **Completion:** the answer word is said once clearly. A competing value of the same type comes before it ("I'll be there on Tuesday… actually no, make it Wednesday").
   - **MCQ:** mention every wrong option. Each is rejected, qualified, attributed to someone else, or true of a different time. Then state the correct one _in different words_ from the option text.
   - **"Choose TWO":** mention all five options. Exactly two are confirmed, and the other three are rejected or attributed elsewhere.
   - **Matching (people or places → features):** each feature is heard. Distractor features are linked to the wrong person first and then corrected, or are said about an unlisted person.
   - **Map:**
     - Fix one anchor ("we're standing at the main entrance, at the bottom of the plan").
     - Describe each asked place from the anchor or from a place already described, using route language (go through, turn left, first door on the right, at the end of the corridor, opposite, between X and Y, just north of).
     - Mention 1–2 unasked places as stepping stones.
     - Include one old-versus-new layout line.
3. **Spelling and numbers:**
   - A spelled name must spell the key exactly ("K-A-R-L" for `Karl`; "B-A-double R-E-double T" for `Barrett`).
   - Write numbers in the key as digits, and in the script as people say them. Then copy the exact spoken words into the item's `spoken_form` (e.g. `"twenty-five pounds fifty"` for `25.50`, `"nine four six, double three, five oh"` for `9463350`).
   - The gate checks that the spoken words give the same digits as the key.

## How numbers appear in the transcript (house style)

The student audioscript follows published transcripts:

- **Digits** for quantities, prices (`£34`), dates (`the 12th of October`), times, ages, phone numbers (`496 0238`), distances and counts (`10 shifts`, `40 degrees`, `3 slides`).
- **Words** for ordinary language: `one person`, `the first session`, `an individual one`, `a few`, `figure-of-eight`.
- Write the **script and `spoken_form` in words**, because the audio is spoken that way and the gate matches the spoken words. Convert only the displayed text afterwards: list the phrases in `display-numbers.json` and run `scripts/display-numbers.py` (see `audio-production.md` step 9). Convert every occurrence, including the evidence in the explanations, so the highlight still matches. Scan the whole transcript for number words, not just the answers: a capitalised sentence start ("Four nine six…") is easy to miss.

## Item format

- MCQ: 3 options (A–C). "Choose TWO" uses five options (A–E) with `select_count: 2`.
- **Map (until the AI importer supports `map_labeling`):**
  - Store it as `matching_features` in **list mode**: options are the lettered places A–H (or A–I), and each item's text is the place name.
  - **Never set `group.text` on Listening matching.** It switches the group to paragraph mode, which Listening neither renders nor scores; every map answer would score 0. The gate fails it.
  - Put the plan's description in `group.instructions` ("Label the plan below. Write the correct letter, A–H…").
  - Add `map_spec` to the group: `{ anchor, orientation, places: [{ letter, label, x, y }] }`, so the plan image can be drawn. Upload the image through the Listening editor's existing map tools after import.
  - Place names may be heard exactly as printed, so the gate does not apply the paraphrase rule to map items.
- **Completion:** state the word limit in the instructions (`ONE WORD ONLY`, `ONE WORD AND/OR A NUMBER`, `NO MORE THAN TWO WORDS AND/OR A NUMBER`). The gate fails a completion group whose instructions do not state one. The answer must be heard: said verbatim, spelled, or given by `spoken_form`.

## Answer keys (tested against production scoring)

Learners are marked by `supabase/functions/_shared/objective-scoring/answerValidation.js`. These key forms are accepted:

| Key                               | Accepts                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `colour/color`, `centre / center` | either spelling                                                                          |
| `a/1/one month`                   | "a month", "1 month", "one month"                                                        |
| `(£)25.50`                        | "25.50", "£25.50"                                                                        |
| `13(th) January`                  | "13th January", "13 January", "January 13th"                                             |
| `Karl`                            | any letter case                                                                          |
| `9.30` (or `9:30`, `9.30 am`)     | "9.30" and "9:30"; scoring treats the two separators as the same time (fixed 2026-12-02) |

**Separators:**

- A slash with **no spaces** offers alternatives for **one word**: `a/1/one month`.
- **Spaced** `/` separates **whole answers**: `10am / 10 am`, `5km / 5 km`. Unspaced, `10am/10 am` becomes "10am am", and "10am" is then marked wrong.
- **Never put a symbol next to `/`** (`25%/25 per cent`, `£25/£30`): scoring cannot split it, so no form scores. The gate fails such keys.

**Avoid fraction-and-word keys like `half/1/2`.** Scoring splits them into "half", "1" and "2", so a learner writing "1" would score. Use the spaced form `half / 1/2` instead; it accepts "half" and "1/2" but not "1" (verified against scoring).

## Recording structure (audio_script.json)

Write a render plan next to the transcript. Each part is a list of steps: `{ "say": "MAN: …" }`, `{ "pause": 30, "say": "You now have some time to look at questions 1 to 5." }`, or `{ "announce": "…" }`.

- **Parts 1–3** are split in two. Each has a preview pause for the first questions, the first half, then _"Before you hear the rest of the conversation, you have some time to look at questions 6 to 10"_ with a pause, then the second half.
- **No worked example.** IELTS dropped the Part 1 example in January 2020 (computer-delivered first, then paper). Part 1 starts with the preview pause and then the answerable conversation.
- **Part 4** plays straight through after one preview pause, with no break in the middle.
- Close each part with a short checking pause.

## Audio

Listening audio is rendered with ElevenLabs voices, mixed with ffmpeg and hosted on R2. The voices, the step-by-step procedure, the audio gate and the pitfalls are in `audio-production.md`. (`supabase/functions/_shared/practiceTts.ts` is only the Speaking examiner's voice and is not used for Listening.)

A Listening bundle takes the four hosted URLs through `bundle.mjs --audio url1,url2,url3,url4`.
