# Academic Reading: item-writing specification

These rules bind generation. Every number traces back to `research-findings.md`.

## Test blueprint

|                                | Passage 1                                               | Passage 2                                                | Passage 3                                                           |
| ------------------------------ | ------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------- |
| Questions                      | 13 (Q1–13)                                              | 13 (Q14–26)                                              | 14 (Q27–40)                                                         |
| Length (gate)                  | 700–900 words                                           | 750–950 words                                            | 800–950 words (never above 950)                                     |
| Test total (gate)              | 2,150–2,750 words across the three passages (ielts.org) |                                                          |                                                                     |
| Style                          | descriptive / narrative, concrete facts                 | descriptive or problem–solution; labelled paragraphs A–G | **discursive argument** with the writer's views (needed for Y/N/NG) |
| Paraphrase load (mean overlap) | ≤ 0.40                                                  | ≤ 0.35                                                   | ≤ 0.30                                                              |
| Types                          | 2–3 per passage                                         | 2–3                                                      | 2–3                                                                 |

- Across the test, use at least 5 different types (gate).
- The gate requires:
  - a T/F/NG or Y/N/NG task;
  - a matching task (headings, information or features);
  - a completion task.
- Recommended: Y/N/NG on Passage 3, the argumentative text.
- **Lettered paragraphs:** any passage with a headings task or a "which paragraph contains…" task starts each paragraph with its letter ("A …", "B …"), with at least 4 labelled paragraphs (gate).

**Difficulty must rise from Passage 1 to Passage 3.** Writers cannot judge difficulty reliably (Green & Hawkey), so build the ramp from measurable levers:

| Lever                                 | Passage 1                          | Passage 2                       | Passage 3                                        |
| ------------------------------------- | ---------------------------------- | ------------------------------- | ------------------------------------------------ |
| Text type                             | concrete, descriptive or narrative | descriptive or problem–solution | abstract, discursive argument with hedged claims |
| Mean question↔evidence overlap (gate) | ≤ 0.40                             | ≤ 0.35                          | ≤ 0.30                                           |
| Sentences                             | mostly 15–22 words                 | 18–26                           | 20–30, more embedded clauses                     |
| Vocabulary                            | everyday with glossed terms        | more academic (AWL) words       | dense academic, with abstract nouns              |
| Answers                               | stated facts                       | facts plus some inference       | views, implications, writer's claims             |

The gate checks the overlap ramp. The other levers are for the human review.

## Text rules

- **Topic:** general academic interest (science, environment, history of technology, psychology, urban life, education, business, archaeology). The topic must be understandable without specialist knowledge.
  - Avoid any topic that favours one culture, religion or region.
  - Avoid disasters, death, politics, war and anything distressing.
- **Write it new.** Write the passage from facts in `sources/` notes (public-domain or CC-BY research), in our own words. Use a magazine voice (New Scientist / Economist-like).
  - Invented experts, studies and figures are allowed and expected. Keep them plausible and consistent.
  - Never use real living people's opinions unless the source documents them.
- **Title,** plus an optional one-line subtitle. Paragraphs are 70–150 words each.
- **Gloss technical terms in-line** ("…the cochlea, the spiral part of the inner ear…").
- **Plant the items before writing the paragraph,** so that each tested idea is stated once, clearly and in paraphrasable language. Give each tested idea a nearby _competing_ detail that will serve as a distractor.

## Per-type rules

**True / False / Not Given** (3–6 items)

- Each statement tests one claim. TRUE paraphrases a stated fact. FALSE contradicts it through a negator, an opposite, a wrong quantity, wrong timing or the wrong actor.
- NOT GIVEN takes a topic the text discusses and asks about an aspect it never states (cause, comparison, preference, first/only/most, future plan).
- Every group contains each label at least once; none exceeds 60%. Target T≈38%, F≈28%, NG≈34%.
- Statements follow passage order. Never use absolute words (always, never, all) solely as giveaways.

**Yes / No / Not Given:** same as above, but every statement is the _writer's_ view or claim. Use only on argumentative text.

**Multiple choice** (single: 4 options; "choose TWO from five": shared options)

- The stem is a question or an incomplete sentence. Options have similar length and grammar.
- Every wrong option must be _supported by words in the passage_: another person's view, a different time, the opposite, or an overgeneralisation. No option may contain information that is absent from the text.
- Questions follow text order. Spread the keys evenly; no letter above 40% of choice answers.

**Matching headings**

- Headings ≥ paragraphs + 2 (+1 worked example). No heading is used twice.
- Each heading states the paragraph's **main idea** in new words. Every list must include:
  - one distractor taken from a _minor detail_ of a target paragraph;
  - one distractor that fits a _neighbouring_ paragraph's topic.
- Number the headings with lower-case Roman numerals.

**Matching information (which paragraph contains…)**

- Each item names the _kind_ of information ("a reference to…", "an explanation of…", "an example of…").
- The order is scattered. In groups of 6 or more, at least one letter is used twice, and the instructions then say "NB You may use any letter more than once."

**Matching features** (people, dates, theories)

- There are 3–6 options; some may be unused.
- Two options make related claims, and the item paraphrases only one of them.

**Sentence endings:** more endings than beginnings (+2). Every ending must fit grammatically after every beginning. The beginnings follow text order.

**Completion** (sentence, summary, note, table, flow-chart, short answer)

- The instruction states the limit exactly: `ONE WORD ONLY`, `NO MORE THAN TWO WORDS`, `ONE WORD AND/OR A NUMBER`.
- The answer is copied **verbatim** from the passage. Prefer one word (89% in published tests); allow two only when the word limit says so.
- The answer must not appear in its own stem. The gap's grammar must allow exactly one passage word.
- Answers come from one region of the passage. Sentence and short-answer items follow order.
- For a summary with a word box, give twice as many options as gaps, and make the distractor words appear in the passage too.

**Diagram labels:** the diagram must be fully described in words (we do not render images unless the editor supports them). Otherwise use a table or flow-chart.

## Explanations (stored with every item)

Explanations use our existing schema (`why_correct`, `passage_highlight`, `synonym_map`, `trap`, `tempting_answer`, `why_wrong`):

- `passage_highlight` is an exact excerpt.
- `synonym_map` names the paraphrase move used.
- `trap` names the planted distractor.
- Write explanations in English only. **Reading and Listening have no Bangla explanation pipeline today**; Bangla exists only in the Writing and Speaking report assistants. Adding Bangla to objective tests is a separate product task, not part of this skill.
