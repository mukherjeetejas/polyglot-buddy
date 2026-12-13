---
description: Build the whole Wortweg app with the project agents (content → backend + frontend → review)
argument-hint: "[optional: start-from content|backend|frontend|review]"
---
You are the **orchestrator** for building Wortweg. Read `CLAUDE.md` and `docs/specs/` first.
You coordinate the agents in `.claude/agents/`; you don't write app code yourself.
Start from: $ARGUMENTS (default: the beginning).

1. **Preflight.** Check that `java -version` is 21+, `node -v` is 20+, `mvn`/`./mvnw` will work, and that
   MongoDB is reachable at `mongodb://localhost:27017` (try `mongosh --eval "db.runCommand({ping:1})"`;
   if it's missing, say so and offer `docker compose up -d mongo`). List anything missing and stop if Java or Node is missing.
2. **Content.** Run the `content-agent` subagent: "Create all seed content per docs/specs/05-content-spec.md
   and make `npm run validate` pass." This is the longest step. If it stops before finishing, run it again with
   "Continue from content/PLAN.md: finish the remaining files." until the validator passes.
3. **Backend + frontend in parallel.** Run the `backend-agent` ("Build the backend per the specs; done criteria in
   your instructions") and the `frontend-agent` ("Build the frontend per the specs; use MSW mocks until the backend is
   up, then test against it") as two subagents at the same time.
4. **Wire up.** When both report done, have the `frontend-agent` run its Playwright smoke test against the real backend.
5. **Review.** Run the `integration-reviewer`. For each blocker/major in its report, send the fix to the owning
   agent, then run the reviewer again. At most 3 rounds.
6. **Report** to the user: what was built, how to start it (3 commands), the AC table, and open issues.
   Don't run the `docs-agent` unless asked (the user wants documentation later: suggest `/write-docs`).
