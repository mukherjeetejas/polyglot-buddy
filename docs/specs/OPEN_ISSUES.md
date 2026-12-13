# Open issues

Agents log problems they can't fix in their own area here. Format:

- [ ] **<short title>** · found by `<agent>` · owner `<agent>` · <date>
  <what's wrong, where, and a suggested fix>

- [ ] **Dictation answers reach the browser via `segmentText`** · found by `backend-agent` · owner `content-agent`/spec owners · 2026-12-14
  `ExercisePublic.listening.items[].segmentText` is in the contract (and returned), but for DICTATION items it equals
  `acceptedAnswers[0]`, i.e. the answer key. It's the same accepted trade-off as `audioText` (needed for TTS), but it
  isn't listed as one. Suggested: either document it as accepted in 04 or replace it with a segment index into
  `audioText` and let the client speak that sentence. The UI must keep it hidden until submit.

