# 04 · API contract (`/api/v1`)

The JSON contract between `backend-agent` and `frontend-agent`. Both implement **exactly**
this. All timestamps are ISO-8601 UTC strings; local dates are `YYYY-MM-DD`.
Auth header: `Authorization: Bearer <jwt>`.

### Error format (all non-2xx)
```json
{ "status": 400, "error": "VALIDATION_FAILED", "message": "Readable message", "path": "/api/v1/...",
  "timestamp": "...", "fieldErrors": {"email": "must be a valid email"} }
```
Error codes: `VALIDATION_FAILED` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404,
`EMAIL_TAKEN` 409, `LESSON_LOCKED` 409, `RATE_LIMITED` 429, `INTERNAL` 500.

---
## Shared types (TypeScript notation)
```ts
type Level = 'EASY' | 'MEDIUM' | 'HARD';
type ExerciseType = 'READING' | 'WRITING' | 'LISTENING';
type WordStatus = 'NOT_INTRODUCED' | 'LEARNING' | 'REVIEW' | 'MASTERED';
type VocabMode = 'DE_TO_EN_CHOICE' | 'EN_TO_DE_TYPE' | 'LISTEN_TYPE' | 'ARTICLE';

interface Word { id: string; level: Level; theme: string; lemma: string; article: 'der'|'die'|'das'|null;
  partOfSpeech: string; plural: string|null; translation: string; altTranslations: string[];
  ipa: string; pronunciationHint: string; exampleDe: string; exampleEn: string; introducedOnDay: number; }

interface User { id: string; email: string; displayName: string; createdAt: string; settings: Settings; }
interface Settings { timezone: string; speechRate: number; voiceName: string|null;
  theme: 'light'|'dark'|'system'; reminderTime: string|null; }

interface WordProgressView { wordId: string; status: WordStatus; box: number; dueAt: string|null;
  recentAccuracy: number|null; last5: boolean[];   // newest first
  timesSeen: number; timesCorrect: number; }
```

---
## Auth & user
| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `{email, password, displayName, timezone?}` | 201 `{token, user: User}` |
| POST | `/auth/login` | `{email, password}` | 200 `{token, user: User}` |
| GET | `/me` | — | `User` |
| PATCH | `/me/settings` | `Partial<Settings>` | `User` |

---
## Content (public, cacheable: `ETag` = contentVersion, supports 304)
| Method | Path | Response |
|---|---|---|
| GET | `/content/version` | `{version: string, counts: {words, exercises, lessons}}` (no cache headers) |
| GET | `/content/words?level=` | `Word[]` (all 450 if no level) |
| GET | `/content/words/{id}` | `Word` |
| GET | `/content/lessons` | `LessonSummary[]` = `{day, level, kind, title, theme, newWordCount, exerciseTypes: ExerciseType[]}` |
| GET | `/content/lessons/{day}` | `LessonDetail` (below) |
| GET | `/content/exercises?type=&level=` | `ExerciseSummary[]` = `{id, type, level, title, topic, estimatedMinutes}` |
| GET | `/content/exercises/{id}` | `ExercisePublic` (**answer keys removed**) |

```ts
interface LessonDetail { day: number; level: Level; kind: 'LEARN'|'REVIEW'|'FINAL'; title: string; theme: string;
  objectives: string[]; newWords: Word[]; exercises: ExerciseSummary[];
  grammarNote: {title: string; bodyMarkdown: string; examples: {de: string; en: string}[]} | null;
  culturalTip: string | null; review: {weakWords: number; retakeLowestExercises: number} | null; }

interface ExercisePublic { id; type; level; title; topic; instructions; estimatedMinutes; wordIds: string[];
  reading?: { passageDe: string; questions: {id; kind: 'MCQ'|'TRUE_FALSE'; prompt; options: string[]}[] };
  listening?: { audioText: string; speechRate: number;          // audioText is needed for TTS; UI must hide it until submit
                items: {id; kind: 'DICTATION'|'MCQ'; prompt; segmentText?: string; options?: string[]}[] };
  writing?: { promptEn: string; requiredWords: {id, lemma, translation}[]; minWords; maxWords; minSentences; rubricFocus: string[] }; }
```
Removed from public responses: `answerIndex`, `acceptedAnswers`, `explanation`, `passageEn`, `modelAnswerDe`.
(The listening text has to reach the browser for TTS. That's an accepted trade-off; the UI hides it.)

---
## Vocabulary (auth)
| Method | Path | Body / Query | Response |
|---|---|---|---|
| GET | `/vocab/progress` | `?level=&status=` | `WordProgressView[]` (includes NOT_INTRODUCED rows for every word matching the filter) |
| GET | `/vocab/progress/{wordId}` | — | `WordProgressView & {history: {at, correct, almost, mode}[]}` |
| POST | `/vocab/introduce` | `{wordIds: string[]}` (max 20) | `WordProgressView[]` |
| GET | `/vocab/session` | `?size=20&level=&focus=MIXED\|WEAK\|DUE` | `VocabSession` |
| POST | `/vocab/answers` | `VocabAnswer` | `VocabAnswerResult` |
| GET | `/vocab/weak` | `?limit=20` | `(WordProgressView & {word: Word})[]` sorted weakest first |

```ts
interface VocabSession { items: VocabItem[]; composition: {due: number; weak: number; recent: number}; }
interface VocabItem { itemId: string; wordId: string; mode: VocabMode;
  prompt: string;                 // DE lemma, EN translation, or '' for LISTEN_TYPE
  ttsText?: string;               // LISTEN_TYPE: text to speak
  options?: string[];             // DE_TO_EN_CHOICE (4 options) / ARTICLE (['der','die','das'])
}
interface VocabAnswer { wordId: string; mode: VocabMode; answer: string; responseMs: number; lessonDay?: number; }
interface VocabAnswerResult { correct: boolean; almost: boolean; expected: string; note?: string;  // e.g. "Remember the article: die"
  progress: WordProgressView; promoted: boolean; becameWeak: boolean; xpEarned: number; }
```
The server checks the answer (see 06 §Answer checking). The client never decides correctness.

---
## Exercises (auth)
| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/exercises/{id}/attempts` | `{answers: Answers, lessonDay?: number, durationSec?: number}` | 201 `AttemptResult` |
| GET | `/exercises/{id}/attempts` | — | `AttemptResult[]` newest first (max 20) |
| GET | `/exercises/progress` | `?type=&level=` | `{exerciseId, bestScore, attempts, lastAttemptAt, passed}[]` |

```ts
type Answers =
  | { kind: 'READING'; choices: Record<string /*questionId*/, number> }
  | { kind: 'LISTENING'; responses: Record<string /*itemId*/, string | number> }
  | { kind: 'WRITING'; text: string };

interface AttemptResult { attemptId: string; exerciseId: string; type: ExerciseType; submittedAt: string;
  score: number; passed: boolean; graderType: 'AUTO'|'RUBRIC'|'RUBRIC+AI'; isBest: boolean;
  itemResults: {id: string; correct: boolean; score: number; given: string; expected: string; explanation?: string}[];
  reveal: { passageEn?: string; audioText?: string; modelAnswerDe?: string };
  writingFeedback?: {
    rubric: {criteria: {key: string; label: string; score: number; max: number; comment: string}[]};
    ai?: {correctedText: string; summary: string;
          issues: {original: string; correction: string; explanation: string; category: 'GRAMMAR'|'SPELLING'|'WORD_CHOICE'|'WORD_ORDER'|'STYLE'}[]};
    aiUnavailableReason?: string; };
  xpEarned: number; }
```

---
## Explanations (auth, spec 09)
| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/explain` | `ExplainRequest` | 200 `ExplainResult` |

```ts
type ExplainRequest =
  | { kind: 'VOCAB'; wordId: string; mode: VocabMode; answer: string }   // answer ≤ 200 chars
  | { kind: 'EXERCISE'; attemptId: string; itemId: string };            // the caller's own attempt
interface ExplainResult { source: 'AI' | 'BASIC'; cached: boolean;
  explanation: { summary: string; rule: string | null; examples: {de: string; en: string}[]; tip: string | null };
  aiUnavailableReason?: string;        // set when source = BASIC
  remainingToday: number | null; }     // AI calls left today; null when AI is not configured
```
Errors: 400 `VALIDATION_FAILED` when the answer or item is correct, fields are missing, or the attempt is a writing
attempt; 404 `NOT_FOUND` for an unknown word, an unknown item, or an attempt that is not the caller's. An unavailable
AI, a timeout or a used-up daily limit is **not** an error: the response is `source: 'BASIC'`.

---
## Lessons / track (auth)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/lessons/track` | — | `TrackStation[]` (100) |
| GET | `/lessons/today` | — | `{station: TrackStation, lesson: LessonDetail}` (the lowest-numbered lesson that is IN_PROGRESS or AVAILABLE, else the next locked one) |
| POST | `/lessons/{day}/start` | — | `LessonRun` (409 `LESSON_LOCKED` if locked) |
| GET | `/lessons/{day}/run` | — | `LessonRun` |
| POST | `/lessons/{day}/steps/{step}` | `{}` step ∈ `warmup|newWords|grammar|exercises` | `LessonRun` |
| POST | `/lessons/{day}/complete` | — | `LessonCompletion` |

```ts
type StationStatus = 'LOCKED' | 'UNLOCKS_TOMORROW' | 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED';
interface TrackStation { day: number; level: Level; kind: string; title: string; status: StationStatus;
  score: number|null; completedAt: string|null; unlocksOn: string|null /* local date */; }
interface LessonRun { day: number; status: StationStatus; steps: Record<'warmup'|'newWords'|'grammar'|'exercises', boolean>;
  warmupWordIds: string[];     // up to 12 due/weak words, chosen when the run starts
  exerciseIds: string[];       // from content, or resolved for REVIEW lessons
  reviewWordIds: string[];     // REVIEW lessons only
  exerciseScores: Record<string, number>; }
interface LessonCompletion { day: number; score: number; xpEarned: number; streak: number;
  nextDay: number|null; nextUnlocksOn: string|null; certificate: boolean /* true after day 100 */; }
```
Rules: starting a lesson introduces its `newWordIds` (creates `word_progress` rows,
box 0, due now). `complete` needs all four steps to be true (otherwise 409
`VALIDATION_FAILED`); the exercises step needs at least one attempt for each lesson exercise.

---
## Stats (auth)
| Method | Path | Response |
|---|---|---|
| GET | `/stats/overview` | `{xp, currentStreak, longestStreak, lessonsCompleted, trackPercent, wordsByStatus: Record<WordStatus, number>, dueNow, weakCount, skills: {READING:{avg,attempts}, WRITING:{...}, LISTENING:{...}, VOCAB:{accuracy, answers}}}` |
| GET | `/stats/activity?from=&to=` | `{date, xp, answers, minutes}[]` |
| GET | `/stats/history?metric=vocabAccuracy\|wordsIntroduced\|skillScore&type=` | `{date, value}[]` (daily, last 90 days) |

OpenAPI docs are served at `/swagger-ui.html` and must match this file.

---
## Behaviour notes (clarifications, no shape change)
- Optional fields marked `?` are **omitted** when absent; fields typed `| null` are always present (may be `null`).
- `VocabAnswerResult.promoted` = the word's status went up (LEARNING → REVIEW → MASTERED); `becameWeak` = the word
  was not weak before this answer and is weak after it. `POST /vocab/answers` for a word that wasn't introduced yet
  introduces it first.
- `VocabSession.composition`: each item is counted once; filler items (lowest box) count as `due`, so
  `due + weak + recent == items.length`.
- `LessonRun` on `start`: steps that have nothing to do are pre-set to `true` (`warmup` when no due/weak words,
  `newWords` for REVIEW/FINAL, `grammar` when `grammarNote` is null, `exercises` when there are none).
  `start` is idempotent for IN_PROGRESS/COMPLETED runs (except a FINAL that wasn't passed: then it resets the run).
  `GET /lessons/{day}/run` for a lesson that wasn't started returns its computed status with all steps `false`.
  Steps/complete on a lesson that wasn't started: 409 `LESSON_LOCKED` if locked, else 409 `VALIDATION_FAILED`.
  Unknown step name: 400 `VALIDATION_FAILED`.
- Send `lessonDay` with vocab answers and exercise attempts made inside a lesson: answers on the lesson's words
  feed the quiz accuracy, attempts feed `exerciseScores` (best score per exercise in this run). Completing a lesson
  again (replay) keeps the first `completedLocalDate`, keeps the best score and earns 0 XP.
  `LessonCompletion.nextUnlocksOn` is `null` when the next day is already available.
- `GET /stats/activity` defaults to the last 84 days (12 weeks) and returns only days with activity;
  `answers` counts vocab answers. `GET /stats/history`: `vocabAccuracy` (0–1) and `skillScore` (0–100, optional `type`)
  return days with data only; `wordsIntroduced` is cumulative and has one point per day (90 points).
- `/stats/overview.currentStreak` is shown as 0 once the last active day is before yesterday; `trackPercent` is an
  integer 0–100.
- `GET /exercises/progress` lists only exercises the user has attempted.

