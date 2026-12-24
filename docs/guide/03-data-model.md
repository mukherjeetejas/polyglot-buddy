# 03 · Data model (MongoDB, database `wortweg`)

There are two groups of collections.

- **Content** (`words`, `exercises`, `lessons`, `content_meta`): read-only at runtime, written only by the seeder from
  `content/seed/`.
- **User data** (`users`, `word_progress`, `exercise_attempts`, `lesson_progress`, `user_stats`, `activity_days`): written by the
  API, always scoped by `userId`, and referencing content only by string id or day number.

Seed files use the key `id`; the seeder stores it as the document `_id`, and the API exposes it as `id`.
The authoritative description is [`docs/specs/03-data-model.md`](../specs/03-data-model.md); this page adds the fields the backend
stores beyond the spec (marked "extra") and real examples.

## Collections and references

```mermaid
erDiagram
    users ||--o{ word_progress : "userId"
    users ||--o{ exercise_attempts : "userId"
    users ||--o{ lesson_progress : "userId"
    users ||--|| user_stats : "_id = userId"
    users ||--o{ activity_days : "userId"

    words ||--o{ word_progress : "wordId"
    exercises ||--o{ exercise_attempts : "exerciseId"
    lessons ||--o{ lesson_progress : "day"
    lessons }o--o{ words : "newWordIds"
    lessons }o--o{ exercises : "exerciseIds"
    exercises }o--o{ words : "wordIds, requiredWordIds"

    users {
        ObjectId _id
        string email "unique, lowercase"
        string displayName
        string passwordHash "BCrypt"
        Instant createdAt
        object settings "timezone, speechRate, voiceName, theme, reminderTime"
    }
    word_progress {
        ObjectId _id
        string userId
        string wordId "unique with userId"
        int box "0 to 6"
        string status "LEARNING, REVIEW, MASTERED"
        Instant dueAt
        array history "newest first, max 10"
        double recentAccuracy
        int consecutiveWrong
    }
    exercise_attempts {
        ObjectId _id
        string userId
        string exerciseId
        int score "0 to 100"
        string graderType "AUTO, RUBRIC, RUBRIC+AI"
        object writingFeedback
    }
    lesson_progress {
        ObjectId _id
        string userId
        int day "unique with userId"
        string status "IN_PROGRESS, COMPLETED"
        object steps
        object exerciseScores
    }
    user_stats {
        string _id "userId"
        int xp
        int currentStreak
        object skills
    }
    activity_days {
        string userId
        string date "unique with userId"
        int xp
        int answers
    }
    words {
        string _id "w-easy-001"
        string level
        string lemma
    }
    exercises {
        string _id "rd-easy-01"
        string type
        string level
    }
    lessons {
        string _id "day-001"
        int day "unique"
        string kind "LEARN, REVIEW, FINAL"
    }
    content_meta {
        string _id "seed"
        string version
        string checksum
    }
```

Note on the diagram: the links from user data to content are **not** database references. They are plain
strings, which is why re-seeding cannot break or delete anything a learner has done. `LOCKED` and `AVAILABLE` lesson states are not
stored; they are computed from `lesson_progress` by `UnlockPolicy` at read time.

Enums: `Level` = EASY (A1), MEDIUM (A2), HARD (B1); `ExerciseType` = READING, WRITING, LISTENING; `LessonKind` = LEARN, REVIEW, FINAL.

## Content collections

### `words` (450)

Indexes: `level_1`, `theme_1`, a text index on lemma and translation.

```json
{
  "_id": "w-easy-008",
  "level": "EASY",
  "theme": "introductions",
  "lemma": "Name",
  "article": "der",
  "partOfSpeech": "NOUN",
  "plural": "die Namen",
  "forms": ["Name", "Namen"],
  "translation": "name",
  "altTranslations": [],
  "ipa": "/ˈnaːmə/",
  "pronunciationHint": "NAH-muh; long 'a' as in 'father', the final 'e' is a short 'uh'",
  "exampleDe": "Mein Name ist Fatima.",
  "exampleEn": "My name is Fatima.",
  "introducedOnDay": 2
}
```

For nouns the `lemma` has no article and `article` is `der`, `die` or `das`; the answer checker builds the target "der Name" from the two.
`forms` is used by the writing grader (required-word matching) and is **not** part of the public `Word` JSON (see
[known differences](known-differences.md)).

### `exercises` (180: 20 per type and level)

Common fields: `_id`, `type`, `level`, `title`, `topic`, `instructions`, `estimatedMinutes`, `wordIds`, plus exactly one of
`reading`, `listening`, `writing`. Index: `{type, level}`.

```json
{
  "_id": "wr-easy-01", "type": "WRITING", "level": "EASY",
  "title": "Neu im Kurs", "topic": "introductions",
  "instructions": "Write your answer in German. Use all the required words and stay within the word limit.",
  "estimatedMinutes": 8,
  "wordIds": ["w-easy-001", "w-easy-002", "w-easy-003", "w-easy-004", "w-easy-005", "w-easy-006", "w-easy-007", "w-easy-008"],
  "writing": {
    "promptEn": "You are new in a German course. Write a short message to the group: greet everyone, say your name and how old you are, and ask one person a question.",
    "requiredWordIds": ["w-easy-001", "w-easy-008", "w-easy-005"],
    "minWords": 25, "maxWords": 60, "minSentences": 3,
    "modelAnswerDe": "Hallo! Mein Name ist Ravi. Ich bin neu im Kurs. ...",
    "rubricFocus": ["sein: ich bin / du bist", "verb in second position"]
  }
}
```

Reading carries `passageDe`, `passageEn` and questions with `answerIndex` and an `explanation`. Listening carries `audioText`,
`speechRate` and items (`DICTATION` with `segmentText` and `acceptedAnswers`, or `MCQ`). The public API removes `answerIndex`,
`acceptedAnswers`, `explanation`, `passageEn` and `modelAnswerDe` until you have submitted (only the attempt result reveals them).

### `lessons` (100)

Unique index on `day`. LEARN lessons list their `newWordIds` and two `exerciseIds`; REVIEW lessons have neither and carry a `review`
rule that is resolved per user when the lesson starts; the FINAL lesson lists six fixed exercises.

```json
{
  "_id": "day-001", "day": 1, "level": "EASY", "kind": "LEARN",
  "title": "Hallo, Deutsch!", "theme": "greetings",
  "objectives": ["Greet people and say goodbye", "Ask for and say a name"],
  "newWordIds": ["w-easy-001", "w-easy-002", "w-easy-003", "w-easy-004"],
  "exerciseIds": ["rd-easy-01", "ls-easy-01"],
  "grammarNote": { "title": "Du vs. Sie", "bodyMarkdown": "German has two words for \"you\". ...", "examples": [ ... ] },
  "culturalTip": "...",
  "review": null
}
```

```json
{ "_id": "day-095", "day": 95, "kind": "REVIEW", "level": "HARD", "newWordIds": [], "exerciseIds": [],
  "grammarNote": null, "review": { "weakWords": 25, "retakeLowestExercises": 2 } }
```

### `content_meta`

One document, `_id: "seed"`: `{ version, checksum (SHA-256), seededAt, counts: {words, exercises, lessons} }`.
`GET /content/version` is served from it.

## User collections

### `users`

Unique index on `email`.

```json
{
  "_id": { "$oid": "6b1fb0db16770a3e0e15244c" },
  "email": "docs@example.com",
  "displayName": "Docs",
  "passwordHash": "$2a$10$...",
  "createdAt": "2026-12-14T09:03:23.477Z",
  "settings": { "timezone": "Europe/Berlin", "speechRate": 0.9, "voiceName": null, "theme": "system", "reminderTime": null }
}
```

(Real values from a registration made while writing these docs. `reminderTime` is stored only; no reminders are sent.)

### `word_progress`: one per user and introduced word

Unique `{userId, wordId}`, plus `{userId, dueAt}` and `{userId, recentAccuracy}`. A word that was never introduced has **no** document
(the API reports `NOT_INTRODUCED`). Example after the three answers from the [engine walkthrough](04-learning-engine.md#worked-example-a-word-that-turns-weak-and-recovers)
(wrong, right, right-but-with-a-typo):

```json
{
  "userId": "6b1fb0db16770a3e0e15244c",
  "wordId": "w-easy-008",
  "box": 3,
  "status": "REVIEW",
  "dueAt": "2026-12-16T09:03:24.107Z",
  "history": [
    { "at": "2026-12-14T09:03:24.107Z", "correct": true,  "almost": true,  "mode": "EN_TO_DE_TYPE", "responseMs": 3000 },
    { "at": "2026-12-14T09:03:24.049Z", "correct": true,  "almost": false, "mode": "EN_TO_DE_TYPE", "responseMs": 3000 },
    { "at": "2026-12-14T09:03:23.986Z", "correct": false, "almost": false, "mode": "EN_TO_DE_TYPE", "responseMs": 3000 }
  ],
  "recentAccuracy": 0.542,
  "timesSeen": 3, "timesCorrect": 2, "consecutiveWrong": 0,
  "introducedAt": "2026-12-14T09:03:23.9Z", "lastSeenAt": "2026-12-14T09:03:24.107Z"
}
```

`history` is newest first and capped at 10 entries. `recentAccuracy` is derived from the newest five and stored so it can be queried.
"Almost" is stored as `correct: true, almost: true`. (This document is assembled from the API responses shown in the walkthrough; the
`at` timestamps are the ones those responses imply.)

### `exercise_attempts`

Indexes `{userId, exerciseId, submittedAt: -1}` and `{userId, submittedAt: -1}`.

```json
{
  "userId": "6b1fb0db16770a3e0e15244c",
  "exerciseId": "wr-easy-01", "type": "WRITING", "level": "EASY",
  "lessonDay": null,
  "submittedAt": "2026-12-14T09:03:39.318Z",
  "answers": { "kind": "WRITING", "text": "Hallo! Ich heiße Ravi und mein Name ist Ravi. ..." },
  "score": 100, "passed": true, "graderType": "RUBRIC",
  "itemResults": [],
  "writingFeedback": {
    "rubric": { "criteria": [ { "key": "length", "label": "Length", "score": 20, "max": 20, "comment": "28 words: within 25–60." }, "..." ] },
    "ai": null,
    "aiUnavailableReason": "AI feedback is not configured on this server"
  },
  "durationSec": null, "xpEarned": 15
}
```

Reading and listening attempts fill `itemResults` (`id`, `correct`, `score`, `given`, `expected`, `explanation`) and leave `writingFeedback` empty.
With an AI key, `writingFeedback.ai` holds `{correctedText, summary, issues[], scoreAdjustment}` and `graderType` is `RUBRIC+AI`; `scoreAdjustment`
is stored but not returned by the API.

### `lesson_progress`: one per user and started lesson

Unique `{userId, day}`.

```json
{
  "userId": "6b1fb0db16770a3e0e15244c", "day": 1,
  "status": "COMPLETED",
  "startedAt": "2026-12-14T09:03:24.0Z", "completedAt": "2026-12-14T09:03:48.2Z", "completedLocalDate": "2026-12-14",
  "steps": { "warmup": true, "newWords": true, "grammar": true, "exercises": true },
  "exerciseIds": ["rd-easy-01", "ls-easy-01"],
  "exerciseScores": { "rd-easy-01": 100, "ls-easy-01": 25 },
  "warmupWordIds": [],
  "resolvedReview": null,
  "quizAnswers": 0, "quizValue": 0.0,
  "score": 63, "xpEarned": 43, "passed": true
}
```

(From the walkthrough run: no new-word quiz answers were sent with `lessonDay`, so the score is the mean of the two exercise scores,
(100 + 25) / 2 = 62.5, rounded to 63, and the XP is 30 + round(63 / 5) = 43.)

Extra (not in the spec's example): `warmupWordIds` and `exerciseIds` are frozen at start; `quizAnswers` / `quizValue` tally the new-word quiz;
`passed` matters for the FINAL lesson. For REVIEW lessons `resolvedReview` holds `{wordIds, exerciseIds}`, chosen once when the lesson starts.
`completedLocalDate` is what the unlock rule compares against.

### `user_stats` and `activity_days`

```json
{ "_id": "6b1fb0db16770a3e0e15244c", "xp": 74, "currentStreak": 1, "longestStreak": 1,
  "lastActiveLocalDate": "2026-12-14", "lessonsCompleted": 1, "wordsIntroduced": 4, "wordsMastered": 0,
  "skills": { "READING": {"attempts": 2, "avg": 70}, "VOCAB": {"answers": 3, "accuracy": 0.5}, "...": "..." } }
```

```json
{ "userId": "6b1fb0db16770a3e0e15244c", "date": "2026-12-14", "xp": 74, "answers": 3, "minutes": 1 }
```

(Illustrative values in the right shape.) `user_stats` keeps running sums (`scoreSum`, `correctValue`) so averages stay exact. `activity_days`
feeds the heatmap; `minutes` is estimated from the gaps between actions in a day, each gap capped at 10 minutes, and it also stores
`firstActivityAt`, `lastActivityAt`, `activeSeconds`, `skillScores` and `wordsIntroduced` for the history charts. Unique index `{userId, date}`.

## Index summary

| Collection | Indexes |
|---|---|
| `words` | `level_1`, `theme_1`, text(lemma, translation) |
| `exercises` | `{type, level}` |
| `lessons` | unique `day_1` |
| `users` | unique `email_1` |
| `word_progress` | unique `{userId, wordId}`, `{userId, dueAt}`, `{userId, recentAccuracy}` |
| `exercise_attempts` | `{userId, exerciseId, submittedAt -1}`, `{userId, submittedAt -1}` |
| `lesson_progress` | unique `{userId, day}` |
| `activity_days` | unique `{userId, date}` |

Indexes are created by `MongoIndexInitializer` at startup (`auto-index-creation` is off).

Next: [04 Learning engine](04-learning-engine.md).
