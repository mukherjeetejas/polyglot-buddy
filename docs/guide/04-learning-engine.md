# 04 · The learning engine

This page explains, in plain language and with real numbers, how Wortweg decides **when a word comes back**, **which words are
weak**, **what goes into a practice session**, **how answers and exercises are graded**, and **when the next lesson unlocks**.

The rules are specified in [`docs/specs/06-learning-engine.md`](../specs/06-learning-engine.md) and implemented as small pure Java
classes (no database, no clock inside them) so they can be unit-tested. Every tunable number lives in one file,
`backend/src/main/java/com/wortweg/config/EngineConfig.java`. The numbers below are those values.

Contents: [1 Leitner boxes](#1-leitner-boxes) · [2 Recent accuracy and weak words](#2-recent-accuracy-and-weak-words) ·
[3 Session composition](#3-practice-session-composition) · [4 Checking a vocabulary answer](#4-checking-a-vocabulary-answer) ·
[5 Exercise graders](#5-exercise-graders) · [6 XP and streak](#6-xp-and-streak) · [7 Lesson unlocking](#7-lesson-unlocking) ·
[8 Review and final](#8-review-days-and-the-final-test)

## 1. Leitner boxes

Every word you have been introduced to sits in one of seven boxes, 0 to 6. The higher the box, the longer you wait before seeing
the word again.

| Box | Wait after reaching it | Status shown to you |
|---|---|---|
| 0 | none (new word, due immediately) | Learning |
| 1 | 10 minutes | Learning |
| 2 | 1 day | Learning |
| 3 | 2 days | Review |
| 4 | 4 days | Review |
| 5 | 8 days | Review |
| 6 | 16 days | Mastered (if your last 3 answers were all correct), otherwise Review |

**Rules**

- A **correct** answer moves the word up one box (maximum 6) and schedules it after that box's wait.
- An **almost** answer (see section 4) also moves up one box, but counts only half in accuracy.
- A **wrong** answer moves it down **two** boxes (never below box 1), schedules it again in **10 minutes**, and adds 1 to
  `consecutiveWrong` (a correct answer resets that to 0).
- Mastered is not forever: a wrong answer drops the box by two (6 to 4), which makes it Review again.

**Worked example: the journey of one word**

| Answer | Box before to after | Next due | Status after |
|---|---|---|---|
| (introduced) | new, in box 0 | now | Learning |
| correct | 0 to 1 | in 10 min | Learning |
| correct | 1 to 2 | in 1 day | Learning |
| correct | 2 to 3 | in 2 days | Review |
| correct | 3 to 4 | in 4 days | Review |
| **wrong** | 4 to **2** | in **10 min** | Learning |
| correct | 2 to 3 | in 2 days | Review |

A real response from the API for a word answered wrong from box 0: the box went to **1** (not below 1), `dueAt` ten minutes later,
`status: LEARNING`.

## 2. Recent accuracy and weak words

For every word the app remembers your **last 10 answers** (newest first) but only the **newest 5** count towards "recent accuracy".
Newer answers count more:

| Position (newest first) | 1st | 2nd | 3rd | 4th | 5th |
|---|---|---|---|---|---|
| Weight | 1.0 | 0.8 | 0.6 | 0.4 | 0.2 |

Each answer is worth **1** if correct, **0.5** if "almost", **0** if wrong. Then

```
recentAccuracy = sum(weight x value) / sum(weights of the answers you have)
```

(If you have fewer than 5 answers, only their weights are used in the denominator.)

A word is **weak** when **either**

- it has **at least 2 answers** and `recentAccuracy < 0.6`, **or**
- `consecutiveWrong >= 2` (two or more wrong answers in a row, up to now).

**Worked example 1.** A word answered ✓ ✗ ✗ ✓ ✗ (newest first, so the most recent answer was correct):

```
(1.0 x 1) + (0.8 x 0) + (0.6 x 0) + (0.4 x 1) + (0.2 x 0) = 1.4
1.4 / (1.0 + 0.8 + 0.6 + 0.4 + 0.2) = 1.4 / 3.0 = 0.47   ->  below 0.6  ->  WEAK
```

**Worked example 2: recency matters.** ✗ ✓ ✓ ✓ ✓ (the newest answer was wrong, the four before it right):

```
(0) + 0.8 + 0.6 + 0.4 + 0.2 = 2.0   ->   2.0 / 3.0 = 0.67   ->  not weak (and consecutiveWrong is only 1)
```

Flip the order, ✓ ✓ ✓ ✓ ✗ (oldest answer wrong): `(1.0+0.8+0.6+0.4)/3.0 = 0.93`. Same five answers, very different pictures
of how you are doing *now*.

**Worked example 3: the one-wrong rule.** One wrong answer alone does not make a word weak (only 1 answer, `consecutiveWrong` is 1).
Two wrong answers in a row do, whatever the accuracy. Three wrong in a row (the acceptance test AC5) gives accuracy 0 and
`consecutiveWrong` 3.

### Worked example: a word that turns weak and recovers

These are real responses from the API for *der Name* (`w-easy-008`), typing mode, three answers in a row:

| # | Typed | Result | Box | History, newest first | recentAccuracy | Weak? |
|---|---|---|---|---|---|---|
| 1 | `Name` | wrong, note "Article: der" | 0 to 1 | ✗ | 0.0 (only 1 answer) | no (needs 2 answers) |
| 2 | `der Name` | correct | 1 to 2 | ✓ ✗ | 1.0 / 1.8 = **0.556** | **yes**, `becameWeak: true` |
| 3 | `der Nme` | almost, note "Watch the spelling" | 2 to 3 | ½ ✓ ✗ | (0.5 + 0.8 + 0) / 2.4 = **0.542** | still weak (`becameWeak: false`) |

After answer 3 the word is in box 3 (status Review, `promoted: true`), yet it is **still weak**, because its recent accuracy is
below 0.6. It keeps coming back in practice until enough good answers push the weighted average up.

### Weakness score

Weak words are ordered by `(1 - recentAccuracy) + 0.15 x consecutiveWrong` (higher is weaker). For ✓✗✗✓✗ that is 0.53; for three
wrong in a row it is 1.0 + 0.45 = **1.45**, so it sorts first. This ordering drives the dashboard list, `GET /vocab/weak`, practice sessions and
review days.

## 3. Practice session composition

`GET /vocab/session?size=20` builds the session on the server (`SessionBuilder`). The pool is the words you have been introduced to
(optionally filtered by level). With `N` = size:

1. **Weak first.** Take up to `ceil(0.3 x N)` weak words, weakest first. For N = 20 that is up to **6**; for N = 10 up to 3.
2. **Due.** Add words whose `dueAt` is now or earlier, oldest due first, lower box first.
3. **More weak, if needed.** If there were too few due words to fill the session, more weak words are added.
4. **Recent.** Add words introduced in the last 3 days that are not mastered.
5. **Fill.** Any remaining slots go to the lowest-box words.
6. No duplicates, and the order is shuffled so the same word never appears twice in a row.

`focus=WEAK` returns only weak words and `focus=DUE` only due words. The response also reports the composition, e.g.
`{"due":16,"weak":4,"recent":0}`, which is the "4 weak · 16 due · 0 recent" line on the practice screen. Each item counts once, and filler items
count as `due`, so the three numbers always add up to the number of items. The size is clamped to 1-50.

**Which mode does each word get?**

| Word | Mode |
|---|---|
| Weak (any box) | typing: English to German, or listen and type (50/50) |
| Box 0-1 | choose the English from 4 options (nouns get the der/die/das question 30% of the time) |
| Box 2-3 | randomly: type the German, listen and type, or (nouns only) article |
| Box 4 and up | type the German or listen and type |

The 3 wrong options in a multiple-choice item are translations of other words from the same level and part of speech (the same
theme if possible), never equal to the right answer.

## 4. Checking a vocabulary answer

`AnswerChecker` normalises text first: trim, collapse spaces, lower-case, and strip `. , ! ? ; : " '` and typographic quotes. Umlauts are kept.

| Mode | Rule |
|---|---|
| `DE_TO_EN_CHOICE` | Exact match with the translation (or one of the alternative translations) |
| `ARTICLE` | Must equal the noun's article. (A non-noun in this mode is checked like a typed word; see [known differences](known-differences.md).) |
| `EN_TO_DE_TYPE`, `LISTEN_TYPE` | Target is "article + lemma" for nouns (`der Name`), just the lemma otherwise |

For the two typing modes, in this order:

1. Exactly equal to the target after normalising: **correct**.
2. Noun typed with no article or the wrong article: **wrong**, note "Article: der". (`Name` or `die Name` for *der Name*.)
3. Equal only after folding umlauts (ä=ae, ö=oe, ü=ue, ß=ss): **almost**, note "Use ä/ö/ü/ß". (`schoen` for *schön*.)
4. Target longer than 4 characters and exactly one edit away: **almost**, note "Watch the spelling". (`der Nme`.)
5. Anything else: **wrong**.

XP for vocabulary: correct **2**, almost **1**, wrong **0**.

## 5. Exercise graders

Every score is an integer from 0 to 100, and **70 or more passes**.

### Reading (`graderType: AUTO`)

`score = round(100 x correct / total)`. Real example: 2 of 5 questions right gives **40**.

### Listening (`AUTO`)

Each item scores 0 to 1 and the exercise score is `round(100 x mean)`.

- **Multiple choice:** 1 or 0.
- **Dictation:** your text and each accepted answer are normalised and split into words; the score is
  `max(0, 1 - wordEditDistance / wordsInExpected)`. If the text becomes exactly right once umlauts are folded, the item gets at least **0.9**.
  The best of the accepted answers is used. An item counts as "correct" at **0.85 or higher**.

Worked example for the sentence *Ich heiße Anna.* (3 words):

| You type | Word edit distance | Score | Correct? |
|---|---|---|---|
| `Ich heiße Anna` (no full stop) | 0 | 1.00 | yes |
| `ich heisse anna` | 1 (heisse vs heiße) but folds to the same text | 0.67, raised to **0.90** | yes |
| `Ich heiße Anne` | 1 | 0.67 | no, but earns 0.67 of an item |
| `Guten Morgen` | 3 | 0.00 | no |

Real example: a 4-item listening exercise where you get one multiple-choice item right and leave the rest blank: `round(100 x 1 / 4)` = **25**.
(The dictation prompts that quote only part of a sentence say "write only ..." so the segment, not the whole sentence, is what is graded.)

### Writing (`RUBRIC`, optionally `RUBRIC+AI`)

The rubric always runs. It scores five criteria out of 100:

| Criterion | Max | What it measures |
|---|---|---|
| Length | 20 | Word count inside the exercise's range (too short: proportional; too long: 10) |
| Required words | 30 | The share of required words used (any listed form or the lemma, case and umlaut insensitive; each counts once) |
| Sentences | 15 | Number of **distinct** sentences versus the minimum |
| German | 15 | The share of words that are not English stopwords or English-only patterns (full marks at 95% or more, none at 60% or less) |
| Capitalised nouns | 20 | Of the listed nouns that appear, how many are written with a capital letter |

Three factors stop repetition and lists from earning credit (added after review round 1, where the same three words repeated scored 100):

- `tokenVariety`: distinct words / words (the type-token ratio). No credit at 0.2 or less, full credit at 0.5 or more.
- `sentenceVariety`: distinct sentences / sentences.
- `coverage = min(1, words / minWords)`.

Length is multiplied by `min(tokenVariety, sentenceVariety)`, sentences by `tokenVariety`, and German and capitalisation by
`min(coverage, variety)`.

**Real examples** (exercise `wr-easy-01`, minimum 25 words, 3 sentences, required words *Hallo*, *Name*, *sein*, no AI key):

| Text | Length | Required | Sentences | German | Caps | Score |
|---|---|---|---|---|---|---|
| A natural 28-word message with greeting, name, age and a question | 20 | 30 | 15 | 15 | 20 | **100** |
| `hello` | 1 | 0 | 5 | 0 | 1 | **7** |
| `Hallo Name sein.` repeated 10 times | 0 | 30 | 0 | 0 | 0 | **30** |

For the spam text: 30 words but only 3 different ones, so the type-token ratio is 3/30 = 0.1 and `tokenVariety` is 0; only 1 of 10 sentences is
distinct. Variety is 0, which zeroes length, sentences, German and capitalisation. Only the required-words credit (30) remains, and 30 does not pass.

**Limits of a rule-based grader (be aware).** It can verify form, not meaning. A shuffled "word salad" of a good answer scored 90 and a good
German text for a *different* prompt scored 80 in review round 2. The model answer is shown after every submission, so a learner can copy it on the next try.
The rubric cannot find grammar mistakes. That is what the optional AI step is for, and it is a known limitation of the no-key mode.

**Optional AI feedback.** If `ANTHROPIC_API_KEY` is set (and `AI_ENABLED` is not `false`), the server makes **one** Claude call per attempt, with a system prompt that
contains the task, required words, CEFR level and grammar focus, and the learner's text as the user message. The reply must be JSON:
`{correctedText, summary, issues[{original, correction, explanation, category}], scoreAdjustment}`. The adjustment is between -20 and +10.
`finalScore = clamp(rubric + adjustment, 0, 100)` and `graderType` becomes `RUBRIC+AI`. Timeout 30 s, at most 1,500 output tokens. On any failure
the rubric score stands and `aiUnavailableReason` explains why. The result is stored in the attempt and never fetched twice.

## 6. XP and streak

| Action | XP |
|---|---|
| Vocabulary answer | correct 2, almost 1, wrong 0 |
| Exercise attempt | `round(score / 10)`, plus **5** on the first pass of that exercise |
| Lesson completed (first time) | `30 + round(lessonScore / 5)` |

Examples: a first-time perfect writing attempt is `10 + 5 = 15` XP (seen in the API response); a reading score of 40 earns 4.

**Lesson score** = the average of: the new-word quiz accuracy (as a percentage) and the best score of each of the lesson's exercises in this run.
Example: quiz answers worth 1, 1, 0.5, 0 (accuracy 2.5/4 = 62.5), reading best 80, listening best 75 gives `(62.5 + 80 + 75) / 3 = 72.5`, rounded to **73**,
so the lesson earns `30 + round(73 / 5) = 30 + 15 = 45` XP. Replaying a completed lesson keeps your best score and earns nothing.

**Streak.** On any XP-earning action, with `today` as your local date: already active today means no change; last active yesterday means streak + 1;
anything else resets it to 1. The dashboard shows 0 if your last active day was before yesterday.

## 7. Lesson unlocking

`UnlockPolicy` computes every station's status on the fly. For day `d`:

1. If you have stored progress for it: **In progress** or **Completed**.
2. Day 1 is always **Available**.
3. If day `d-1` is completed: when your local date is **after** the day it was completed, `d` is **Available**; otherwise it is **Unlocks tomorrow**
   with `unlocksOn = completedLocalDate + 1 day`.
4. Otherwise **Locked**.

Starting a Locked or Unlocks-tomorrow day returns `409 LESSON_LOCKED`.

Real example (timezone Europe/Berlin): day 1 completed on 2026-12-14. The track then reports day 2 as
`{"status":"UNLOCKS_TOMORROW","unlocksOn":"2026-12-15"}` and `POST /lessons/2/start` answers
`409 {"error":"LESSON_LOCKED","message":"Day 2 unlocks on 2026-12-15"}`. At local midnight it flips to Available.

Because "the day" is computed from your timezone setting, changing the timezone to one that is already on the next calendar day unlocks the next lesson
early. That is a known, accepted gap ([known differences](known-differences.md)).

## 8. Review days and the final test

- **Days 91-99 (REVIEW).** When you start one, the server picks and **freezes** (in `lesson_progress.resolvedReview`) the **25 weakest** words (padded with the lowest-box words if
  fewer are weak) and the **2 exercises with your lowest best score** (ties: the one you practised longest ago; if you attempted fewer than 2, unattempted B1
  exercises fill in, avoiding the final test's exercises when possible). The warm-up uses those words; there is no new-words step.
- **Day 100 (FINAL).** Six fixed B1 exercises (two reading, two writing, two listening). A lesson score of **70 or more** passes and shows the certificate.
  If you do not pass, `POST /lessons/100/start` resets the run so you can try again.

## Where to read the code

| Topic | Class |
|---|---|
| Boxes, due dates, status | `vocab/LeitnerScheduler.java` |
| Recent accuracy and weak | `vocab/RecentAccuracy.java` |
| Sessions | `vocab/SessionBuilder.java` |
| Answer checking | `vocab/AnswerChecker.java`, `common/GermanText.java` |
| Graders | `exercise/ReadingGrader`, `ListeningGrader`, `WritingRubricGrader`, `WritingAiGrader` |
| Unlocking and review | `lesson/UnlockPolicy.java`, `lesson/ReviewResolver.java`, `lesson/LessonService.java` |
| All numbers | `config/EngineConfig.java` |

Next: [05 API reference](05-api-reference.md).
