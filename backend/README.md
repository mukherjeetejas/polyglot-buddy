# Wortweg API (backend)

Spring Boot 3.5 / Java 21 REST API for Wortweg. Base URL: `http://localhost:8080/api/v1`.
The contract is `docs/specs/04-api-contract.md`; the learning rules are in `docs/specs/06-learning-engine.md`.

## Prerequisites

- Java 21 (JDK)
- MongoDB on `mongodb://localhost:27017` (local install), or `docker compose up -d mongo` from the repo root
- The seed content in `../content/seed` (created by the content agent; check it with `node content/validate.mjs`)
- Maven isn't required: use the wrapper (`./mvnw`, or `mvnw.cmd` on Windows)

## Run

```bash
cd backend
./mvnw spring-boot:run
```

On startup the app:

1. creates the MongoDB indexes (`MongoIndexInitializer`)
2. seeds the content (`ContentSeeder`): it hashes `manifest.json` and all listed files (SHA-256). If the hash
   matches `content_meta.checksum` it logs `Content up to date (version X)` and skips. Otherwise it validates,
   upserts by id, deletes stale content documents and clears the content cache. User collections are never touched.
   If the seed path doesn't exist, startup fails with a clear message.

Check it with:

```bash
curl http://localhost:8080/api/v1/content/version     # {"version":"1.0.0","counts":{"words":450,"exercises":180,"lessons":100}}
curl http://localhost:8080/api/v1/actuator/health
```

Swagger UI: <http://localhost:8080/api/v1/swagger-ui.html> (OpenAPI JSON at `/api/v1/v3/api-docs`).

## Configuration (env vars)

| Env | Default | Notes |
|---|---|---|
| `MONGODB_URI` | `mongodb://localhost:27017/wortweg` | |
| `SEED_PATH` | `../content/seed` | relative to the working directory (`backend/`) |
| `JWT_SECRET` | built-in dev secret | **set this outside development**; a warning is logged while the default is in use. ≥ 32 bytes recommended |
| `CORS_ORIGINS` | `http://localhost:5173` | comma-separated list |
| `ANTHROPIC_API_KEY` | empty | optional; enables AI writing feedback. Without it the rubric grader is used (fully functional) |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | writing feedback model |
| `ANTHROPIC_EXPLAIN_MODEL` | `claude-opus-5-6` | "Why was I wrong?" model (spec 09) |
| `AI_EXPLAIN_DAILY_LIMIT` | `30` | AI explanations per user per local day; cache hits are free |
| `AI_PREWARM_MAX` | `40` | weekly pre-generated explanations for common mistakes; `0` turns it off |
| `AI_ENABLED` | auto | set `false` to switch AI off even when a key is present |
| `SERVER_PORT` | `8080` | |

JWTs last 7 days (`app.jwt.ttl-days`). `POST /auth/login` is limited to 10 requests per minute per IP.
The API key is read only from the environment and is never logged; learner text is never logged at INFO level.

## Tests

```bash
./mvnw verify          # unit + integration tests (100 tests)
./mvnw test -Dtest='*Test'   # unit tests only (no MongoDB needed)
```

Integration tests (`*IT`) need a MongoDB. `MongoTestSupport` picks one automatically:

1. `TEST_MONGODB_URI` env var, if set (for example `mongodb://localhost:27017/wortweg_test`; use a throwaway
   database, the tests delete user data in it);
2. **Testcontainers** (`mongo:7`) when Docker is running;
3. otherwise **Flapdoodle embedded MongoDB 7**. The first run downloads the MongoDB binary (cached in `~/.embedmongo`).

On the development machine Docker Desktop wasn't running, so the suite ran on the Flapdoodle fallback; it prints
`[wortweg-tests] MongoDB via ...` so you can see which one was used.

Integration tests run against the real seed files with a fixed, adjustable `Clock` (`MutableClock`), e.g. to cross
local midnight in `Asia/Kolkata` for the "unlocks tomorrow" rule.

## Layout

```
com.wortweg
├── config     AppProperties, EngineConfig (all tunable numbers), Security/CORS, cache, OpenAPI, Mongo indexes, Clock
├── security   JWT service + filter, UserPrincipal, login rate limiter
├── common     error format (ApiError, ApiException, GlobalExceptionHandler), GermanText, UserTime
├── content    Word/Exercise/Lesson documents, ContentSnapshot (cached), ContentService, ContentController, DTOs
├── seed       ContentSeeder (checksum-based), SeedValidator
├── user       User, settings, auth + /me controllers
├── vocab      WordProgress, LeitnerScheduler, RecentAccuracy, SessionBuilder, AnswerChecker, VocabService
├── exercise   attempts, ReadingGrader, ListeningGrader, WritingRubricGrader, WritingAiGrader, AiFeedbackParser
├── lesson     LessonProgress, UnlockPolicy, ReviewResolver, LessonService
├── stats      UserStats, ActivityDay, StreakService, StatsWriter (write side), StatsService (read side)
└── ai         ClaudeClient (RestClient, optional)
```

The pure algorithms (`LeitnerScheduler`, `RecentAccuracy`, `SessionBuilder`, `AnswerChecker`, the three graders,
`UnlockPolicy`, `ReviewResolver`, `StreakService`) have no Spring dependencies and are unit-tested directly.
Every user-data repository method takes the `userId`, which always comes from the JWT.
