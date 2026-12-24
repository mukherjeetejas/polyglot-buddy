# 05 · API reference

Base URL: `http://localhost:8080/api/v1`. All bodies are JSON. Timestamps are ISO-8601 UTC; local dates are `YYYY-MM-DD`.

This reference was built from the running app's OpenAPI document (`GET /api/v1/v3/api-docs`, 29 operations, 56 schemas) and
cross-checked against [`docs/specs/04-api-contract.md`](../specs/04-api-contract.md), which is the binding contract for field names and
semantics. Interactive docs: <http://localhost:8080/api/v1/swagger-ui.html>.

To regenerate the raw document: `curl http://localhost:8080/api/v1/v3/api-docs -o openapi.json`.

Authentication: `Authorization: Bearer <jwt>` on everything except the **public** endpoints (`/auth/*`, `GET /content/**`, OpenAPI/Swagger,
`/actuator/health`). A missing or bad token gives `401 UNAUTHORIZED`. (The OpenAPI file marks the content endpoints as secured because
of a global default; they are in fact public. See [known differences](known-differences.md).)

## Errors

Every non-2xx response has the same shape:

```json
{
  "status": 400,
  "error": "VALIDATION_FAILED",
  "message": "email must be a valid email",
  "path": "/api/v1/auth/register",
  "timestamp": "2026-12-14T09:03:32.850306300Z",
  "fieldErrors": { "email": "must be a valid email", "displayName": "must not be blank", "password": "must be at least 8 characters" }
}
```

| Code | HTTP | When |
|---|---|---|
| `VALIDATION_FAILED` | 400 (also 409 for "finish all steps first") | Bad input, malformed JSON, writing text over 2,000 characters |
| `UNAUTHORIZED` | 401 | No or invalid token, wrong email or password |
| `FORBIDDEN` | 403 | Rejected by the security layer (e.g. a disallowed CORS origin) |
| `NOT_FOUND` | 404 | Unknown word, exercise or lesson id |
| `EMAIL_TAKEN` | 409 | Registering an email that exists |
| `LESSON_LOCKED` | 409 | Starting a locked or "unlocks tomorrow" lesson |
| `RATE_LIMITED` | 429 | More than 10 login attempts per minute from one IP |
| `INTERNAL` | 500 | Unexpected server error |

## Endpoints

"Auth" is **public** or **JWT**.

### Auth and user

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/auth/register` | public | `{email, password (min 8), displayName (max 60), timezone?}` | 201 `{token, user}` |
| POST | `/auth/login` | public | `{email, password}` | 200 `{token, user}` |
| GET | `/me` | JWT | - | `User` |
| PATCH | `/me/settings` | JWT | any of `{timezone, speechRate (0.6-1.2), voiceName, theme (light, dark, system), reminderTime}` | `User` |

`User` = `{id, email, displayName, createdAt, settings: {timezone, speechRate, voiceName, theme, reminderTime}}`.

### Content (public, cacheable)

Responses carry `ETag: "<contentVersion>"` and `Cache-Control: max-age=86400, public`; send `If-None-Match` to get `304`.
`/content/version` is never cached.

| Method | Path | Query | Response |
|---|---|---|---|
| GET | `/content/version` | - | `{version, counts: {words, exercises, lessons}}` |
| GET | `/content/words` | `level` (EASY, MEDIUM, HARD) | `Word[]` (450 without a filter) |
| GET | `/content/words/{id}` | - | `Word` |
| GET | `/content/lessons` | - | `LessonSummary[]` (100): `{day, level, kind, title, theme, newWordCount, exerciseTypes}` |
| GET | `/content/lessons/{day}` | - | `LessonDetail`: objectives, `newWords`, `exercises` (summaries), `grammarNote`, `culturalTip`, `review` |
| GET | `/content/exercises` | `type`, `level` | `ExerciseSummary[]`: `{id, type, level, title, topic, estimatedMinutes}` |
| GET | `/content/exercises/{id}` | - | `ExercisePublic` (answer keys removed) |

`ExercisePublic` never contains `answerIndex`, `acceptedAnswers`, `explanation`, `passageEn` or `modelAnswerDe`. Listening payloads include
`audioText` and dictation `segmentText` because the browser needs them for speech synthesis; the UI keeps them hidden until you submit
(an accepted trade-off, logged in the open issues).

### Vocabulary (JWT)

| Method | Path | Query / body | Response |
|---|---|---|---|
| GET | `/vocab/progress` | `level`, `status` (LEARNING, REVIEW, MASTERED, NOT_INTRODUCED) | `WordProgressView[]` (includes not-introduced rows) |
| GET | `/vocab/progress/{wordId}` | - | `WordProgressView` + `history: [{at, correct, almost, mode}]` |
| POST | `/vocab/introduce` | `{wordIds: [..max 20]}` | `WordProgressView[]` |
| GET | `/vocab/session` | `size` (default 20, clamped to 1-50), `level`, `focus` (MIXED, WEAK, DUE) | `{items: VocabItem[], composition: {due, weak, recent}}` |
| POST | `/vocab/answers` | `{wordId, mode, answer (max 200), responseMs, lessonDay?}` | `VocabAnswerResult` |
| GET | `/vocab/weak` | `limit` (default 20) | `(WordProgressView + word)[]`, weakest first |

`mode` is one of `DE_TO_EN_CHOICE`, `EN_TO_DE_TYPE`, `LISTEN_TYPE`, `ARTICLE`.
`WordProgressView` = `{wordId, status, box, dueAt, recentAccuracy, last5: boolean[] (newest first), timesSeen, timesCorrect}`.
`VocabAnswerResult` = `{correct, almost, expected, note?, progress, promoted, becameWeak, xpEarned}`.
Answering a word you have not been introduced to introduces it first.

### Exercises (JWT)

| Method | Path | Query / body | Response |
|---|---|---|---|
| POST | `/exercises/{id}/attempts` | `{answers, lessonDay?, durationSec?}` | 201 `AttemptResult` |
| GET | `/exercises/{id}/attempts` | - | `AttemptResult[]`, newest first, max 20 |
| GET | `/exercises/progress` | `type`, `level` | `{exerciseId, bestScore, attempts, lastAttemptAt, passed}[]` (only attempted exercises) |

`answers` is a discriminated union on `kind`:

```json
{ "kind": "READING",   "choices":   { "q1": 1, "q2": 0 } }
{ "kind": "LISTENING", "responses": { "i1": "Ich heiße Anna.", "i2": 0 } }
{ "kind": "WRITING",   "text": "Hallo! Ich heiße ..." }
```

`AttemptResult` = `{attemptId, exerciseId, type, submittedAt, score, passed, graderType (AUTO, RUBRIC, RUBRIC+AI), isBest, itemResults[], reveal{passageEn?, audioText?, modelAnswerDe?}, writingFeedback?, xpEarned}`.

### Lessons and track (JWT)

| Method | Path | Response |
|---|---|---|
| GET | `/lessons/track` | `TrackStation[]` (100): `{day, level, kind, title, status, score, completedAt, unlocksOn}` |
| GET | `/lessons/today` | `{station, lesson: LessonDetail}` |
| POST | `/lessons/{day}/start` | `LessonRun`, or 409 `LESSON_LOCKED` |
| GET | `/lessons/{day}/run` | `LessonRun` |
| POST | `/lessons/{day}/steps/{step}` | `LessonRun`; `step` is `warmup`, `newWords`, `grammar` or `exercises` |
| POST | `/lessons/{day}/complete` | `LessonCompletion` = `{day, score, xpEarned, streak, nextDay, nextUnlocksOn, certificate}` |

`status` is `LOCKED`, `UNLOCKS_TOMORROW`, `AVAILABLE`, `IN_PROGRESS` or `COMPLETED`.
`LessonRun` = `{day, status, steps{warmup,newWords,grammar,exercises}, warmupWordIds, exerciseIds, reviewWordIds, exerciseScores}`.
The `exercises` step is only accepted once there is an attempt for each lesson exercise; `complete` needs all four steps true.

### Stats (JWT)

| Method | Path | Query | Response |
|---|---|---|---|
| GET | `/stats/overview` | - | `{xp, currentStreak, longestStreak, lessonsCompleted, trackPercent, wordsByStatus, dueNow, weakCount, skills}` |
| GET | `/stats/activity` | `from`, `to` (dates; default last 84 days) | `{date, xp, answers, minutes}[]`, days with activity only |
| GET | `/stats/history` | `metric` (vocabAccuracy, wordsIntroduced, skillScore), `type` (READING, WRITING, LISTENING) | `{date, value}[]`, last 90 days |

### Operational (public)

| Path | Response |
|---|---|
| `/actuator/health` | `{"status":"UP"}` |
| `/v3/api-docs` | OpenAPI 3 JSON |
| `/swagger-ui.html` | Swagger UI |

(All under `/api/v1`.)

## curl walkthrough

These calls were run against a freshly seeded throwaway database (its own mongod and backend, not your `wortweg` data) while writing this page; the JSON shown is real output, shortened. A few shell helper lines (the `TOKEN=` extraction, the `for` loop and the `node -pe` pretty-printers) are lightly adapted from what was run.
Replace the port if you use another. In bash:

```bash
B=http://localhost:8080/api/v1
```

PowerShell users: use `curl.exe` (not the `curl` alias), and set `$B = "http://localhost:8080/api/v1"`. Quoting JSON in PowerShell is easiest with a file:
`curl.exe -s -X POST "$B/auth/login" -H "Content-Type: application/json" --data-binary "@login.json"`. The same trick avoids a Windows console
encoding problem with umlauts in `-d` strings: put German text in a UTF-8 file and use `--data-binary @file`. (PowerShell flows were not run end to end; the curl.exe check of `/content/version` was.)

### Check the content (public)

```bash
curl -s $B/content/version
# {"version":"1.0.1","counts":{"words":450,"exercises":180,"lessons":100}}

curl -si $B/content/words/w-easy-008 | head -8        # note ETag: "1.0.1" and Cache-Control: max-age=86400, public
curl -s -o /dev/null -w "%{http_code}\n" -H 'If-None-Match: "1.0.1"' $B/content/words      # 304
```

### Register and log in

```bash
curl -s -X POST $B/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"docs@example.com","password":"correct-horse-1","displayName":"Docs","timezone":"Europe/Berlin"}'
# {"token":"eyJhbGciOiJIUzI1NiJ9...","user":{"id":"6b1f...","email":"docs@example.com","displayName":"Docs", "settings":{"timezone":"Europe/Berlin","speechRate":0.9,...}}}

TOKEN=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"docs@example.com","password":"correct-horse-1"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
AUTH="Authorization: Bearer $TOKEN"
```

A wrong password: `401 {"error":"UNAUTHORIZED","message":"Invalid email or password",...}`.

### Today's lesson

```bash
curl -s $B/lessons/track -H "$AUTH" | head -c 260
# [{"day":1,"level":"EASY","kind":"LEARN","title":"Hallo, Deutsch!","status":"AVAILABLE","score":null,"completedAt":null,"unlocksOn":null},
#  {"day":2,"level":"EASY","kind":"LEARN","title":"Ich bin ...","status":"LOCKED",...}

curl -s -X POST $B/lessons/1/start -H "$AUTH"
# {"day":1,"status":"IN_PROGRESS","steps":{"warmup":true,"newWords":false,"grammar":false,"exercises":false},
#  "warmupWordIds":[],"exerciseIds":["rd-easy-01","ls-easy-01"],"reviewWordIds":[],"exerciseScores":{}}

curl -s -X POST $B/lessons/2/start -H "$AUTH"
# 409 {"status":409,"error":"LESSON_LOCKED","message":"Day 2 is locked. Complete day 1 first.",...}
```

### Answer a vocabulary item

```bash
curl -s -X POST $B/vocab/answers -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"wordId":"w-easy-008","mode":"EN_TO_DE_TYPE","answer":"Name","responseMs":3000}'
# {"correct":false,"almost":false,"expected":"der Name","note":"Article: der",
#  "progress":{"wordId":"w-easy-008","status":"LEARNING","box":1,"dueAt":"2026-12-14T09:13:23Z","recentAccuracy":0.0,"last5":[false],"timesSeen":1,"timesCorrect":0},
#  "promoted":false,"becameWeak":false,"xpEarned":0}

curl -s -X POST $B/vocab/answers -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"wordId":"w-easy-008","mode":"EN_TO_DE_TYPE","answer":"der Name","responseMs":3000}'
# {"correct":true,...,"progress":{"box":2,"recentAccuracy":0.556,"last5":[true,false],...},"promoted":false,"becameWeak":true,"xpEarned":2}
```

### Build a practice session and list weak words

```bash
curl -s "$B/vocab/session?size=5" -H "$AUTH"
# {"items":[{"itemId":"it-1-w-easy-004","wordId":"w-easy-004","mode":"DE_TO_EN_CHOICE","prompt":"wie","options":["where","today","not","how"]},
#           {"itemId":"it-2-w-easy-008","wordId":"w-easy-008","mode":"LISTEN_TYPE","prompt":"","ttsText":"der Name"}, ...],
#  "composition":{"due":...,"weak":...,"recent":...}}

curl -s "$B/vocab/weak?limit=5" -H "$AUTH"
# [{"wordId":"w-easy-008","status":"REVIEW","box":3,"recentAccuracy":0.542,"last5":[true,true,false],"word":{"lemma":"Name","article":"der",...}}]
```

Note the session item has no answer: `ttsText` is the text to speak, and it is only set for the listening mode.

### Submit a reading exercise

```bash
curl -s $B/content/exercises/rd-easy-01 | head -c 300         # no answerIndex anywhere
curl -s -X POST $B/exercises/rd-easy-01/attempts -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"answers":{"kind":"READING","choices":{"q1":0,"q2":0,"q3":0,"q4":0,"q5":0}},"lessonDay":1,"durationSec":95}'
# {"attemptId":"...","exerciseId":"rd-easy-01","type":"READING","score":40,"passed":false,"graderType":"AUTO","isBest":true,
#  "itemResults":[{"id":"q1","correct":true,"score":1.0,"given":"Frau Becker","expected":"Frau Becker","explanation":"The teacher says: ..."}, ...],
#  "reveal":{"passageEn":"Today is the first day of the German course. ..."},"xpEarned":4}
```

### Submit a writing exercise

Put the German text in a UTF-8 file (see the note about umlauts above):

```bash
cat > w.json <<'EOF'
{"answers":{"kind":"WRITING","text":"Hallo! Ich heiße Ravi und mein Name ist Ravi. Ich bin 25 Jahre alt und ich wohne in Berlin. Wie heißt du? Ich lerne gern Deutsch mit dir."}}
EOF
curl -s -X POST $B/exercises/wr-easy-01/attempts -H "$AUTH" -H 'Content-Type: application/json' --data-binary @w.json
# {"score":100,"passed":true,"graderType":"RUBRIC","isBest":true,"itemResults":[],
#  "reveal":{"modelAnswerDe":"Hallo! Mein Name ist Ravi. ..."},
#  "writingFeedback":{"rubric":{"criteria":[{"key":"length","label":"Length","score":20,"max":20,"comment":"28 words: within 25–60."},
#     {"key":"requiredWords","score":30,"max":30,"comment":"3 of 3 required words used."}, {"key":"sentences",...}, {"key":"german",...}, {"key":"capitalisation",...}]},
#   "aiUnavailableReason":"AI feedback is not configured on this server"},
#  "xpEarned":15}
```

With an AI key configured, `writingFeedback.ai` is `{correctedText, summary, issues[{original, correction, explanation, category}]}` and `graderType` is `RUBRIC+AI`.

### Finish a lesson

```bash
for s in newWords grammar exercises; do curl -s -X POST $B/lessons/1/steps/$s -H "$AUTH" > /dev/null; done
curl -s -X POST $B/lessons/1/complete -H "$AUTH"
# {"day":1,"score":63,"xpEarned":43,"streak":1,"nextDay":2,"nextUnlocksOn":"2026-12-15","certificate":false}

curl -s $B/lessons/track -H "$AUTH" | node -pe 'JSON.parse(require("fs").readFileSync(0)).slice(0,2).map(s=>s.day+" "+s.status+" "+s.unlocksOn).join("\n")'
# 1 COMPLETED null
# 2 UNLOCKS_TOMORROW 2026-12-15
```

(The `exercises` step is refused with 409 until each lesson exercise has an attempt sent with `lessonDay`, as above.)

### Stats

```bash
curl -s $B/stats/overview -H "$AUTH"
# {"xp":7,"currentStreak":1,"longestStreak":1,"lessonsCompleted":0,"trackPercent":0,
#  "wordsByStatus":{"NOT_INTRODUCED":445,"LEARNING":4,"REVIEW":1,"MASTERED":0},"dueNow":4,"weakCount":1,
#  "skills":{"READING":{"avg":40,"attempts":1},"WRITING":{"avg":0,"attempts":0},"LISTENING":{...},"VOCAB":{"accuracy":0.5,"answers":3}}}
```

## Things to know

- Every user endpoint takes the user from the token. There is no `userId` field anywhere in a request; if you add one it is ignored.
- Optional response fields marked `?` in the contract are **omitted** when absent; fields typed `| null` are always present.
- `GET /vocab/session` is not bound to the answers you send afterwards: `POST /vocab/answers` accepts any mode for an introduced word
  (an open minor).
- CORS only allows the origins in `CORS_ORIGINS`.
