# Wortweg: German learning app (project memory for Claude Code)

Wortweg ("word path") is a multi-user web app for learning German from A1 to B1 on a
**100-day track**. It covers vocabulary (with pronunciation), reading, writing and
listening. Exercises are graded, and the app tracks each user's progress.

This repository starts out holding **specs and agents only**. The code and content
are produced by the agents in `.claude/agents/`, following the specs in `docs/specs/`.

## Golden rules (every agent follows these)

1. **The specs are the contract.** `docs/specs/` is the single source of truth.
   If code and spec disagree, the spec wins. If the spec is wrong or missing something,
   update the spec *first* (with a short note in `docs/specs/CHANGELOG.md`), then the code.
2. **Content is separate from user data.** Content (words, exercises, lessons) is
   read-only at runtime, seeded from `content/seed/`, and never stores anything about a
   user. User data (progress, attempts, stats) only *references* content by stable ID.
   Re-seeding content must never touch user collections.
3. **Fetch once, store in the DB, cache.** Content is loaded into MongoDB once at
   startup (only if the seed checksum changed), cached in memory on the backend, and
   cached on the frontend with an infinite stale time keyed by `contentVersion`. No
   runtime calls to any AI service for content. Optional AI *feedback* (writing feedback,
   "Why was I wrong?") is allowed only under the rules of `docs/specs/09-ai-features.md`:
   always a non-AI fallback, shared cache, per-user daily limit, no personal data in prompts.
4. **Never send answer keys to the browser.** Grading happens on the server.
5. **Multi-user from day one.** Every user-data query is scoped by `userId` taken from
   the JWT, never from the request body.

## Ownership (who may edit what)

| Path | Owner agent |
|---|---|
| `content/**` | `content-agent` |
| `backend/**` | `backend-agent` |
| `frontend/**` | `frontend-agent` |
| `docs/guide/**`, `README.md` (app section) | `docs-agent` |
| `docs/specs/**` | any agent, but changes must be logged in `docs/specs/CHANGELOG.md` |
| review reports in `docs/reviews/` (except `content-quality/`) | `integration-reviewer` |
| `tools/content-quality/**`, `docs/reviews/content-quality/**` | the `/content-quality` run (fixes to `content/**` still go through `content-agent`) |

Agents do not edit files owned by another agent. They note the problem in
`docs/specs/OPEN_ISSUES.md` instead.

## Build order

1. `content-agent`: seed JSON files + validator (`node content/validate.mjs` must pass)
2. `backend-agent`: Spring Boot API + seeder (needs content to exist)
3. `frontend-agent`: React app (codes against `docs/specs/04-api-contract.md`; can
   run in parallel with step 2)
4. `integration-reviewer`: runs everything end to end and files issues
5. `docs-agent`: documentation and showcase (last)

The `/build-app` command runs this whole sequence. After launch, `/content-quality` runs weekly: it finds
suspect content from learners' answers and opens a PR with fixes (spec 08).

## Stack summary

- Frontend: React 18 + TypeScript + Vite, TanStack Query, React Router, Tailwind CSS,
  Framer Motion, Radix UI primitives, Recharts. Port 5173.
- Backend: Java 21, Spring Boot 3.x, Maven, Spring Data MongoDB, Spring Security + JWT,
  Caffeine cache, springdoc-openapi. Port 8080, base path `/api/v1`.
- Database: MongoDB (local install, `mongodb://localhost:27017/wortweg`).
  A `docker-compose.yml` with Mongo is optional, as a fallback.
- Optional AI: Claude API via the official Java SDK, for **writing feedback** and **"Why was I
  wrong?" explanations** (`ANTHROPIC_API_KEY`, spec 09). The app must work fully without it,
  using the rule-based rubric grader and basic explanations built from content.

## Spec index

- `docs/specs/01-product-spec.md`: features, user flows, acceptance criteria
- `docs/specs/02-architecture.md`: system design, folder layout, caching, config
- `docs/specs/03-data-model.md`: MongoDB collections and indexes
- `docs/specs/04-api-contract.md`: every REST endpoint and JSON shape
- `docs/specs/05-content-spec.md`: seed files, counts, German content rules
- `docs/specs/06-learning-engine.md`: spaced repetition, weak-word logic, grading, lesson unlocking
- `docs/specs/07-design-system.md`: visual direction, tokens, screens
- `docs/specs/08-content-quality.md`: the weekly content-quality loop (signals, privacy, PR workflow)
- `docs/specs/09-ai-features.md`: optional runtime AI (rules, "Why was I wrong?", cache, limits, roadmap)
- `content/schemas/*.schema.json`: JSON Schemas for seed files
