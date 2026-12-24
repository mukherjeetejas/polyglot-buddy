# 07 · How Wortweg was built with Claude Code agents

Wortweg was produced by five Claude Code **subagents** that work from a shared set of specs. The repo started out with only the specs
and the agent definitions; the code, the content and these docs were written by the agents, and the project history shows the build order:

```
6020afd  Specs and agents
4dfb07d  Content: 450 words, 180 exercises, 100 lessons + validator
0c489f6  Backend: Spring Boot API, seeder, SRS engine, graders, stats (100 tests passing)
dd03e69  Frontend: React app with Fahrplan design, MSW mocks, Vitest + Playwright smoke
c9264d5  Review round 1: all AC pass, 3 majors, 14 minors
         (then fixes for the 3 majors, review round 2, and this documentation)
```

Everything lives in [`.claude/`](../../.claude/): `agents/` (the five roles), `commands/` (the slash commands) and `settings.json` (a short list of
pre-approved safe commands such as `npm`, `node`, `./mvnw`, `java`, `curl`, and a deny rule for reading `.env` files).

## The contract: `CLAUDE.md` and `docs/specs/`

Every agent reads [`CLAUDE.md`](../../CLAUDE.md) first. Its five golden rules are what keep five independent workers consistent:

1. **The specs are the contract.** If code and spec disagree, the spec wins. If the spec is wrong, update the spec first and log it in `docs/specs/CHANGELOG.md`.
2. **Content is separate from user data.** Seeded read-only content never stores anything about a user; user data references content by id; re-seeding never touches user collections.
3. **Fetch once, store in the DB, cache.** Seed checksum, then Caffeine, then ETag, then a persisted frontend cache keyed by content version. No AI calls for content at runtime.
4. **Never send answer keys to the browser.** Grading happens on the server.
5. **Multi-user from day one.** Every user-data query is scoped by the `userId` from the JWT.

The seven specs are the shared interface: product (01), architecture (02), data model (03), API contract (04), content (05), learning engine (06) and design system (07).
The API contract in particular lets the backend and frontend agents work in parallel without talking to each other.

## The agents

| Agent | Model | Owns | Role in one line |
|---|---|---|---|
| `content-agent` | opus | `content/**` | German curriculum designer and data engineer. Writes the 450 words, 180 exercises and 100 lessons as JSON, plus the validator `content/validate.mjs`, and runs a separate proofreading pass |
| `backend-agent` | opus | `backend/**` | Senior Java/Spring engineer. API, MongoDB, JWT, the checksum seeder, the Leitner engine, graders, lesson unlocking, stats, optional Claude feedback, and the backend tests |
| `frontend-agent` | opus | `frontend/**` | Senior frontend engineer with a design eye. The React app, the "Fahrplan" rail-line design, speech, MSW mocks, Vitest and Playwright tests, and the screenshots |
| `integration-reviewer` | inherits | `docs/reviews/**` (and appends to `OPEN_ISSUES.md`) | Skeptical QA. Runs everything, checks acceptance criteria and the API contract, files findings. **Does not fix code** |
| `docs-agent` | sonnet | `docs/guide/**`, `README.md` | Technical writer who reads code. Documents what the code actually does and lists differences from the spec |

### Ownership boundaries

From `CLAUDE.md`:

| Path | Owner |
|---|---|
| `content/**` | content-agent |
| `backend/**` | backend-agent |
| `frontend/**` | frontend-agent |
| `docs/guide/**`, `README.md` | docs-agent |
| `docs/specs/**` | any agent, but every change is logged in `docs/specs/CHANGELOG.md` |
| `docs/reviews/` | integration-reviewer |

Agents do not edit files owned by another agent. When they find a problem in someone else's area they write it into
[`docs/specs/OPEN_ISSUES.md`](../specs/OPEN_ISSUES.md) with the owner named, and the owner fixes it. That is how the round-1 findings reached the three owners
(for example the writing-rubric weakness went to the backend agent, the contrast problem to the frontend agent and the dictation prompts to the content agent).
The reviewer and docs agents have no authority over code at all: the reviewer is instructed to write only in `docs/reviews/` (plus appending to `OPEN_ISSUES.md`), and the docs agent only in `README.md` and `docs/guide/`. These limits are rules in the agent definitions, not technical sandboxing.

### Why this split works

- The **spec is the only shared surface**, so agents do not need to read each other's code.
- Pure engine classes (`LeitnerScheduler`, `SessionBuilder`, graders, `UnlockPolicy`) plus one `EngineConfig` make the learning rules testable from the spec alone.
- The frontend ships with an MSW mock backend that implements the contract, so it can be built and screenshot-tested before the backend exists.
- An independent reviewer that runs the app and tries to break it found things the builders did not (see the next section).

## The build order

```mermaid
flowchart LR
    S["Specs + CLAUDE.md"] --> C["1 content-agent<br/>seed JSON + validator"]
    C --> B["2 backend-agent<br/>API + seeder + engine"]
    S --> F["3 frontend-agent<br/>React app + mocks"]
    B --> W["4 wire up<br/>smoke test against the real API"]
    F --> W
    W --> R["5 integration-reviewer<br/>AC1-AC8, contract, a11y"]
    R -- "blockers / majors" --> FIX["owner agents fix<br/>(max 3 rounds)"]
    FIX --> R
    R -- "clean" --> D["6 docs-agent<br/>README + guide"]
```

1. **Content first**, because the backend seeds from it and the frontend needs real titles. It is the longest step; the agent plans in `content/PLAN.md`, writes in batches
   and can be resumed ("continue from content/PLAN.md").
2. **Backend and frontend in parallel**, each coding against `04-api-contract.md`.
3. **Wire up**: run the frontend's Playwright smoke test against the real backend.
4. **Review**, fix, review again.
5. **Docs last**, so they describe the finished system.

### What the review loop caught

- **Round 1** (`docs/reviews/review-round-1.md`): all eight acceptance criteria passed but three majors were open: 23 dictation prompts did not match the segment that was graded
  (typing the whole sentence scored 0); body text failed AA contrast (Lighthouse listed 23 failures on the dashboard and 205 on the track); and the writing rubric could be gamed to 100 by repeating
  "Hallo Name sein." ten times.
- **Fixes**, each by its owner and each with a spec change first: content 1.0.1 and a new validator rule (CHANGELOG 1.0.3), darker text tokens (1.0.4), and the variety and coverage factors in the rubric (1.0.5).
- **Round 2** (`docs/reviews/review-round-2.md`): all three majors verified fixed end to end, 106 backend tests, 0 contrast failures, no blockers or majors, eight new minors.

## Running the commands

The slash commands in `.claude/commands/` are the entry points. Start Claude Code in the repo root (`claude`) and check `/agents` lists the five agents.

| Command | What it does |
|---|---|
| `/build-app [start-from]` | The orchestrator. Preflight (Java 21, Node 20+, MongoDB reachable), then content, then backend and frontend in parallel, then wire-up, then review with at most 3 fix rounds, then a report. Optional argument: `content`, `backend`, `frontend` or `review` to start from that step |
| `/review` | Runs the `integration-reviewer` on the current state and summarises the verdict, failing acceptance criteria and the top 5 fixes with owners |
| `/add-content <task>` | Runs the `content-agent` for a content addition or fix; it keeps the counts, bumps the manifest version and makes `npm run validate` pass |
| `/write-docs` | Checks that backend and frontend build, asks for screenshots if missing, then runs the `docs-agent` |

You can also call an agent directly in a prompt, for example: `Use the content-agent to create all seed content and make the validator pass.`

Notes from this project's run:

- The reviewer is told to write `docs/reviews/review-<date>.md`; the files in the repo are named `review-round-1.md` and `review-round-2.md`.
- The reviewer runs its own backend (port 8081) against a separate database and its own Vite on 5174, so it does not disturb a developer's running servers or data. This documentation pass did the same.
- Running `npm ci` in `frontend/` while a dev server is running would delete its `node_modules`; the round-2 report flags this as a process note.
- Agents only edit what they own, so a change that spans areas (like an API field) is two steps: the spec and a changelog entry first, then each owner applies it.

## Decisions made up front

These were fixed in the specs before any agent started (change them there first if you want something different):

| Topic | Decision |
|---|---|
| Language and levels | German (Germany standard); A1, A2, B1 = easy, medium, hard |
| "20 per level" | 20 exercises per type per level (180 in total) |
| Track | Days 1-30 easy, 31-60 medium, 61-90 hard, 91-99 personalised review, 100 final test |
| Daily unlock | The next lesson unlocks on the next calendar day in the user's timezone (default Asia/Kolkata) |
| Pronunciation | IPA, a plain-English hint and the browser's German voice (free, no audio files); optional microphone check |
| Content | Pre-written JSON, loaded into MongoDB once and re-seeded only when the files change |
| AI at runtime | Only for writing feedback, optional, stored once per attempt |
| Auth | Email and password, JWT |

## Tips

- Skim `content/PROOFREAD_LOG.md` and a handful of words after any content run. Content quality matters most.
- Edit the specs, not the code, when you want a behaviour change; then ask the owning agent to apply it.
- For a better German voice on Windows, install the German speech pack (Settings, Time and language, Speech).

Next: [08 Testing and quality](08-testing-and-quality.md).
