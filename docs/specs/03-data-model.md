# 03 · Data model (MongoDB, database `wortweg`)

Two groups of collections. **Content** is read-only at runtime and replaceable by re-seeding.
**User data** references content by string ID only.

Seed files use the key `id`; the seeder stores it as the document `_id`, and the API exposes it as `id`.

Enums: `Level = EASY | MEDIUM | HARD`, `ExerciseType = READING | WRITING | LISTENING`,
`PartOfSpeech = NOUN | VERB | ADJECTIVE | ADVERB | PRONOUN | PREPOSITION | CONJUNCTION | PHRASE | NUMBER | OTHER`.

---
## Content collections

### `words`
```json
{
  "_id": "w-easy-001",
  "level": "EASY",
  "theme": "greetings",
  "lemma": "Hallo",
  "article": null,                 // "der" | "die" | "das" | null (nouns only)
  "partOfSpeech": "PHRASE",
  "plural": null,                  // nouns: "die Häuser"; "—" if no plural
  "forms": ["hallo"],              // accepted inflected forms for matching in writing
  "translation": "hello",
  "altTranslations": ["hi"],
  "ipa": "/haˈloː/",
  "pronunciationHint": "ha-LOH; long 'o' like in 'go' without the glide",
  "exampleDe": "Hallo, wie geht's?",
  "exampleEn": "Hello, how are you?",
  "introducedOnDay": 1             // lesson day that introduces it (filled by content agent)
}
```
Indexes: `{level:1}`, `{theme:1}`, text index on `lemma, translation`.

### `exercises`
Common fields: `_id`, `type`, `level`, `title`, `instructions`, `estimatedMinutes`,
`wordIds` (words it uses), `topic`. Type-specific payload in `reading` / `listening` /
`writing` (exactly one is present). See `content/schemas/exercise.schema.json`.
```json
{
  "_id": "rd-easy-01", "type": "READING", "level": "EASY",
  "title": "Im Café", "topic": "food", "instructions": "Read the text and answer the questions.",
  "estimatedMinutes": 6, "wordIds": ["w-easy-031","w-easy-032"],
  "reading": {
    "passageDe": "Anna geht ins Café ...",
    "passageEn": "Anna goes to the café ...",
    "questions": [
      {"id":"q1","kind":"MCQ","prompt":"Was trinkt Anna?","options":["Tee","Kaffee","Wasser","Saft"],"answerIndex":1,"explanation":"..."},
      {"id":"q2","kind":"TRUE_FALSE","prompt":"Anna ist müde.","options":["Richtig","Falsch"],"answerIndex":0,"explanation":"..."}
    ]
  }
}
```
Listening:
```json
"listening": {
  "audioText": "Guten Morgen! Ich heiße Max ...",   // spoken by TTS; hidden until submit
  "speechRate": 0.9,
  "items": [
    {"id":"i1","kind":"DICTATION","prompt":"Write the first sentence.","segmentText":"Guten Morgen!","acceptedAnswers":["Guten Morgen!"]},
    {"id":"i2","kind":"MCQ","prompt":"Wie heißt der Mann?","options":["Max","Moritz","Paul"],"answerIndex":0}
  ]
}
```
Writing:
```json
"writing": {
  "promptEn": "Introduce yourself: name, city, job, one hobby.",
  "requiredWordIds": ["w-easy-005","w-easy-012"],
  "minWords": 25, "maxWords": 60,
  "minSentences": 3,
  "modelAnswerDe": "Ich heiße ...",
  "rubricFocus": ["verb in second position", "ich-form of sein/haben"]
}
```
Indexes: `{type:1, level:1}`.

### `lessons`
```json
{
  "_id": "day-001", "day": 1, "level": "EASY", "kind": "LEARN",   // LEARN | REVIEW | FINAL
  "title": "Hallo, Deutsch!", "theme": "greetings",
  "objectives": ["Greet people", "Say your name"],
  "newWordIds": ["w-easy-001","w-easy-002","w-easy-003","w-easy-004"],
  "exerciseIds": ["rd-easy-01","ls-easy-01"],
  "grammarNote": {"title":"Du vs. Sie","bodyMarkdown":"...","examples":[{"de":"Wie heißt du?","en":"What's your name? (informal)"}]},
  "culturalTip": "Germans shake hands when meeting formally.",
  "review": null                    // REVIEW lessons: {"weakWords":25,"retakeLowestExercises":2}
}
```
Index: unique `{day:1}`.

### `content_meta`
`{ "_id": "seed", "version": "1.0.0", "checksum": "sha256...", "seededAt": ISODate, "counts": {"words":450,"exercises":180,"lessons":100} }`

---
## User collections

### `users`
```json
{
  "_id": ObjectId, "email": "a@b.com" (unique, lowercase), "displayName": "Khushi",
  "passwordHash": "...", "createdAt": ISODate,
  "settings": {"timezone":"Asia/Kolkata","speechRate":0.9,"voiceName":null,"theme":"system","reminderTime":"20:00"}
}
```

### `word_progress` (one per user × introduced word)
```json
{
  "_id": ObjectId, "userId": "...", "wordId": "w-easy-001",
  "box": 2,                          // Leitner box 0–6 (see 06)
  "status": "LEARNING",              // LEARNING | REVIEW | MASTERED
  "dueAt": ISODate,
  "history": [ {"at": ISODate, "correct": true, "almost": false, "mode": "EN_TO_DE_TYPE", "responseMs": 4200} ],  // newest first, max 10
  "recentAccuracy": 0.73,            // weighted accuracy over last 5 (derived, stored for querying)
  "timesSeen": 7, "timesCorrect": 5, "consecutiveWrong": 0,
  "introducedAt": ISODate, "lastSeenAt": ISODate
}
```
Indexes: unique `{userId:1, wordId:1}`, `{userId:1, dueAt:1}`, `{userId:1, recentAccuracy:1}`.
A word that hasn't been introduced has **no document** (status "NOT_INTRODUCED" in the API).

### `exercise_attempts`
```json
{
  "_id": ObjectId, "userId": "...", "exerciseId": "wr-easy-03", "type": "WRITING", "level": "EASY",
  "lessonDay": 5,                    // null if from the library
  "submittedAt": ISODate, "answers": { ... as submitted ... },
  "score": 82, "passed": true, "graderType": "RUBRIC+AI",   // AUTO | RUBRIC | RUBRIC+AI
  "itemResults": [ {"id":"q1","correct":true,"score":1.0,"expected":"Kaffee","explanation":"..."} ],
  "writingFeedback": {"rubric": {...}, "ai": {"correctedText":"...","issues":[...],"summary":"..."} }
}
```
Indexes: `{userId:1, exerciseId:1, submittedAt:-1}`, `{userId:1, submittedAt:-1}`.

### `lesson_progress` (one per user × started lesson)
```json
{
  "_id": ObjectId, "userId": "...", "day": 1,
  "status": "COMPLETED",             // IN_PROGRESS | COMPLETED  (LOCKED/AVAILABLE are computed, not stored)
  "startedAt": ISODate, "completedAt": ISODate, "completedLocalDate": "2026-12-13",
  "steps": {"warmup": true, "newWords": true, "grammar": true, "exercises": true},
  "exerciseScores": {"rd-easy-01": 90, "ls-easy-01": 75},
  "resolvedReview": {"wordIds": [...], "exerciseIds": [...]},   // REVIEW lessons, frozen on start
  "score": 84, "xpEarned": 60
}
```
Index: unique `{userId:1, day:1}`.

### `user_stats` (one per user, updated on writes)
```json
{
  "_id": "<userId>", "xp": 1240, "currentStreak": 6, "longestStreak": 11,
  "lastActiveLocalDate": "2026-12-13", "trackStartedAt": ISODate,
  "lessonsCompleted": 12, "wordsIntroduced": 46, "wordsMastered": 9,
  "skills": {"READING":{"attempts":5,"avg":81},"WRITING":{...},"LISTENING":{...},"VOCAB":{"answers":320,"accuracy":0.78}}
}
```

### `activity_days` (heatmap)
`{ "userId": "...", "date": "2026-12-13", "xp": 85, "answers": 40, "minutes": 22 }`. Unique `{userId:1, date:1}`.
`minutes` is approximated from the time between the first and last activity in a session, capped at 10 minutes per gap.

---
## AI collections (spec 09)
### `ai_explanations` (shared cache, **no user fields**)
`{ "_id": "<sha256>", "kind": "VOCAB|EXERCISE", "ref": "w-easy-001:EN_TO_DE_TYPE", "answer": "<normalized>",
"promptVersion": "explain-v1", "model": "...", "explanation": {summary, rule, examples[{de,en}], tip}, "hits": 3,
"createdAt": ISODate }`. Index `{kind:1, ref:1}`. Derived data: safe to drop at any time; re-seeding never touches it.

### `ai_usage` (user data, one per user × feature × local day)
`{ "userId": "...", "feature": "explain", "day": "2026-12-31", "count": 4, "updatedAt": ISODate }`.
Unique `{userId:1, feature:1, day:1}`.

---
## Implementation additions (backend)
Extra stored fields; they don't change any API shape.
- `lesson_progress`: `warmupWordIds` (frozen at start), `exerciseIds` (the run's exercises, frozen at start),
  `quizAnswers` / `quizValue` (new-word quiz tally for the lesson score), `passed` (FINAL pass flag).
- `activity_days`: `activeSeconds`, `firstActivityAt`, `lastActivityAt` (for the capped-gap `minutes`),
  `vocabCorrect` (Σ answer values), `wordsIntroduced`, `skillScores: {READING|WRITING|LISTENING: {count, sum}}`
  (for `/stats/history`).
- `user_stats.skills.*`: also `scoreSum` (exercise types) and `correctValue` (VOCAB) to keep exact averages.
- `exercise_attempts`: `durationSec`, `xpEarned`; `writingFeedback.ai.scoreAdjustment` is stored but not returned.
- Index names follow MongoDB's default naming, plus a unique `{email:1}` on `users`.

