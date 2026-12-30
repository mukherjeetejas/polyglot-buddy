# 08 · Content-quality loop

A weekly, agent-driven loop that uses learners' answers to find content that is probably wrong or unclear,
fixes it through `content-agent`, and opens a pull request for a human to review. Nothing reaches `main`
without that review.

```
MongoDB (attempts, word_progress)        content/seed/*.json
              │                                   │
              └──► tools/content-quality/analyze.mjs (aggregates only)
                              │
                 findings JSON + Markdown report
                              │
        /content-quality command: triage each finding → FIX or NO_CHANGE
                              │
            content-agent applies FIXes, bumps version, validate.mjs
                              │
         branch content-quality/YYYY-MM-DD → commit → push → PR (never merged by the loop)
```

## 1. Inputs
- **Content** is read from `content/seed/` (the source of truth the PR will change), not from MongoDB.
- **Answers** are read from MongoDB: `exercise_attempts` and `word_progress` (03). Read-only.
- **Window**: attempts from the last `windowDays` (default 28). Per exercise, attempts before the latest
  `fixedAt` recorded for it in `tools/content-quality/reviewed.json` are ignored, so a fixed item is judged
  only on answers given after the fix.
- **First attempt per user per exercise** only. Retries are skewed by the revealed answers.

## 2. Signals
`n` = distinct users with a first attempt on the item or exercise in the window. Item and exercise signals need
`n ≥ minUsers` (default 8). Word signals need `minUsers` users who each have `timesSeen ≥ 3` on the word.

| Code | Applies to | Fires when | Severity | Typical fix |
|---|---|---|---|---|
| `KEY_SUSPECT` | MCQ / TRUE_FALSE item | one wrong option is picked by ≥ 40% **and** more often than the correct option | high | correct `answerIndex`, or reword |
| `AMBIGUOUS_OPTION` | MCQ / TRUE_FALSE item | a wrong option is picked by ≥ 30% (not `KEY_SUSPECT`) | medium | reword the option or prompt |
| `HARD_ITEM` | any auto-graded item | correct rate < 35% (no stronger code on the item) | low | reword, or NO_CHANGE if just hard |
| `DICTATION_VARIANT` | DICTATION item | one normalized wrong answer is given by ≥ 25% of `n` **and** ≥ 3 users, with similarity ≥ 0.5 to the expected text | medium | add to `acceptedAnswers` if correct German for the audio |
| `EXERCISE_TOO_HARD` | exercise | first-attempt pass rate < 35% | low | review level fit |
| `WRITING_CRITERION_LOW` | WRITING exercise | mean `score/max` of one rubric criterion < 0.4 while the mean of the others is ≥ 0.6 | low | clarify the prompt or required words |
| `WORD_WEAK_FOR_MANY` | word | ≥ 50% of qualifying users have it weak (06 §2) | medium | check `translation` / `altTranslations`, hint |
| `WORD_SPELLING_TRAP` | word | ≥ 30% of typing answers (`EN_TO_DE_TYPE`, `LISTEN_TYPE`) are `almost` | low | improve `pronunciationHint` |

Normalization for answers is `normalize` from 06 §4. Similarity is the dictation item score from 06 §5.
Each finding has a stable `key` = `code:target`, where target is `exerciseId/itemId`, `exerciseId` or
`wordId`, plus `#<criterion>` or `#<normalized variant>` where one target can fire more than once
(e.g. `KEY_SUSPECT:rd-easy-07/q3`, `WRITING_CRITERION_LOW:wr-easy-01#required`).

## 3. Suppression and memory
`tools/content-quality/reviewed.json` is the loop's memory: `{ "<key>": { "decision": "FIX" | "NO_CHANGE",
"reason": "...", "at": "YYYY-MM-DD", "rate": 0.4, "fixedAt"?: "ISO date" } }`. `rate` is the finding's main
"badness" rate when it was triaged (higher = worse: the wrong-option share, the wrong or fail rate, `1 − mean`,
the weak share or the near-miss share).
- A key with `NO_CHANGE` is not raised again unless its rate gets worse by ≥ 10 percentage points (status
  `RESURFACED`).
- A key with `FIX` sets `fixedAt` for its exercise (see §1). If it fires again on post-fix answers its status
  is `AFTER_FIX`: the fix did not work. New findings have status `NEW`.
- The file is updated by the `/content-quality` run and committed in the same PR.

## 4. Privacy (binding)
- Reports and PRs contain **aggregates only**: counts and rates per item or word.
- Never output `userId`, emails, display names, timestamps of single attempts or writing texts.
- A free-text answer (dictation) may be quoted only if ≥ 3 distinct users gave it (after normalization),
  truncated to 120 characters.

## 5. Outputs
- `docs/reviews/content-quality/YYYY-MM-DD.json`: `{ generatedAt, window, contentVersion, totals, findings[] }`.
- `docs/reviews/content-quality/YYYY-MM-DD.md`: summary table, then one section per finding with its evidence.
- When the data is too thin (nothing reached the sample gate) or there are no findings, the analyzer prints
  the summary and writes **no files**, so the working tree stays clean for next week. The run stops: no PR.

## 6. The `/content-quality` run
1. Run the analyzer. Stop if MongoDB is unreachable or there are no findings.
2. Triage every finding by reading the content item: decide `FIX` or `NO_CHANGE`, with a one-line reason.
3. Allowed fixes: correct `answerIndex`; reword a prompt, option or explanation; add `acceptedAnswers`;
   add `altTranslations`; improve `pronunciationHint`. **Not allowed**: changing IDs, counts, the lesson
   schedule, or deleting items. Larger problems go to `docs/specs/OPEN_ISSUES.md`.
4. `content-agent` applies the fixes (ownership rule), bumps the manifest **patch** version and makes
   `node content/validate.mjs` pass. If validation fails, no PR: the report records the failure.
5. On branch `content-quality/YYYY-MM-DD`: commit the content, the report and `reviewed.json`, push, then
   open a PR whose body is the triage table. The loop never merges and never pushes to `main`.

## 7. Schedule
Weekly (Monday 09:00 local time) via Windows Task Scheduler running Claude Code headless from the repo root
(`tools/content-quality/schedule.ps1` registers it, `run-weekly.ps1` runs `claude -p /content-quality` with a
narrow tool allowlist and logs to `tools/content-quality/.logs/`). Needs MongoDB running and `gh` logged in.
`tools/content-quality/seed-demo.mjs` writes synthetic answers to the separate database `wortweg_cq_demo` for
trying the loop; any database other than `wortweg` forces a dry run. It reads MongoDB directly,
so the backend does not need to be running.

## 8. Defaults
`windowDays 28 · minUsers 8 · keySuspect 0.40 · ambiguous 0.30 · hardItem 0.35 · dictationVariant 0.25 (≥ 3
users, similarity ≥ 0.5) · exerciseTooHard 0.35 · writingLow 0.4 / others 0.6 · wordWeak 0.50 ·
spellingTrap 0.30 · resurfaceDelta 0.10`. All are overridable on the analyzer command line.
