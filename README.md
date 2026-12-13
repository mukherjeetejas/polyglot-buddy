# Wortweg: Claude Code agent setup

This folder is a **ready-to-run Claude Code project**. It holds the specs and five agents
that build **Wortweg**, a 100-day German (A1 → B1) learning app with:

- 450 vocabulary words (100 easy / 150 medium / 200 hard) with IPA, pronunciation hints and audio
- spaced repetition that tracks each word's last 5 answers and keeps bringing weak words back
- 180 graded exercises: 20 reading, 20 writing and 20 listening per level
- a 100-day track with one lesson per day
- multiple users, progress tracking, and content stored once in MongoDB (not fetched every time)
- React frontend + Spring Boot (Java 21) backend + local MongoDB

> The app code isn't in this zip. The agents write it when you run them on your machine.

## What's inside

```
.claude/
  agents/
    content-agent.md         writes all German seed content + a validator
    backend-agent.md         Spring Boot API, MongoDB, SRS engine, graders, JWT auth
    frontend-agent.md        React app with the "Fahrplan" rail-line design
    integration-reviewer.md  runs everything, checks acceptance criteria, reports bugs
    docs-agent.md            writes documentation + showcase (run later)
  commands/
    build-app.md             /build-app   → runs the whole build in order
    review.md                /review      → runs the reviewer
    write-docs.md            /write-docs  → generates documentation
    add-content.md           /add-content → add or fix words/exercises/lessons
  settings.json              pre-approved safe commands (npm, mvnw, mongosh, curl...)
CLAUDE.md                    project rules every agent follows
docs/specs/                  the contract: product, architecture, data model, API, content, engine, design
content/schemas/             JSON Schemas for the seed files
.env.example                 environment variables
```

## Prerequisites
- **Claude Code**, logged in with your organization's Claude Console account (so usage goes to your org credit)
- **Java 21** (Temurin recommended) and **Node.js 20+**
- **MongoDB Community** running locally on `mongodb://localhost:27017` (plus `mongosh`).
  Docker is optional: the backend agent also creates a `docker-compose.yml` with Mongo as a fallback.
- Optional: an `ANTHROPIC_API_KEY` for AI feedback on writing exercises. The app works without it.

## How to run it

```bash
unzip wortweg-agents.zip && cd wortweg
git init && git add -A && git commit -m "Specs and agents"    # so you can see what the agents change
claude
```

Inside Claude Code:

```
/agents          # check that the 5 agents are listed
/build-app       # builds everything: content → backend + frontend → review
```

Or run the steps one at a time, which is easier to watch:

```
> Use the content-agent to create all seed content and make the validator pass.
> Use the backend-agent and the frontend-agent in parallel to build the app.
> /review
> /write-docs        # later, when you want the documentation
```

Expect the content step to take the longest: 450 words and 180 exercises are written in batches
and proofread. If it stops early, ask: *"content-agent: continue from content/PLAN.md"*.

## After the build: start the app
```bash
cd backend  && ./mvnw spring-boot:run        # http://localhost:8080/swagger-ui.html
cd frontend && npm install && npm run dev    # http://localhost:5173
```

## Decisions already made (change them in `docs/specs/` before building if you want)
| Topic | Decision |
|---|---|
| Language | German (Germany standard), A1/A2/B1 = easy/medium/hard |
| "20 every level" | 20 exercises **per type** per level (180 total) |
| Track | Days 1–30 easy, 31–60 medium, 61–90 hard, 91–99 personalized review, 100 final test |
| Daily unlock | the next lesson unlocks on the next calendar day in your timezone (default Asia/Kolkata) |
| Pronunciation | IPA + plain-English hint + the browser's German speech voice (free, no audio files); optional "Say it" mic check |
| Content | pre-written JSON seed files, loaded into MongoDB once (re-seeded only when the files change) |
| AI at runtime | only for writing feedback, optional, and stored once per attempt |
| Auth | email + password, JWT |
| App name | Wortweg ("word path"). Search and replace to rename |

## Tips
- Content quality matters most: skim `content/PROOFREAD_LOG.md` and some words once the content agent is done.
- Edit the specs, not the code, when you want behavior changes; then ask the owning agent to apply them.
- For a better German voice on Windows, install the German speech pack (Settings → Time & language → Speech).
