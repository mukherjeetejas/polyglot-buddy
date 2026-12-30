---
description: Weekly content-quality loop - find suspect content from learners' answers, fix it via content-agent, open a PR
argument-hint: "[--dry-run] [--db <name>] [--window <days>] [--min-users <n>]"
---
Run the content-quality loop from `docs/specs/08-content-quality.md`. Read that spec first; it is binding.
Arguments: $ARGUMENTS

`--dry-run`: do steps 1–3 only (analyze + triage, write the report), change no content, create no branch, no PR.
`--db`, `--window`, `--min-users` are passed through to the analyzer. A database other than `wortweg`
(for example the demo database `wortweg_cq_demo`) implies `--dry-run`: synthetic answers must never change content,
and its report goes to the gitignored `tools/content-quality/.demo-reports/` (pass `--out tools/content-quality/.demo-reports`).

## 0. Preflight (stop with a one-line reason if any check fails)
- Unless dry run: `git status --porcelain` is empty. Never mix this run with someone's uncommitted work.
- Unless dry run: `git switch main` and `git pull --ff-only` (skip the pull if there is no remote).
- `npm --prefix tools/content-quality install` if `tools/content-quality/node_modules` is missing.

## 1. Analyze
`node tools/content-quality/analyze.mjs [--db …] [--window …] [--min-users …] [--out …]`
- Exit code 2 means MongoDB is down: stop and say so.
- When there is something to review it writes `<out>/<today>.json` and `.md` (default out:
  `docs/reviews/content-quality/`). Read the JSON.
- If it printed "nothing to review, no files written" (too little data, or no findings): report that in one
  line and stop. No branch, no PR, nothing to clean up.

## 2. Triage every finding (you, not a subagent)
For each finding, open the exercise or word in `content/seed/` and decide **FIX** or **NO_CHANGE** with a
one-line reason a reviewer can check. Guidance:
- `KEY_SUSPECT`: re-read the passage or audio text. FIX only if the key really is wrong or two options
  are both defensible (then reword the distractor). Otherwise NO_CHANGE ("text clearly supports the key").
- `AMBIGUOUS_OPTION`: FIX by rewording the option, prompt or passage when the wrong option can be argued
  from the text. NO_CHANGE if it is a fair distractor.
- `DICTATION_VARIANT`: FIX (add to `acceptedAnswers`, keep `acceptedAnswers[0] === segmentText`) only if the
  variant is correct German for what the audio says (e.g. digits vs words for a number, an accepted
  alternative spelling). A misspelling or a different word is NO_CHANGE.
- `HARD_ITEM`, `EXERCISE_TOO_HARD`: NO_CHANGE unless you find an actual error or unclear wording.
- `WRITING_CRITERION_LOW`: FIX only if the prompt does not make the requirement clear.
- `WORD_WEAK_FOR_MANY`: check `translation` and `altTranslations`; FIX if a common, correct English answer is
  missing, or the hint misleads. Some words are just hard: NO_CHANGE.
- `WORD_SPELLING_TRAP`: FIX by improving `pronunciationHint` (point at the umlaut or the tricky letters).
- Never change IDs, counts or the lesson schedule, and never delete items. Anything bigger goes into
  `docs/specs/OPEN_ISSUES.md` as NO_CHANGE with "see OPEN_ISSUES".

Write the triage into the report: append a `## Triage` section to the `.md` (table: #, key, decision,
reason) and add `"triage": [{key, decision, reason}]` to the `.json`.
In a dry run, stop here and print the triage table.

## 3. Apply fixes (only if at least one FIX)
Run the `content-agent` subagent with the exact list of FIX items, the evidence from the report and the
precise change you want for each. Tell it: change only these items, bump the **patch** version in
`content/seed/manifest.json`, and make `node content/validate.mjs` pass. Then run the validator yourself.
If it fails after one retry, stop: no PR; say which check failed.

## 4. Remember
Update `tools/content-quality/reviewed.json` for every triaged key:
`{"decision", "reason", "at": "<today>", "rate": <finding rate>}`, plus `"fixedAt": "<now, ISO>"` for FIX.

## 5. Branch, commit, PR
- `git switch -c content-quality/<today>` (add `-2`, `-3` if it exists).
- Commit `content/`, `docs/reviews/content-quality/<today>.*`, `tools/content-quality/reviewed.json`
  (and `docs/specs/OPEN_ISSUES.md` if touched) with message `Content-quality fixes <today>` and a body
  listing the fixed keys. End the message with the commit attribution lines from your instructions.
- `git push -u origin HEAD`.
- `gh pr create --base main --title "Content-quality fixes <today>" --body-file <tmp>` where the body is:
  one summary line (learners, findings, fixes), the triage table, a link to the report file, the new
  content version, and "Validator: passed". If `gh` is not logged in, print the compare URL instead.
- Never merge, never push to `main`.

## Privacy (spec 08 §4)
Only aggregates go into reports, commits and PRs. Never include user ids, emails, names, single-attempt
timestamps or writing texts. Quote a dictation answer only if the report already quotes it.

## Finish
Reply with: findings count, FIX / NO_CHANGE counts, the PR URL (or why there is none).
Remind the reader that the backend re-seeds the changed content on its next restart after merge.
