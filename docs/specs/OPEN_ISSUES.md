# Open issues

Agents log problems they can't fix in their own area here. Format:

- [ ] **<short title>** · found by `<agent>` · owner `<agent>` · <date>
  <what's wrong, where, and a suggested fix>

- [ ] **Dictation answers reach the browser via `segmentText`** · found by `backend-agent` · owner `content-agent`/spec owners · 2026-12-14
  `ExercisePublic.listening.items[].segmentText` is in the contract (and returned), but for DICTATION items it equals
  `acceptedAnswers[0]`, i.e. the answer key. It's the same accepted trade-off as `audioText` (needed for TTS), but it
  isn't listed as one. Suggested: either document it as accepted in 04 or replace it with a segment index into
  `audioText` and let the client speak that sentence. The UI must keep it hidden until submit.
  *frontend-agent note:* the UI never renders `segmentText`; it is only passed to speech synthesis for the
  per-item "This sentence" / "Slow" buttons (the text is not in the DOM or in any aria-label).

- [ ] **Public `Word` has no `forms`, so reading passages can't link inflected words** · found by `frontend-agent` · owner spec owners / `backend-agent` · 2026-12-14
  01 F3 asks for every word in a reading passage that is in the word list to be tappable (matching on lemma and
  forms). `forms` exists in the seed (03) but not in the `Word` type in 04, so `heiße`, `bin` or `Namen` can't be linked
  reliably. The frontend falls back to lemma + plural + simple verb/adjective endings, and already uses `forms`
  whenever the server includes it. Suggested: add `forms: string[]` to `Word` in 04 (it's not an answer key, and
  additive, so no client breaks) and return it from `/content/words`.

