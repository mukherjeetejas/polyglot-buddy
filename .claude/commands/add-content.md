---
description: Add or fix German content (words, exercises, lessons) with the content agent
argument-hint: "<what to add or fix>"
---
Run the `content-agent` subagent with this task: $ARGUMENTS
It must keep all counts and rules from docs/specs/05-content-spec.md unless the task says otherwise (in which case
it updates the spec and the CHANGELOG first), bump `content/seed/manifest.json` version, and make `npm run validate` pass.
Remind me that the backend re-seeds automatically on its next restart.
