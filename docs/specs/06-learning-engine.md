# 06 · Learning engine: spaced repetition, weak words, grading, unlocking

Every rule here is deterministic and unit-tested. Put tunable numbers in one `EngineConfig` class.

## 1. Leitner boxes & due dates
Boxes 0–6, with intervals: `[0m, 10m, 1d, 2d, 4d, 8d, 16d]`.
- **Correct** (incl. "almost"): `box = min(box+1, 6)`, `dueAt = now + interval[box]`.
  "Almost" answers move up the box but count as **0.5** in the accuracy calculation.
- **Wrong**: `box = max(box-2, 1)`, `dueAt = now + 10m`, `consecutiveWrong++`.
- New/introduced word: box 0, `dueAt = now`.
- Status: `box ≤ 2 → LEARNING`, `3–5 → REVIEW`, `box 6 and last 3 answers correct → MASTERED`.
  A wrong answer on a MASTERED word sets it back to REVIEW (box 4 → follows the wrong rule).

## 2. "Last few responses" & weak words
`history` keeps the 10 newest answers. **Recent accuracy** uses the newest 5, weighted by recency:
```
weights (newest → oldest) = [1.0, 0.8, 0.6, 0.4, 0.2]
value(answer) = correct ? (almost ? 0.5 : 1) : 0
recentAccuracy = Σ wᵢ·valueᵢ / Σ wᵢ    (over the answers available)
```
A word is **weak** when it has ≥ 2 answers and `recentAccuracy < 0.6`, **or**
`consecutiveWrong ≥ 2`. Weakness score (for sorting) = `(1 − recentAccuracy) + 0.15·consecutiveWrong`.

## 3. Practice session builder (`GET /vocab/session`)
Pool = the user's introduced words (optionally filtered by level). With `size = N`:
1. **Weak**: up to `ceil(0.3·N)` weakest words (more if there aren't enough due words).
2. **Due**: words with `dueAt ≤ now`, ordered by `dueAt` asc, then lower box first.
3. **Recent**: words introduced in the last 3 days that are not mastered.
4. Fill any remaining slots with the lowest-box words; no duplicates; shuffle while
   making sure the same word never appears twice in a row.
`focus=WEAK` → only weak words; `focus=DUE` → only due words.
Mode per item: box 0–1 → `DE_TO_EN_CHOICE` (or `ARTICLE` for nouns 30% of the time);
box 2–3 → random of `EN_TO_DE_TYPE` / `LISTEN_TYPE` / `ARTICLE` (nouns);
box ≥ 4 → `EN_TO_DE_TYPE` or `LISTEN_TYPE`. Weak words always get a typing mode.
Wrong options for `DE_TO_EN_CHOICE`: 3 translations from the same level and part of
speech (same theme if possible), never the same as the correct one.

## 4. Answer checking (vocab)
`normalize(s)`: trim, collapse spaces, lowercase, remove the punctuation `.,!?;:"'`.
Umlaut leniency: `ä↔ae, ö↔oe, ü↔ue, ß↔ss`.
- `DE_TO_EN_CHOICE` / `ARTICLE`: exact option match.
- `EN_TO_DE_TYPE` / `LISTEN_TYPE`: target = `article + " " + lemma` for nouns, else `lemma`.
  - exact normalized match → correct.
  - match only after umlaut folding → **almost** (note: "Use ä/ö/ü/ß").
  - noun typed without an article, or with the wrong one → **wrong**, with the note "Article: die".
  - Levenshtein distance 1 on targets longer than 4 chars → **almost** (note: "Watch the spelling").
- Also accept `altTranslations` for EN targets.
XP: correct 2, almost 1, wrong 0.

## 5. Exercise graders
All scores are integers 0–100. `passed = score ≥ 70`.

**Reading (AUTO)**: `score = round(100 · correct / total)`.

**Listening (AUTO)**: per item:
- MCQ: 1 or 0.
- DICTATION: tokenize both (normalize, keep umlauts), word-level Levenshtein →
  `itemScore = max(0, 1 − dist / max(len(expected), 1))`; if umlaut folding alone would make
  it exact, `itemScore = max(itemScore, 0.9)`. Use the best of `acceptedAnswers`.
  `correct = itemScore ≥ 0.85`.
`score = round(100 · mean(itemScores))`.

**Writing (RUBRIC, always runs)**: 100 points. First compute three factors (all in [0, 1]):
- `tokenVariety`: `TTR = distinct tokens / tokens` (tokens lower-cased and umlaut-folded);
  `tokenVariety = clamp((TTR − 0.2) / (0.5 − 0.2), 0, 1)`, i.e. full credit at TTR ≥ 0.5, none at ≤ 0.2.
- `sentenceVariety = distinct sentences / sentences` (sentences split on `.!?`; two sentences are the same
  if they are equal after lower-casing, umlaut folding, dropping punctuation and collapsing whitespace).
  `variety = min(tokenVariety, sentenceVariety)`.
- `coverage = min(1, words / minWords)`.

| Criterion | Max | Rule |
|---|---|---|
| Length | 20 | base: within [min,max] → 20; else 20 × (words/min) if short, 10 if too long. Score = base × `variety` |
| Required words | 30 | 30 × (found / required); a word counts as found if any of its `forms` or its lemma appears (case-insensitive, umlaut-folded). Each required word counts at most once, however often it is repeated |
| Sentences | 15 | only **distinct** sentences count: 15 × min(1, distinct / minSentences) × `tokenVariety` |
| German-ness | 15 | share of tokens not in a small English stopword list (the, and, is, I, you, ...) and containing no English-only patterns; ≥ 0.95 → 15, linear down to 0 at 0.6. Then × min(`coverage`, `variety`) |
| Capitalised nouns | 20 | of the required words/nouns that appear, the share written with a capital letter. Then × min(`coverage`, `variety`) |

Each criterion is rounded to an integer after its multiplier. The variety and coverage factors stop
repeated filler (e.g. "Hallo Name sein." × 10) and a bare list of the required words from passing:
German-ness and capitalisation are only earned in proportion to a real, varied text. All thresholds
(0.2, 0.5) live in `EngineConfig`.
`graderType = RUBRIC`.

**Writing (AI, optional)**: if `app.ai.enabled`, call the Claude Messages API once per
attempt with a system prompt that asks for **JSON only**:
`{correctedText, summary, issues[{original, correction, explanation, category}], scoreAdjustment}`
where `scoreAdjustment` ∈ [-20, +10], based on grammar accuracy at the exercise's CEFR level.
Final score = clamp(rubric + scoreAdjustment, 0, 100); `graderType = RUBRIC+AI`.
Include the prompt, required words, CEFR level and `rubricFocus` in the request. Timeout
30 s; on any error or invalid JSON, keep the rubric score and set `aiUnavailableReason`.
Store the result in the attempt. Never call the AI twice for the same attempt.
`max_tokens` 1500. Send the user text as user content, never inside the system prompt.

## 6. XP & streak
- Vocab: as in §4. Exercise attempt: `round(score / 10)` + 5 bonus on the first pass.
  Lesson complete: 30 + `round(lessonScore / 5)`.
- Lesson score = mean of (quiz accuracy for new words × 100, each exercise's best score in this run).
- Streak: on any XP-earning action, with `today` = the user's local date:
  `lastActive == today` → no change; `lastActive == today−1` → streak+1; otherwise streak = 1.
  Update `longestStreak` and the `activity_days` record.

## 7. Lesson unlocking (`UnlockPolicy`)
For each day d (1..100), with `prev = progress(d−1)`:
- d = 1 → AVAILABLE (or the stored status).
- If there's a stored progress: IN_PROGRESS / COMPLETED.
- Else if `prev.status == COMPLETED`:
  - `today(userTz) > prev.completedLocalDate` → AVAILABLE
  - else → UNLOCKS_TOMORROW (`unlocksOn = prev.completedLocalDate + 1`)
- Else → LOCKED.
Only one lesson can be AVAILABLE-and-not-started at a time.
`POST /lessons/{d}/start` on LOCKED or UNLOCKS_TOMORROW → 409 `LESSON_LOCKED`.

## 8. REVIEW and FINAL lessons
- On `start` of a REVIEW lesson, resolve and **freeze** in `lesson_progress.resolvedReview`:
  the N weakest introduced words (fill with lowest box if fewer are weak), and the K
  exercises with the lowest best score among exercises the user has attempted (ties →
  oldest attempt). If fewer than K have been attempted, fill with unattempted HARD exercises.
- The warm-up step of a REVIEW lesson uses `reviewWordIds`; it has no new-words step
  (mark `newWords` as true automatically).
- FINAL (day 100): exercises fixed in content (2 per type, HARD). Passing needs a
  lesson score ≥ 70; otherwise the run can be restarted (`POST /lessons/100/start` resets
  the run). `certificate = true` on pass.
