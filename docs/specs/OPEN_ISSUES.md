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

- [ ] **[MAJOR] Dictation prompts don't match the graded segment (23/120 items)** · found by `integration-reviewer` · owner `content-agent` · 2026-12-14
  Prompts say "Write sentence N", but sentence N of `audioText` includes narration ("Ein Mann fragt sie: Sprechen Sie
  Englisch?") while `segmentText`/`acceptedAnswers` hold only the quoted speech. Typing the full sentence scores 0.
  Examples: ls-easy-03/i1, ls-easy-03/i3, ls-easy-06/i2, ls-easy-06/i3, ls-easy-07/i1, ls-easy-08/i1, ls-easy-09/i1,
  ls-easy-11/i1. Fix: reword the prompts or add the full sentence to `acceptedAnswers`. Add a validator check that sentence N ends
  with `segmentText`. See docs/reviews/review-round-1.md M1.

- [ ] **[MAJOR] Text contrast below AA (07 requires AA for all text)** · found by `integration-reviewer` · owner `frontend-agent` · 2026-12-14
  `text-ink-3` (#8A8478) is used for small text in 110 places: 3.65:1 on card, 3.02:1 on paper-2. The AA-safe `--ink-3-text`
  is used in only 7. Primary button `bg-signal text-on-signal` (Button.tsx:15) is 4.01:1 at 16px bold. Lighthouse color-contrast
  failures: dashboard 23, track 205, words 150 nodes. Fix: use `text-ink-3-text` for text; darken the signal fill for the button
  (or use a larger label). See review M2.

- [ ] **[MAJOR] Rubric writing grader can be gamed to 100** · found by `integration-reviewer` · owner `backend-agent` (spec 06 first) · 2026-12-14
  `"Hallo Name sein. "` repeated 10 times scores 100/passed on wr-easy-01 with no AI key. The rubric (06 §5,
  WritingRubricGrader.java) has no variety check, and writing scores feed lesson score and the day-100 FINAL pass. Fix: add a
  distinct-sentence/distinct-token rule to 06 §5 (log it in CHANGELOG), then implement it with a test. See review M3.

- [ ] **Round-2 verification: the three [MAJOR] items above are fixed end to end** · found by `integration-reviewer` · owners `content-agent`, `frontend-agent`, `backend-agent` · 2026-12-14
  M1: 23/23 partial-sentence dictation prompts now say "write only ..."; segment answers grade correct via the API.
  M2: Lighthouse color-contrast failures = 0 on 8 pages + results view, light and dark (a11y 96–100).
  M3: spam 30, English 45, all 60 model answers 100. Owners may tick their entries once the fixes are committed.
  No new blockers or majors in round 2; new minors n1–n8 are listed in docs/reviews/review-round-2.md.

