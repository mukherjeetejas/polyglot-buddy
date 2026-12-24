# 01 · Product spec

## Vision
A calm, beautiful daily habit: open Wortweg, do today's lesson (15–25 min), and in 100
days get from zero German to a solid B1 foundation. Words you keep getting wrong keep
coming back until they stick.

## Users
- Self-learners (multiple accounts on one deployment). Each user has fully separate
  progress. No admin UI is needed in v1.

## Levels
| Level | CEFR | Words | Reading | Writing | Listening | Track days |
|---|---|---|---|---|---|---|
| EASY | A1 | 100 | 20 | 20 | 20 | 1–30 |
| MEDIUM | A2 | 150 | 20 | 20 | 20 | 31–60 |
| HARD | B1 | 200 | 20 | 20 | 20 | 61–90 |
| (review) | — | — | — | — | — | 91–100 |

Totals: 450 words, 180 graded exercises (20 of each type per level), 100 lessons.

## Feature list

### F1 · Accounts
- Register (email, display name, password ≥ 8 chars), log in, log out. JWT, 7-day expiry.
- Settings: speech rate (0.6–1.2), preferred German voice (from the browser's voices),
  daily reminder time (stored only), theme (light / dark / system), timezone
  (auto-detected and editable; used for "one lesson per day").

### F2 · Vocabulary
- **Word browser**: all 450 words, filterable by level, theme, part of speech and my status
  (NEW / LEARNING / REVIEW / MASTERED / not introduced). Search in German or English.
- **Word detail**: lemma with article color (der = blue, die = red, das = green), plural,
  English translation, **IPA**, a plain-English pronunciation hint, example sentence
  (DE + EN), and a **▶ play** button (normal + slow) using browser speech synthesis
  (`de-DE`). Shows my last 5 answers as dots (green/red) and my recent accuracy.
- **Optional "Say it"** button: uses the browser SpeechRecognition API (`de-DE`) where
  supported. It shows the transcript and a match/no-match result. Practice only, not
  scored. Hidden when the browser doesn't support it.
- **Practice session** (default 20 items), built by the server from:
  due words + **weak words** (always ≥ 30% of the session when there are any) + a few
  recently introduced words. Modes mixed per item:
  - `DE_TO_EN_CHOICE`: German word → pick English (4 options)
  - `EN_TO_DE_TYPE`: English → type German (article required for nouns)
  - `LISTEN_TYPE`: hear it → type it
  - `ARTICLE`: noun → pick der/die/das
- Immediate feedback after each answer (correct / almost / wrong + the right answer +
  play button). End screen: accuracy, words promoted, words now weak.
- **Weak words** panel on the dashboard and vocab page: words whose weighted accuracy
  over the **last 5 answers** is below 60%, with ≥ 2 answers.
- "Learn these" button on the word browser lets users introduce words early.

### F3 · Exercises (graded)
- Library page: tabs Reading / Writing / Listening × level filter; each card shows title,
  estimated minutes and my best score.
- **Reading**: German passage (shown in the reading serif font). Tap any word that is in
  the word list to see a popover (translation, IPA, play, "add to my words"). Then 5–8
  questions (multiple choice / true-false). Auto-graded.
- **Listening**: audio via speech synthesis (play / slow / replay; the passage text stays
  hidden until submission). Items: dictation (type the sentence) and multiple choice.
  Auto-graded; dictation uses token similarity (see 06).
- **Writing**: an English prompt + required words + word-count range. User writes German.
  Graded by the rubric grader; if an AI key is configured, AI feedback adds
  corrections and explanations. Shows a model answer after submission.
- Every submission is stored as an attempt. Score 0–100, **pass ≥ 70**. Best score shown.
  Unlimited retries.

### F4 · 100-day track
- A visual "Fahrplan" (rail line) with 100 stations, colored by level.
  Station states: locked, available today, in progress, completed (with score), and
  "unlocks tomorrow".
- **One new lesson per calendar day** (in the user's timezone). Day N becomes available
  when day N−1 is completed *and* it is a later calendar day than when N−1 was completed.
  Day 1 is available right after registration. Completed lessons can always be replayed.
- **Lesson player** (stepper with progress bar):
  1. Warm-up: review of up to 12 due/weak words (skipped if none)
  2. New words: intro cards (with pronunciation) → quick quiz on them
  3. Grammar note (short markdown + examples)
  4. Two skill exercises (from the lesson definition)
  5. Summary: score, XP, streak, "next lesson unlocks tomorrow"
- Days 91–99 (REVIEW): personalized: 25 weakest words + re-take of my 2 lowest-scoring
  exercises (chosen at runtime from my attempts; defined in the lesson as rules).
- Day 100 (FINAL): fixed final assessment (6 exercises, defined in content) + certificate
  screen.

### F5 · Progress & dashboard
- Dashboard: today's lesson card (big CTA), streak (flame), XP, words by status (ring),
  due-now count, weak words list, skill averages (reading / writing / listening /
  vocab), and a 12-week activity heatmap.
- Progress page: accuracy over time (line), words learned over time, per-skill score
  history, track completion %, best/worst exercises.

### F6 · Landing page
- Public page with app pitch, the track visual, and register/login CTAs.

### F7 · Beginner start ("Complete beginner?")
Day 1 already asks questions in German ("Wie heißt die Lehrerin?", "Richtig / Falsch") and the UI uses German
labels ("Lektion starten", "Weiter", "Üben"). A complete beginner gets a two-minute on-ramp first.
- Route `/app/start`, page "Erste Schritte · Complete beginner?".
- **How it works (TL;DR)**: at most 6 one-line points covering the daily stop, the lesson steps, audio and
  umlaut buttons, review/weak words, pass mark and retries, and article colours.
- **25 starter words** in four groups: on-screen words (Heute, der Tag, die Lektion, starten, weiter, üben,
  wiederholen, die Übung, das Wort), skills (lesen, hören, schreiben), question words (wer, was, wie, wo,
  wie viel) and answers/glue (richtig, falsch, ja, nein, ist, und, nicht, sagt). Each shows German, English,
  a plain-English sound-it-out hint, ▶ / ▶ slow, and one example taken from the app's own UI or exercises.
- **Quick check**: 10 random starter words, German → pick the English from 4. Self-check only: not
  graded by the server, not stored, no XP, no effect on SRS or streaks.
- The starter words are **UI copy**, not learning content: they live in the frontend, are not seeded,
  do not count toward the 450 words and never create user data.
- Entry points: a dashboard banner while `lessonsCompleted < 3` (dismissible, per device), plus a
  permanent link in the side rail (desktop) and a help icon in the top bar (mobile).

## Acceptance criteria (high level)
- AC1: A fresh install with local MongoDB, after seeding, has exactly 450 words, 180 exercises and 100 lessons.
- AC2: Two users can use the app at the same time without seeing each other's data.
- AC3: Restarting the backend with unchanged seed files does not re-write content
  (log line: `Content up to date (version X)`).
- AC4: Exercise detail responses never contain `answerIndex`, `answer`, `acceptedAnswers`
  or `modelAnswerDe` before submission.
- AC5: A word answered wrong 3 times in a row shows up in the next practice session and
  in the weak-words list.
- AC6: Completing day 1 shows day 2 as "unlocks tomorrow"; after the date changes in the
  user's timezone it becomes available.
- AC7: The app works with no `ANTHROPIC_API_KEY` set (writing uses the rubric only).
- AC8: Lighthouse accessibility ≥ 90 on the dashboard; every page works at 375px width.
