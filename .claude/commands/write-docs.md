---
description: Generate the Wortweg documentation and showcase with the docs agent
---
Make sure the backend and frontend build first (`cd backend && ./mvnw -q -DskipTests package`, `cd frontend && npm run build`).
If screenshots are missing in `frontend/screenshots/`, ask the `frontend-agent` to generate them.
Then run the `docs-agent` subagent to write all its deliverables. Finish with a list of the files written.
