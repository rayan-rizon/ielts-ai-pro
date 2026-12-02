---
name: ielts-mock-author
description: Write original, IELTS-standard Academic Reading and Listening mock tests (passages/scripts, 40 questions, answer keys, explanations) and push them through a verification gate before anything is published. Use when asked to create, generate, write or add mock tests, practice tests, Reading passages, Listening scripts, question sets, or to check whether a test is "real IELTS standard". Never for importing or copying existing tests.
---

# IELTS mock author

You write **original** IELTS Academic Reading or Listening tests that match the published standard, and you publish nothing until it has passed the gate.

Read these before writing; they hold the measured patterns and the rules:

- `references/research-findings.md`: official spec, how official item writers work, and patterns measured on about 400 published-standard questions (paraphrase, traps, maps, distractors).
- `references/reading-item-spec.md`: Reading blueprint and per-type rules.
- `references/listening-item-spec.md`: Listening blueprint, traps, maps, answer-key formats and audio.
- `references/audio-production.md`: how Listening audio must sound (announcer, actors, pace, pauses) and the audio gate.
- `references/verification-gate.md`: the pass criteria, human review checklist, post-launch item statistics and band table.

## Hard rules

- **Never use existing test material as input or as a model to paraphrase.** That includes Cambridge books, ieltsonlinetests, Study4, British Council, IDP or any mock site. Copyright belongs to them. Use only public-domain or CC-BY facts, written up in our own words.
- **This repository is public.** Generated tests live in `.mock-bank/` (git-ignored) and in the database. Never commit a test, passage, script or answer key.
- **Only a verified bundle enters the admin.** Never paste a test into the AI importer's text boxes: that re-runs a model, which rewrites the verified explanations and skips the gate.
- **Never mark a test Active** until the gate in `verification-gate.md` has passed. Imports save as inactive drafts; activation happens later in Test Management.
- Call it "IELTS-style", never "official" or "real exam questions". IELTS is a trademark.
- **Scope:** Academic Reading and Listening only. General Training Reading needs its own spec and band table first.

## Workflow (one test = one folder `.mock-bank/<skill>-<yyyymmdd>-<slug>/`)

1. **Blueprint, then variety check.** Write `blueprint.json`: `{ skill, title, sections: [{ topic, category, types, accent, names, map }] }`, plus your own notes on style, paraphrase targets and planned traps.
   - `category` (Listening situation), `accent`, `names` and `voices` (ElevenLabs voice_ids; see `audio-production.md`) are needed for Listening; `map` (`{ kind, anchor, places }`) only for a map part.
   - Run `node .claude/skills/ielts-mock-author/scripts/variety-check.mjs check blueprint.json`.
   - It fails if a topic, the whole question-type layout, a Listening part's situation (in the last 3 tests) or a map (same kind and anchor, or mostly the same places) repeats an earlier test. Change the blueprint until it passes.
   - Rotation lists are in `listening-item-spec.md` → Rotation.
2. **Research notes.** Use WebSearch/WebFetch to collect facts from public-domain or CC-BY sources: government science agencies, Wikipedia (facts only), open journals, Project Gutenberg. Save `sources/NN-topic.md` with the URL and licence on line 1. Facts only, no long quotes.
3. **Item map first.** Before writing any prose, list every question: the idea tested, the answer, the paraphrase move (1–7) and the planted distractor or trap. Spread the paraphrase moves, the T/F/NG labels and the MCQ keys.
4. **Write the passage or script** around the item map.
   - Reading: lettered paragraphs whenever a heading or paragraph-matching task uses them.
   - Listening: CAPITALISED speaker labels (`MAN:`, `TUTOR:`), the traps from the spec, a name spelled letter by letter and a dictated number in Part 1, and a map anchored to one point in Part 2.
5. **Write `draft.json`** in the importer schema (version 1, the same shape as `supabase/functions/_shared/aiReadingPrompt.ts`, Listening limited to its 8 types).
   - Every item gets `explanation.why_correct` (≤ 45 words), an exact `passage_highlight`, a `synonym_map` naming the paraphrase and a `trap`.
   - Choice items also get `why_wrong`.
   - Listening extras:
     - `spoken_form` on any number answer that is said in words (e.g. `"twenty-five pounds fifty"` for key `25.50`);
     - `map_spec` on a map group;
     - maps are `matching_features` in **list mode**, with **no** `group.text`.
   - Key formats must follow `listening-item-spec.md` → Answer keys.
6. **Self-check:** `node .claude/skills/ielts-mock-author/scripts/verify-mock.mjs draft.json --skill reading --sources sources`. Fix every FAIL except blind-solve.
7. **Blind solve.**
   - Run `node .claude/skills/ielts-mock-author/scripts/pack.mjs blind draft.json blind.md`.
   - Spawn a **fresh** general-purpose subagent with no access to `draft.json` or this conversation's answers. Give it only `blind.md` and ask for the answers JSON. Save that as `blind.json`.
8. **Gate:** `verify-mock.mjs draft.json --skill … --blind blind.json --sources sources --out report.json`.
   - Each blind disagreement means the item is ambiguous or wrong: rewrite that item, re-run step 7 for the changed items only, and repeat.
   - After three failed rounds on one item, replace it. After three failed rounds on the test, abandon the test.
   - Any edit to `draft.json` after this step invalidates `report.json`; its fingerprint will no longer match.
9. **Human review.** Give the reviewer `blind.md`, the key, `report.json` (including warnings) and the checklist in `verification-gate.md`. They write `review.json`.
10. **Bundle:** `node .claude/skills/ielts-mock-author/scripts/bundle.mjs draft.json report.json review.json bundle.json --blueprint blueprint.json`. It re-runs the variety check, and on success records the test in `.mock-bank/ledger.json`, so the next test must differ from it.
    - It refuses unless the report is a PASS for this exact draft, the blind solve is 40/40, and the review approves with every check ticked.
    - For Listening, render and check the audio first (`audio-production.md` → Producing a test's audio) and add `--audio url1,url2,url3,url4`.
11. **Import:** Admin → Tests → Reading/Listening → AI draft → **Import verified test**, and choose `bundle.json`.
    - The admin re-validates it with no model call, then shows it for review. Saving creates an **inactive** draft.
    - The importer rejects a bundle that was altered or is of the wrong skill.
12. **Activate** in Test Management only after the student preview looks right. Record the test id in `.mock-bank/<folder>/published.json`.

## Running the tooling

Node 22.23+ or 24.22+ (`nvm use 24`).

```
node --test ".claude/skills/ielts-mock-author/scripts/*.test.mjs"
npx vitest run src/__tests__/lib/verifiedMockBundle.test.js src/__tests__/features/ai-reading-draft-modal.test.jsx
```

## When asked for "N tests"

Produce them one at a time through the whole workflow; never batch-write 40 questions × N and verify later. For each test, report the gate result: blind agreement, mean overlap, warnings, and whether the review is still pending.
