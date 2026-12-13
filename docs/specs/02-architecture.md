# 02 · Architecture

```
┌──────────────┐  HTTPS/JSON   ┌───────────────────────┐        ┌─────────────┐
│ React (Vite) │ ────────────▶ │ Spring Boot  /api/v1  │ ─────▶ │  MongoDB    │
│  :5173       │ ◀──────────── │  :8080                │        │  wortweg db │
│ TanStack     │   JWT bearer  │  Caffeine cache       │        └─────────────┘
│ Query cache  │               │  ContentSeeder        │──read──▶ content/seed/*.json
└──────────────┘               │  (optional) Claude API│──────▶ api.anthropic.com
                               └───────────────────────┘        (writing feedback only)
```

## Repository layout (target)
```
wortweg/
├── CLAUDE.md
├── README.md
├── docker-compose.yml          # optional Mongo fallback
├── content/
│   ├── schemas/                # JSON Schemas (given)
│   ├── seed/
│   │   ├── words/{easy,medium,hard}.json
│   │   ├── exercises/{reading,writing,listening}-{easy,medium,hard}.json
│   │   ├── lessons/lessons-{001-030,031-060,061-090,091-100}.json
│   │   └── manifest.json       # version + file list + counts
│   ├── validate.mjs            # schema + count + cross-reference checks
│   └── package.json            # devDependency: ajv
├── backend/                    # Maven project
│   └── src/main/java/com/wortweg/
│       ├── WortwegApplication.java
│       ├── config/             # Security, CORS, Cache, OpenAPI, Mongo indexes
│       ├── security/           # JWT filter, token service, UserPrincipal
│       ├── common/             # error handling, ApiError, time utils
│       ├── content/            # Word, Exercise, Lesson documents, repos, ContentService, ContentController
│       ├── seed/               # ContentSeeder (checksum-based)
│       ├── user/               # User, auth controller, settings
│       ├── vocab/              # WordProgress, SessionBuilder, AnswerChecker, VocabController
│       ├── exercise/           # ExerciseAttempt, graders (Reading, Listening, WritingRubric, WritingAi)
│       ├── lesson/             # LessonProgress, UnlockPolicy, LessonController
│       ├── stats/              # UserStats, ActivityDay, StatsController
│       └── ai/                 # ClaudeClient (optional, behind a feature flag)
├── frontend/
│   └── src/
│       ├── app/                # router, providers, layout
│       ├── api/                # typed client + query hooks (one file per resource)
│       ├── components/         # ui primitives + feature components
│       ├── features/           # auth, dashboard, track, lesson, vocab, exercises, progress, settings
│       ├── lib/                # speech (tts/stt), normalize, format
│       ├── styles/             # tokens.css, globals
│       └── types/              # API types mirrored from 04-api-contract.md
└── docs/
    ├── specs/                  # these files
    ├── reviews/                # integration-reviewer reports
    └── guide/                  # docs-agent output
```

## Content flow & caching (the "don't fetch every time" rule)
1. **Seeding (backend startup).** `ContentSeeder` reads `content/seed/manifest.json`,
   computes a SHA-256 over all seed files, and compares it with
   `content_meta.checksum`. If equal: log `Content up to date (version X)` and skip.
   If different: validate, then upsert all words/exercises/lessons by `_id`, delete
   content docs whose IDs are no longer in the seed, update `content_meta`. User
   collections are never touched.
   Seed path: property `app.seed.path` (default `../content/seed`); env `SEED_PATH`.
2. **Backend cache.** `ContentService` loads all content once into Caffeine caches
   (it is small: about 1 MB). Cache is cleared after a re-seed.
3. **HTTP caching.** Content GET endpoints return `ETag: "<contentVersion>"` and
   `Cache-Control: public, max-age=86400`. Support `If-None-Match` → 304.
4. **Frontend caching.** Content queries use `staleTime: Infinity`, keyed by
   `['content', contentVersion, ...]`, persisted to `localStorage` with
   `@tanstack/query-sync-storage-persister`. On app start the client calls
   `GET /content/version`; if it changed, the old content cache is dropped.
   User data queries use normal stale times (30 s) and are invalidated after mutations.
5. **AI results are stored.** Writing AI feedback is saved in the attempt document and
   never requested again for that attempt.

## Config (backend `application.yml`, overridable by env)
| Property | Env | Default |
|---|---|---|
| `spring.data.mongodb.uri` | `MONGODB_URI` | `mongodb://localhost:27017/wortweg` |
| `app.seed.path` | `SEED_PATH` | `../content/seed` |
| `app.jwt.secret` | `JWT_SECRET` | dev-only default (warn on startup) |
| `app.jwt.ttl-days` | — | 7 |
| `app.cors.origins` | `CORS_ORIGINS` | `http://localhost:5173` |
| `app.ai.enabled` | — | true only if the key is present |
| `app.ai.api-key` | `ANTHROPIC_API_KEY` | empty |
| `app.ai.model` | `ANTHROPIC_MODEL` | `claude-sonnet-5-5` |
| `app.ai.timeout-seconds` | — | 30 |

Frontend env: `VITE_API_BASE_URL` (default `http://localhost:8080/api/v1`).

## Security
- Spring Security, stateless, BCrypt password hashing (strength 10), HS256 JWT with the
  `sub` = userId claim.
- Public endpoints: `POST /auth/register`, `POST /auth/login`, `GET /content/**`,
  `/v3/api-docs/**`, `/swagger-ui/**`, `/actuator/health`.
- Everything else needs a token. The userId always comes from the token.
- Rate limit (simple in-memory bucket) on `/auth/login`: 10 per minute per IP.
- Writing submissions are capped at 2,000 characters.

## Time & "one lesson per day"
All "calendar day" logic uses the user's `settings.timezone` (IANA ID, default
`Asia/Kolkata` if none is sent at registration). Store instants in UTC; compute local
dates with `java.time.ZoneId`. Put `Clock` behind a bean so tests can control time.

## Testing
- Backend: JUnit 5 + Spring Boot Test + Testcontainers MongoDB (fall back to
  Flapdoodle embedded Mongo if Docker isn't available). Unit tests for graders,
  AnswerChecker, SessionBuilder, UnlockPolicy, and the seeder's checksum skip. One
  integration test per controller.
- Frontend: Vitest + React Testing Library for lib/ and key components; Playwright
  smoke test: register → dashboard → start day 1 → complete vocab quiz.
- Content: `node content/validate.mjs` exits with 0.
