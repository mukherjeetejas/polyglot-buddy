# 02 · Architecture

Wortweg is three moving parts: a React single-page app, a Spring Boot REST API, and MongoDB. Content is pre-written
JSON that is loaded into MongoDB once; user progress lives in separate collections.

## System diagram

```mermaid
flowchart LR
    subgraph Browser
      UI["React 18 + Vite<br/>:5173"]
      TQ["TanStack Query cache<br/>content persisted in localStorage"]
      TTS["Web Speech API<br/>speech synthesis / recognition"]
      UI --- TQ
      UI --- TTS
    end

    subgraph "Spring Boot :8080  (base path /api/v1)"
      SEC["Security filter chain<br/>JWT, CORS, login rate limit"]
      CTRL["Controllers<br/>auth, content, vocab, exercises, lessons, stats"]
      SVC["Services + pure engine classes<br/>SessionBuilder, LeitnerScheduler,<br/>AnswerChecker, graders, UnlockPolicy"]
      CAFF["Caffeine<br/>content snapshot"]
      SEED["ContentSeeder<br/>(on startup)"]
      AI["ClaudeClient<br/>(optional)"]
      SEC --> CTRL --> SVC
      SVC --- CAFF
    end

    DB[("MongoDB<br/>wortweg")]
    FILES["content/seed/*.json<br/>+ manifest.json"]
    CLAUDE["api.anthropic.com<br/>writing feedback only"]

    UI -- "HTTPS / JSON<br/>Bearer JWT" --> SEC
    SVC <--> DB
    SEED -- "reads" --> FILES
    SEED -- "upserts content only" --> DB
    SVC -. "only if ANTHROPIC_API_KEY" .-> AI --> CLAUDE
```

Key points:

- **The browser never grades anything.** Vocabulary answers, reading choices, dictation text and writing all go to
  the server, which has the answer keys. Public exercise payloads are built from separate DTOs that do not contain them.
- **The backend has no runtime content dependency on AI.** The only outbound call is optional writing feedback.
- **The user id comes from the JWT** (`sub` claim, read in `JwtAuthFilter`). Request bodies never carry it.

## Backend layout (`backend/src/main/java/com/wortweg/`)

| Package | Responsibility |
|---|---|
| `config` | Security, CORS, Caffeine, OpenAPI, Mongo indexes (`MongoIndexInitializer`), `Clock` bean, `EngineConfig` (every tunable number of the engine) |
| `security` | `JwtService` (HS256, 7-day tokens), `JwtAuthFilter`, `LoginRateLimiter` (10/min per IP) |
| `content` | `Word`, `Exercise`, `Lesson` documents; `ContentLoader` + `ContentService` (cached snapshot); public DTOs without answer keys; `ContentController` with ETag |
| `seed` | `ContentSeeder` (checksum based, content collections only) and `SeedValidator` |
| `user` | Register, login, `/me`, settings |
| `vocab` | `WordProgress`; pure classes `LeitnerScheduler`, `RecentAccuracy`, `SessionBuilder`, `AnswerChecker`; `VocabService`, `VocabController` |
| `exercise` | `ExerciseAttempt`; graders `ReadingGrader`, `ListeningGrader`, `WritingRubricGrader`, `WritingAiGrader`; `ExerciseService` |
| `lesson` | `LessonProgress`, `UnlockPolicy`, `ReviewResolver`, `LessonService` |
| `stats` | `UserStats`, `ActivityDay`, `StreakService`, `StatsWriter`, `StatsService` |
| `ai` | `ClaudeClient` (disabled unless a key is set) |
| `common` | `ApiError` format, `GlobalExceptionHandler`, `GermanText` (normalize, umlaut folding, Levenshtein), `UserTime` |

The algorithms are deliberately plain classes with no Spring dependency and with time and randomness passed in, so they are
unit-tested directly (see [08](08-testing-and-quality.md)).

## Frontend layout (`frontend/src/`)

| Folder | Contents |
|---|---|
| `app` | Router (lazy routes, `RequireAuth`, `GuestOnly`), providers, layout, theme |
| `api` | `client.ts` (fetch wrapper, `ApiError`, bearer token), one file per resource with TanStack Query hooks, `keys.ts`, `queryClient.ts` (persistence) |
| `features` | `landing`, `auth`, `dashboard`, `track`, `lesson`, `vocab`, `exercises`, `progress`, `settings`, `certificate` |
| `components` | UI primitives (Radix based) and the `RailTrack` |
| `lib` | `speech.ts` (TTS and recognition), `normalize.ts`, formatting |
| `mocks` | MSW mock backend with a compact re-implementation of the engine (used by `npm run dev:mock`, the smoke test and the screenshots) |
| `store` | Zustand auth store (token) |

Routes: `/`, `/login`, `/register` (public); `/app` (dashboard), `/app/track`, `/app/words`, `/app/words/:id`,
`/app/practice`, `/app/exercises`, `/app/exercises/:id`, `/app/progress`, `/app/settings` inside the layout;
`/app/lesson/:day` and `/app/certificate` as focused pages outside it.

## Request flow: submit a vocabulary answer

`POST /vocab/answers` is called for every practice item and every quiz or warm-up item inside a lesson.

```mermaid
sequenceDiagram
    autonumber
    actor U as Learner
    participant FE as React (PracticePage / VocabRunner)
    participant SEC as JwtAuthFilter
    participant VC as VocabController
    participant VS as VocabService
    participant AC as AnswerChecker
    participant LS as LeitnerScheduler
    participant DB as MongoDB
    participant ST as StatsWriter

    U->>FE: types "der Name", presses Enter
    FE->>SEC: POST /api/v1/vocab/answers {wordId, mode, answer, responseMs, lessonDay?}<br/>Authorization: Bearer JWT
    SEC->>SEC: validate token, userId = sub claim
    SEC->>VC: request with UserPrincipal
    VC->>VS: answer(userId, request)
    VS->>VS: content.word(wordId) from the Caffeine snapshot (404 if unknown)
    VS->>DB: find word_progress (userId, wordId)
    alt not introduced yet
        VS->>DB: insert word_progress (box 0, due now)
    end
    VS->>AC: check(word, mode, answer)
    AC-->>VS: correct / almost / wrong, expected, note
    VS->>LS: applyAnswer(progress, ...)
    LS-->>VS: new box, dueAt, status, recentAccuracy, promoted?, becameWeak?
    VS->>DB: save word_progress (history keeps newest 10)
    VS->>ST: recordVocabAnswer (xp, streak, activity_days, user_stats)
    ST->>DB: update user_stats + activity_days
    opt lessonDay given and the word belongs to that lesson
        VS->>DB: update lesson_progress quiz tally
    end
    VS-->>FE: 200 {correct, almost, expected, note, progress, promoted, becameWeak, xpEarned}
    FE->>FE: show feedback, invalidate user-data queries
    FE-->>U: green / amber / red card + the right answer
```

The client sends only what the learner typed. `expected` is returned **after** grading.

## Request flow: submit a writing exercise

```mermaid
sequenceDiagram
    autonumber
    actor U as Learner
    participant FE as React (ExercisePlayer)
    participant SEC as JwtAuthFilter
    participant EC as ExerciseController
    participant ES as ExerciseService
    participant CS as ContentService (Caffeine)
    participant RG as WritingRubricGrader
    participant AI as WritingAiGrader / ClaudeClient
    participant DB as MongoDB
    participant ST as StatsWriter

    U->>FE: writes German text, presses Abgeben
    FE->>SEC: POST /api/v1/exercises/wr-easy-01/attempts<br/>{answers:{kind:"WRITING",text}, lessonDay?, durationSec?}
    SEC->>EC: authenticated request (userId from JWT)
    EC->>ES: submit(userId, exerciseId, request)
    ES->>CS: exercise(id) with answer keys, resolve required words
    ES->>ES: text longer than 2000 chars? then 400 VALIDATION_FAILED
    ES->>RG: grade(writing spec, text, required words)
    RG-->>ES: 5 criteria, total 0-100 (always runs)
    alt AI enabled and text not blank
        ES->>AI: review(exercise, text) - exactly one call, 30 s timeout
        AI-->>ES: correctedText, issues, summary, scoreAdjustment (-20..+10)
        ES->>ES: score = clamp(rubric + adjustment), graderType RUBRIC+AI
    else no key, error, or invalid JSON
        ES->>ES: keep the rubric score, set aiUnavailableReason
    end
    ES->>DB: best attempt so far? first pass?  (read)
    ES->>DB: insert exercise_attempts (answers, score, rubric, ai feedback, xp)
    ES->>ST: recordAttempt (xp, streak, skill averages, activity_days)
    opt lessonDay given and the lesson is IN_PROGRESS
        ES->>DB: lesson_progress.exerciseScores[exerciseId] = max(old, score)
    end
    ES-->>FE: 201 AttemptResult {score, passed, isBest, writingFeedback, reveal.modelAnswerDe, xpEarned}
    FE-->>U: score ring, rubric table, corrections (if AI), model answer
```

Reading and listening take the same path but skip the rubric and AI branches and use `ReadingGrader` or `ListeningGrader`
(`graderType: AUTO`). The AI result is stored inside the attempt and never requested again.

## Caching strategy

Content is read-only and small (about 1 MB), so every layer caches it aggressively and invalidates only when the content
version changes. User data is never cached across sessions.

```mermaid
flowchart TD
    A["Seed files change<br/>(any byte in a listed file or manifest.json)"] --> B["Startup: ContentSeeder computes SHA-256<br/>over manifest + every listed file"]
    B --> C{"equals content_meta.checksum<br/>and doc counts match?"}
    C -- "yes" --> D["log 'Content up to date (version X)'<br/>no writes"]
    C -- "no" --> E["validate, upsert by _id,<br/>delete stale content docs,<br/>save content_meta, evict Caffeine"]
    D --> F["ContentService loads one snapshot<br/>into Caffeine on first use (no expiry)"]
    E --> F
    F --> G["Content GET endpoints send<br/>ETag: &quot;version&quot; + Cache-Control: public, max-age=86400"]
    G --> H{"Browser has a copy?<br/>If-None-Match = ETag"}
    H -- "same version" --> I["304 Not Modified"]
    H -- "new version" --> J["200 with new body"]
    G --> K["Frontend: GET /content/version at boot (never persisted)"]
    K --> L{"version equals the stored one<br/>in localStorage?"}
    L -- "yes" --> M["Use persisted queries<br/>['content', version, ...]<br/>staleTime = Infinity"]
    L -- "no" --> N["Drop every content query of the old version,<br/>refetch under the new key"]
```

Layer by layer:

1. **Seed checksum.** `ContentSeeder` hashes `manifest.json` plus each listed file (path and bytes). The skip decision also
   requires that the collection counts match `content_meta.counts`, so a manually emptied collection is repaired. Only the
   collections `words`, `exercises`, `lessons` and `content_meta` can be written; the seeder refuses anything else.
2. **Caffeine.** `ContentLoader` builds an immutable snapshot (words, exercises, lessons, lookup maps, public views) once and keeps it
   in a Caffeine cache without expiry. A re-seed evicts it.
3. **ETag.** Every content `GET` carries `ETag: "<contentVersion>"` and `Cache-Control: max-age=86400, public`. A matching
   `If-None-Match` returns **304** with no body. `GET /content/version` is deliberately not cached.
4. **TanStack Query, persisted.** Content queries are keyed `['content', version, ...]`, use `staleTime: Infinity` and
   `gcTime: Infinity`, and only those queries are persisted to `localStorage` (key `wortweg.query-cache`, 30-day max age).
   User-data queries use a 30 s stale time, are not persisted, and are invalidated after mutations.

Because the content version is part of the cache key, bumping `manifest.json` `version` is all it takes to make every browser
refetch. (Without a bump, an edited file still re-seeds the server, but browsers keep the old copy under the old version key. See
[06 Content authoring](06-content-authoring.md).)

## Content versus user data

```mermaid
flowchart LR
    subgraph "Content (read-only at runtime, owned by the seed files)"
      W[words]
      E[exercises]
      L[lessons]
      M[content_meta]
    end
    subgraph "User data (written by the API, always scoped by userId)"
      U[users]
      WP[word_progress]
      EA[exercise_attempts]
      LP[lesson_progress]
      US[user_stats]
      AD[activity_days]
    end
    SEED["ContentSeeder"] -->|"upsert / delete"| W & E & L & M
    API["Controllers + services"] -->|"read through cache"| W & E & L
    API -->|"read / write"| U & WP & EA & LP & US & AD
    WP -.->|"wordId (string)"| W
    EA -.->|"exerciseId (string)"| E
    LP -.->|"day (number)"| L
```

The rules that make this safe:

- Content documents never contain anything about a user.
- User documents refer to content only by stable string id (`w-easy-001`, `rd-easy-01`) or lesson day number. There are no foreign keys,
  and the seeder cannot touch user collections, so re-seeding never loses progress.
- If a content id disappears in a later version, the orphaned user rows are ignored by the API (it filters on ids that still exist).
- Every user query takes the `userId` from the JWT. The isolation test (`IsolationIT`) sends another user's id in a body and checks
  that it is ignored.

## Security summary

| Concern | How it is handled |
|---|---|
| Passwords | BCrypt, strength 10 |
| Sessions | Stateless HS256 JWT, 7 days, `sub` = user id; a warning is logged while the built-in dev secret is used |
| Public endpoints | `POST /auth/register`, `POST /auth/login`, `GET /content/**`, OpenAPI and Swagger, `/actuator/health` and `info` |
| Everything else | 401 `UNAUTHORIZED` without a valid token |
| CORS | Allow-list from `CORS_ORIGINS` (default `http://localhost:5173`) |
| Brute force | In-memory sliding window, 10 login attempts per minute per IP (429 `RATE_LIMITED`) |
| Input | Bean validation; writing text capped at 2,000 characters |
| Answer keys | Not in public DTOs; revealed only inside `AttemptResult.reveal` after a submission |
| AI key | Read from the environment, never logged; the learner text is sent as user content, not in the system prompt |

## Time and "one lesson per day"

All calendar logic uses the user's IANA timezone (`settings.timezone`, default `Asia/Kolkata` if none was sent). Instants
are stored in UTC; `UserTime` converts to a local date. A `Clock` bean makes this testable (`LessonUnlockIT` moves a `MutableClock`).
The unlock rule itself is in [04 Learning engine](04-learning-engine.md#7-lesson-unlocking).

Next: [03 Data model](03-data-model.md).
