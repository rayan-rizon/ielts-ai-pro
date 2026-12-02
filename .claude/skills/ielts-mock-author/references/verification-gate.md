# The verification gate: nothing is published until it passes

A test enters the admin only as a **verified bundle** (`scripts/bundle.mjs`). `bundle.mjs` refuses unless all three of the following hold:

1. `verify-mock.mjs` returned **PASS** for this exact draft. The report's fingerprint must match the draft, so any later edit invalidates it.
2. The independent blind solve agreed on **40/40**. A solver answer containing `|` (two possible answers) counts as a disagreement.
3. A named reviewer approved in `review.json`, with every checklist item ticked.

The admin's **Import verified test** button re-checks the fingerprint, then runs the importer's own validators with **no model call**, and saves the test as an **inactive** draft. A test goes Active in Test Management only after the student preview has been checked.

This mirrors the official pipeline: write → pre-edit → edit meeting → pretest → review (Green & Hawkey, IELTS Research Reports Vol 11). The blind solver stands in for the editing meeting's fresh eyes, and learner data stands in for the pretest.

## Automatic checks (verify-mock.mjs)

| Layer               | Check                                                                                                                                                                                                                                                                                                                                                               | Basis                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1 Schema            | **Reading:** production `validateAiReadingDraft` in inferred mode (completion answers verbatim and within the word limit). **Listening:** production `validateAiListeningDraft`, which allows only its 8 types. Both check 40 numbered items, exact evidence quotes and valid choices                                                                               | our importers                                                                         |
| 2 Structure         | **Reading:** 13/13/14 questions; passages of 700–900, 750–950 and 800–950 words; total 2,150–2,750. **Listening:** 4 × 10 questions; parts of 500–750, 600–800, 600–820 and 600–800 words                                                                                                                                                                           | ielts.org; 950 max from Green & Hawkey; measured part lengths                         |
| 2 Variety           | ≥ 2 types per passage; ≥ 5 per Reading test (including T/F/NG or Y/N/NG, a matching task and a completion task); ≥ 3 per Listening test                                                                                                                                                                                                                             | published tests use 8                                                                 |
| 2 Paragraphs        | headings or "which paragraph" tasks need ≥ 4 lettered paragraphs ("A …")                                                                                                                                                                                                                                                                                            | ielts.org                                                                             |
| 2 Order             | Reading T/F/NG, Y/N/NG, single MCQ, sentence completion and short answer follow the text; all of Listening follows the recording                                                                                                                                                                                                                                    | ielts.org                                                                             |
| 2 Balance           | every T/F/NG (Y/N/NG) label appears; warn if any label > 60%                                                                                                                                                                                                                                                                                                        | measured 38/28/34%                                                                    |
| 2 Distractors       | headings ≥ items + 2, none reused. MCQ: 4 options (Reading), 3 (Listening), 5 for choose-TWO, 7 for choose-THREE. Wrong options must be grounded in the text (fail in Listening, warn in Reading); warn if grounded only more than 150 words from the evidence. Warn if one MCQ key letter is > 40% of single MCQs                                                  | ielts.org; measured 67% of wrong options are heard; Green & Hawkey "give-away" faults |
| 2 Paraphrase        | an item fails above 80% shared key words with its evidence (warn above 60%). Section means ≤ 0.40/0.35/0.30 (Reading); test mean ≤ 0.45. Exempt: map items, and Listening form/note labels                                                                                                                                                                          | measured mean 0.25                                                                    |
| 2 Answers           | the word limit must be stated in the instructions and kept by every accepted form. No answer may be printed in its stem or in shared notes, tables or flow-charts (whole-word match). **Every key form must be accepted by production scoring** (catches keys such as `25%/twenty-five percent` that scoring cannot split; fractions and dates like `3/4` are fine) | ielts.org; `answerValidation.js`                                                      |
| 2 Heard (Listening) | each written answer is said verbatim, spelled letter by letter, or matches its `spoken_form` digit for digit                                                                                                                                                                                                                                                        | our rule                                                                              |
| 2 Explanations      | `why_correct` ≤ 45 words; a `trap` on every item; `why_wrong` on choice items; warn if `synonym_map` is missing                                                                                                                                                                                                                                                     | learner explanation style                                                             |
| 2 Listening         | Part 1: ≥ 6 written answers, a name spelled letter by letter, ≥ 30% of answers trapped. Part 3: ≥ 20% trapped. Parts 2 and 4: at least one trapped answer. Part 4: 10/10 completion. Matching uses list mode only (no `group.text`). Labelled turns in Parts 1 and 3. Warn if answers are under 15 words apart (including two in the same sentence)                 | measured 40% trap rate in Part 1, median spacing 50–60 words                          |
| 3 Blind solve       | independent answers match the key on every item, compared with production scoring; choose-TWO/THREE pairs in any order                                                                                                                                                                                                                                              | fresh-eye review                                                                      |
| 4 Originality       | no 10-word run copied from any research note                                                                                                                                                                                                                                                                                                                        | our rule                                                                              |

Warnings do not block, but the reviewer must read each one and accept or fix it.

## Human review checklist (review.json)

```json
{
  "reviewer": "",
  "date": "",
  "decision": "approve|reject",
  "notes": "",
  "checks": {
    "topicFair": false,
    "factsPlausible": false,
    "notGivenTrulyAbsent": false,
    "falseIsContradiction": false,
    "distractorsInText": false,
    "noGiveawayDistractors": false,
    "headingsMainIdea": false,
    "listeningNatural": false,
    "spellingKeyMatchesAudio": false,
    "explanationsCorrect": false
  }
}
```

- **topicFair:** no cultural, regional or specialist advantage; nothing distressing.
- **notGivenTrulyAbsent:** for each NOT GIVEN, the reviewer searched the passage and confirmed the information is not there, not even implied. Implicit information is where official writers and editors disagreed most.
- **noGiveawayDistractors:** no distractor comes from a part of the text far from the item's region.
- **listeningNatural:** read aloud, the dialogue sounds like real speech. Corrections are natural, not forced.
- **headingsMainIdea / listeningNatural:** tick both for both skills; a check that doesn't apply counts as passed.

## After launch (the pretest stand-in)

Once 150 or more attempts are logged for a test, compute per item:

- **facility** (share correct): keep 0.25–0.90;
- **corrected discrimination:** point-biserial between the item (0/1) and the learner's **rest score** (total minus this item); keep ≥ 0.20. Uncorrected totals inflate discrimination because the item counts towards its own total.

Rewrite or retire items outside these ranges. Retire the whole test if more than 4 items fail. Learner "report a mistake" flags trigger immediate review.

**Not built yet:** a SQL report over objective-test attempts that computes these figures per item. Until it exists, run the analysis manually from exported attempts.

## Scoring

Raw-to-band conversion matches production `objective-scoring/bandScore.js`.

- **Academic Reading:** 39–40 = 9, 37–38 = 8.5, 35–36 = 8, 33–34 = 7.5, 30–32 = 7, 27–29 = 6.5, 23–26 = 6, 19–22 = 5.5, 15–18 = 5, 13–14 = 4.5, 10–12 = 4.
- **Listening:** 39–40 = 9, 37–38 = 8.5, 35–36 = 8, 32–34 = 7.5, 30–31 = 7, 26–29 = 6.5, 23–25 = 6, 18–22 = 5.5, 16–17 = 5, 13–15 = 4.5, 11–12 = 4.

These are averages; IELTS adjusts per version. Label our band as "estimated". General Training Reading uses a different table and is out of scope.
