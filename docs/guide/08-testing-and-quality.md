# 08 · Testing and quality

## Test layers

| Layer | Tooling | Where | What it covers |
|---|---|---|---|
| Content validation | `content/validate.mjs` (ajv + custom rules) | `content/` | Schemas, counts, ids, cross-references, content rules |
| Backend unit | JUnit 5 | `backend/src/test/java/com/wortweg/{vocab,exercise,lesson,stats,common,content}` | The pure engine: `LeitnerScheduler`, `RecentAccuracy`, `SessionBuilder`, `AnswerChecker`, graders, `UnlockPolicy`, `ReviewResolver`, `StreakService`, `GermanText`, AI JSON parsing, public-DTO serialisation (no answer keys) |
| Backend integration | Spring Boot Test + a real MongoDB | `backend/src/test/java/com/wortweg/*IT.java` | One integration test per area: `AuthIT`, `ContentIT`, `ExerciseIT`, `IsolationIT`, `LessonUnlockIT` (with a controllable clock), `SeederIT` (checksum skip and re-seed), `StatsIT`, `VocabIT`; `WritingRubricSeedTest` grades all 60 model answers |
| Frontend unit and component | Vitest + Testing Library | `frontend/src/**/*.test.ts(x)` | API client, normalisation, speech helpers, the mock engine, `VocabItemCard`, UI components, `RailTrack` rendering |
| End to end | Playwright (Chromium) | `frontend/e2e/` | Smoke: register, dashboard, start day 1, finish the new-word quiz, reach grammar. `screenshots.spec.ts` generates the images used in these docs |
| Independent review | The `integration-reviewer` agent | `docs/reviews/` | Acceptance criteria, API contract, security pass, Lighthouse accessibility, design review |

### Which MongoDB do the backend integration tests use?

`MongoTestSupport` picks one per JVM run, in this order: the URI in `TEST_MONGODB_URI` (use a throwaway database name), then a Testcontainers `mongo:7` container if Docker is
available, otherwise an embedded Flapdoodle MongoDB 7 (it downloads its binary on first use, so the first run needs internet). The tests use a database called `wortweg_test`
and never touch `wortweg`.

## How to run everything

From the repo root. PowerShell uses the same commands except where noted.

```bash
# Content
cd content && npm install && npm run validate

# Backend: compile, unit + integration tests, package
cd backend
./mvnw -q verify                 # Windows PowerShell: .\mvnw.cmd -q verify
# Optional: use your local MongoDB for the tests instead of Docker/Flapdoodle
#   export TEST_MONGODB_URI=mongodb://localhost:27017/wortweg_test      (PowerShell: $env:TEST_MONGODB_URI = "...")

# Frontend
cd frontend
npm install
npm run lint
npm run typecheck
npm test                         # Vitest
npm run build                    # tsc -b + vite build
npx playwright install chromium  # once, for e2e
npm run e2e                      # smoke test against the in-browser mocks (starts its own server on :5180)
npm run e2e:real                 # the same smoke test against the real backend on :8080 (starts Vite on :5173; stop your own dev server first or free the port)
npm run screenshots              # regenerate frontend/screenshots/ (mock mode)
```

Heads-up for a shared machine: `mvnw verify` recompiles `backend/target/`, and `npm ci` deletes `frontend/node_modules`. Do not run them while the same folders are serving
a running backend or dev server; review round 2 hit exactly this and avoided `npm ci` for that reason.

Accessibility audit (what the reviewer used), with Chrome installed and the app running:

```bash
npx lighthouse http://localhost:5173/app --only-categories=accessibility --chrome-flags="--headless"
```

(The dashboard is behind a login, so the reviewer drove Lighthouse with a seeded user and a stored token; see review round 2 for the method.)

## Results

Latest independent run: [`docs/reviews/review-round-2.md`](../reviews/review-round-2.md), 2026-12-14.

| Check | Result |
|---|---|
| `npm run validate` (content 1.0.1) | 0 errors, 0 warnings. 450 words, 180 exercises, 100 lessons |
| Backend `mvnw verify` | 20 test classes, **106 tests**, 0 failures (reviewer's run) |
| Frontend lint, build | clean |
| Frontend unit tests | **37 tests** in 6 files, passing |
| Playwright smoke (mocks and real backend) | passing (reviewer's run) |
| Lighthouse accessibility | **96-100** on every audited page, **0 colour-contrast failures** (22 runs, light and dark) |
| 375px width | no horizontal scroll and no console errors on all 16 routes |

Re-verified while writing these docs (on the working tree that includes the uncommitted fixes): `node content/validate.mjs` (0 errors, 0 warnings), `npm test` (37 passed),
`npm run lint` and `npm run typecheck` (clean). **Not re-run here:** `mvnw verify` and the Playwright suites, to avoid disturbing the maintainer's running backend and dev server;
the numbers above for those come from review round 2.

## Acceptance criteria

The eight criteria come from [`docs/specs/01-product-spec.md`](../specs/01-product-spec.md). Status is from review round 2 (all PASS), with how each can be checked by hand.

| # | Criterion | Status | How to check it yourself |
|---|---|---|---|
| AC1 | A fresh install has exactly 450 words, 180 exercises and 100 lessons | **PASS** | Start the backend on an empty database; log shows `Seeded content version 1.0.1: 450 words, 180 exercises, 100 lessons`; `GET /content/version` returns the counts |
| AC2 | Two users never see each other's data | **PASS** | Register two users; send a body with the other user's id (it is ignored); compare `/stats/overview`. Covered by `IsolationIT` |
| AC3 | Restarting with unchanged seed files does not re-write content | **PASS** | Restart the backend: log shows `Content up to date (version 1.0.1)`; `content_meta.seededAt` is unchanged; user data intact |
| AC4 | Exercise detail never contains `answerIndex`, `answer`, `acceptedAnswers` or `modelAnswerDe` before submission | **PASS** | `curl .../content/exercises/{id}` for each exercise and search for those keys (180 of 180 clean in round 2). Note: dictation `segmentText` and `audioText` are present for speech synthesis (accepted trade-off) |
| AC5 | A word answered wrong 3 times in a row appears in the next session and in the weak list | **PASS** | Post three wrong answers to `/vocab/answers`; check `/vocab/weak` and `/vocab/session` |
| AC6 | After day 1, day 2 is "unlocks tomorrow", and becomes available when the local date changes | **PASS** | See the track after completing day 1 (`UNLOCKS_TOMORROW`, `unlocksOn`); `LessonUnlockIT` advances a clock |
| AC7 | Works without `ANTHROPIC_API_KEY` | **PASS** | Start without a key: log says AI feedback is disabled; writing returns `graderType: RUBRIC` and `aiUnavailableReason` |
| AC8 | Lighthouse accessibility at least 90 on the dashboard, and every page works at 375px | **PASS** | Dashboard scored 100 (light and dark); all 16 routes fit 375px |

## Known quality gaps

None of these blocks use; all are minor and listed with owners in [known differences](known-differences.md) and the review reports.

- The rule-based writing grader can still be fooled by word salad or off-topic German, and the model answer is revealed on the first attempt (so a retry can copy it).
- The track "today" marker can sit on a day that is "unlocks tomorrow".
- A few accessibility labels and heading levels (the mobile track list, the exercise library headings, some result dots) are flagged by Lighthouse audits that carry no weight in the score.
- Input validation on `/vocab/session` is loose (`size=0` returns one item; large sizes are clamped to 50).
- No test walks the full 100-day path end to end. Review-day resolution is unit-tested (`ReviewResolverTest`); the day-100 certificate flow was not exercised by an automated browser test.
