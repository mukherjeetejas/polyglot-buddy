# Integration review: round 1 (2026-12-14)

Reviewer: `integration-reviewer`. Environment: Windows 11, Java 21, Node 24, local MongoDB 9.0.4, no Docker
(backend tests used embedded Mongo), `ANTHROPIC_API_KEY` unset, `JWT_SECRET` set in the shell.
Backend ran against `mongodb://localhost:27017/wortweg_review`, which was dropped afterwards. All servers
I started (backend :8080, Vite :5173, headless Chrome :9223) have been stopped. No code was changed.

## Summary verdict

**Ship-ready for round 1 with two majors to fix. No blockers.** All eight acceptance criteria pass. The
content validator, backend tests (`mvnw verify`: 19 test classes, about 100 tests including nested ones),
frontend build, lint, unit tests (37) and the real-backend Playwright smoke test are all green. The API matches
`04-api-contract.md` field for field on every endpoint I called. User isolation, the 401 handling, CORS, the
writing size cap and the login rate limit work.

The two majors:
- **M1:** 23 of 120 dictation prompts ask for "sentence N", but the graded `segmentText` is only the quoted
  speech inside that sentence. A learner who types the whole sentence is marked wrong.
- **M2:** the dashboard scores 96 in Lighthouse, but `07` requires AA contrast for *all* text, and about 20
  elements per page fail it (`text-ink-3` on small text, and white on `--signal` for the primary CTA).

There is also one major spec gap (**M3**): the rubric-only writing grader can be gamed to 100 with a
repeated 3-word sentence.

The issues the orchestrator raised (the nav rail stopping partway down, oversized heatmap cells) **don't
reproduce in a real viewport.** They come from Playwright `fullPage` screenshots of `position: fixed` elements
(details under Design notes).

## Acceptance criteria

| AC | Result | Evidence |
|---|---|---|
| AC1 450 words / 180 exercises / 100 lessons after seeding | **PASS** | On a fresh `wortweg_review` DB the startup log says `Seeded content version 1.0.0: 450 words, 180 exercises, 100 lessons`. The Mongo driver counts `words`=450, `exercises`=180, `lessons`=100. `GET /content/version` returns `{"version":"1.0.0","counts":{"words":450,"exercises":180,"lessons":100}}`. |
| AC2 Two users, no data crossover | **PASS** | I ran users A and B concurrently. A started day 1, introduced 2 words, answered one wrong 3 times and made a reading attempt. B changed settings and posted an answer with `"userId": <A's id>` in the body. Results: A introduced 6 words, has 1 weak word, 1 attempt, day 1 `IN_PROGRESS`, 15 XP. B has 1 word (`w-easy-060`, the spoofed answer went to **B**), 0 attempts, day 1 `AVAILABLE`, 0 XP. DB per user: `word_progress` A 6 / B 1, `exercise_attempts` A 1 / B 0, `lesson_progress` A 1 / B 0, and no user doc lacks `userId`. No content doc has a `userId`. |
| AC3 Restart, no re-write | **PASS** | After killing and restarting the backend the log says `ContentSeeder : Content up to date (version 1.0.0)`. `content_meta.seededAt` was unchanged (`2026-12-13T23:54:27.971Z`). Users and attempts survived, and a pre-restart JWT still works (`GET /lessons/track` 200). |
| AC4 No answer keys in exercise detail | **PASS** | I called all 180 `GET /content/exercises/{id}` and checked raw text and JSON keys: 0 hits for `answerIndex`, `answer`, `acceptedAnswers`, `modelAnswerDe`, `explanation`, `passageEn`. Keys seen: audioText, estimatedMinutes, id, instructions, items, kind, lemma, level, listening, maxWords, minSentences, minWords, options, passageDe, prompt, promptEn, questions, reading, requiredWords, rubricFocus, segmentText, speechRate, title, topic, translation, type, wordIds, writing. Caveat: 120 DICTATION `segmentText` values equal the answer (see m1). |
| AC5 3× wrong → in session and weak list | **PASS** | I introduced 40 words and answered `w-easy-008` (der Name) wrong 3 times. The 2nd answer returned `becameWeak:true`. `/vocab/weak` returns `[["w-easy-008",0,[false,false,false]]]` with `word` embedded. The word appeared in 5 of 5 fresh `/vocab/session?size=20` calls (composition `{"due":19,"weak":1,"recent":0}`), always in a typing mode (`LISTEN_TYPE`, `EN_TO_DE_TYPE`). `focus=WEAK` returns only it. No duplicates or adjacent repeats. |
| AC6 Day 2 "unlocks tomorrow", then available | **PASS** | There's no runtime test clock (`Clock.systemUTC()`, `config/TimeConfig.java:15`), so I moved the user's local date instead. A user in `Pacific/Honolulu` completed day 1 (score 100, XP 50). The response was `nextUnlocksOn:"2026-12-14"`, the track showed day 2 `UNLOCKS_TOMORROW` with `unlocksOn:"2026-12-14"`, and `POST /lessons/2/start` returned 409 `LESSON_LOCKED`. After `PATCH /me/settings {timezone:"Pacific/Kiritimati"}` (local date +1) day 2 was `AVAILABLE` and start returned 200 `IN_PROGRESS`. `LessonUnlockIT` covers the same thing with a `MutableClock`. |
| AC7 Works with no `ANTHROPIC_API_KEY` | **PASS** | The startup log says `AI writing feedback disabled (no ANTHROPIC_API_KEY): writing uses the rubric grader only`. Attempts return `graderType:"RUBRIC"`, `writingFeedback.rubric` with 5 criteria, no `ai` key, `aiUnavailableReason:"AI feedback is not configured on this server"`, and `reveal.modelAnswerDe`. All 60 `modelAnswerDe` texts submitted as attempts score ≥ 90 (most 100). English text scores 42. |
| AC8 Lighthouse a11y ≥ 90 on dashboard, 375px works | **PASS** | Lighthouse 12 on the logged-in `/app` (headless Chromium via the remote debugging port) scores **96** desktop and **96** mobile (375×812). Other pages: track 96, words 96, practice 95, reading exercise 96, progress 96, settings 96. At 375px, all 15 routes (landing, register, dashboard, track, words, word detail, practice, exercises list, reading/listening/writing players, progress, settings, lesson player, certificate) have `scrollWidth == clientWidth` (no horizontal overflow) and no console errors. The only failing audit is `color-contrast` (see M2). |

## Build and test results

| Step | Result |
|---|---|
| `content: npm install && npm run validate` | 0 errors, 0 warnings. Words 450, Exercises 180, Lessons 100 |
| `backend: mvnw -q verify` | EXIT 0. 19 test classes, all pass (`GradersTest` shows 0 at the top level but has 14 `@Nested` cases, which do run) |
| `frontend: npm ci && npm run build && npm run lint && npm test` | build OK, lint clean, 6 files / 37 tests pass |
| `frontend: npm run e2e:real` (Playwright smoke vs :8080) | 1 passed (5.6 s): register → dashboard → start day 1 → new-word quiz → grammar |

## Contract check (04-api-contract.md)

I called every endpoint with real data. **No shape mismatches.**

- Auth: register 201 `{token,user}`. Login is case-insensitive on email. Wrong password gives 401 `UNAUTHORIZED`,
  a duplicate email 409 `EMAIL_TAKEN`, a short password, bad email or bad timezone 400 `VALIDATION_FAILED` with
  `fieldErrors`. The timezone defaults to `Asia/Kolkata`. `PATCH /me/settings` validates speechRate 0.6–1.2,
  theme, IANA timezone and `HH:mm`.
- 401: all 20 user endpoints return 401 `UNAUTHORIZED` (error format matches) without a token and with a garbage
  token.
- Rate limit: login attempts 1–10 → 401, then 429.
- Content: `ETag: "1.0.0"` and `Cache-Control: max-age=86400, public` on content GETs; `If-None-Match` → 304.
  `/content/version` sends `no-cache`. `?level=` gives 100/150/200, `?type&level` gives 20. Unknown IDs → 404
  `NOT_FOUND`.
- Vocab: `introduce` caps at 20 (21 → 400). `/vocab/progress` returns 450 rows including `NOT_INTRODUCED`.
  `history` items are `{at, correct, almost, mode}`. `LISTEN_TYPE` item: `prompt:""`, `ttsText`. Answer
  checking matches 06 §4: `"Name"` → wrong with "Article: der", `"der Nme"` → almost "Watch the spelling",
  `"die Kueche"` → almost "Use ä/ö/ü/ß", `"hallo!"` → correct. XP is 2/1/0.
- Exercises: attempt 201 with `isBest`, `itemResults[].given/expected/explanation`, `reveal.passageEn` /
  `reveal.audioText`. XP = round(score/10) + 5 on first pass (15 for 100). Dictation folded
  `"ich heisse anna"` → 0.9, correct. A 2001-char writing answer → 400. A kind mismatch → 400. A huge body → 400.
- Lessons: run before start has all steps `false`. Step before start → 409 `VALIDATION_FAILED`. Unknown step →
  400. Complete early → 409 "Finish all steps first". The exercises step needs attempts. Replay complete → XP 0.
  Lesson XP 30 + score/5 = 50.
- Stats: overview, activity, history all match. `wordsIntroduced` has 90 points. Bogus metric → 400.
- OpenAPI `/v3/api-docs` lists all 28 contract paths. `/actuator/health` is UP.
- CORS: `http://localhost:5173` is allowed; `http://evil.example` gets 403 on preflight.

Small behaviour deviations are listed as minors (m6–m9).

## Bugs and findings

### Blockers
None.

### Majors

**M1 · Dictation prompts don't match the graded segment in 23/120 items** · owner `content-agent`
- Files: `content/seed/exercises/listening-{easy,medium,hard}.json`, e.g. `ls-easy-03/i1`, `ls-easy-03/i3`,
  `ls-easy-06/i2`, `ls-easy-06/i3`, `ls-easy-07/i1`, `ls-easy-08/i1`, `ls-easy-09/i1`, `ls-easy-11/i1`.
- Repro: split `audioText` on `.!?`. For `ls-easy-03/i1` the prompt is "Write sentence 2 exactly as you hear it".
  Sentence 2 is `Ein Mann fragt sie: Sprechen Sie Englisch?`, but `segmentText`/`acceptedAnswers[0]` is
  `Sprechen Sie Englisch?`. Typing the full sentence gives word-level distance 4 over expected length 3, so the
  item score is 0.
- Why major: a learner who follows the instruction literally fails about 1 in 5 dictation items. The per-item
  "This sentence" button in the UI hides the problem for some users, but not for anyone listening to the main
  recording. Note that the validator doesn't check prompt/segment consistency.
- Fix: reword these prompts (e.g. "Write what Ben says in sentence 4" / "Write the question the man asks"), or
  add the full narrated sentence to `acceptedAnswers`. Also add a validator check that sentence N of `audioText`
  ends with `segmentText`.

**M2 · Text contrast below AA across the app (spec 07 "Contrast AA for all text")** · owner `frontend-agent`
- Files: `frontend/src/styles/tokens.css:5` (`--ink-3: #8A8478`) is used as a *text* color in 110 places
  (`grep text-ink-3`), while the AA-safe `--ink-3-text` (`tokens.css:16`) is used in only 7.
  `frontend/src/components/ui/Button.tsx:15`: primary button `bg-signal text-on-signal`.
- Evidence (Lighthouse, dashboard): `#8a8478` on `#fffdf8` = **3.65:1** (11–14px text), on `#efe7d8` =
  **3.02:1**. "Lektion starten" `#fffdf8` on `#e2462c` = **4.01:1** at 16px bold (needs 4.5:1). Failing nodes:
  dashboard 23, track 205, words 150, settings 9, reading 6.
- Fix: use `text-ink-3-text` for any text below 18.66px bold / 24px. Keep `--ink-3` for icons and rules only.
  For the primary button, darken the fill (≈ `#C93A22` gives ≥ 4.5:1 with `#FFFDF8`) or make the label ≥ 18.66px
  bold. If the visual token changes, note it in the 07 changelog.

**M3 · Rubric writing grader can be gamed to 100** · owner `backend-agent` (spec change in 06 first)
- Files: `backend/src/main/java/com/wortweg/exercise/WritingRubricGrader.java:63-74` (no variety check).
  The rule set in `docs/specs/06-learning-engine.md §5` allows it.
- Repro: `POST /exercises/wr-easy-01/attempts {"answers":{"kind":"WRITING","text":"Hallo Name sein. " x10}}`
  → `score:100, passed:true`.
- Why major: with no AI key (the default, AC7 path) the rubric is the only grader. Writing scores feed
  `lessonScore`, the day-100 FINAL pass (≥ 70) and the certificate.
- Fix (spec first): add a variety rule to 06 §5. For example, cap the sentence and length credit by the
  share of distinct sentences (or a distinct-token ratio ≥ 0.5), and count each required word once per text.
  Then implement it with a unit test.

### Minors (14)

| # | Finding | Owner | Where / repro | Suggested fix |
|---|---|---|---|---|
| m1 | DICTATION `segmentText` equals the answer (known open issue). Severity: **minor**: the same text is already in `audioText`, an accepted trade-off, and the UI never renders it (only passes it to TTS) | spec owners / `backend-agent` | `GET /content/exercises/ls-easy-01`, 120 items | Record it as accepted in 04 next to `audioText`, or switch to a sentence index |
| m2 | Public `Word` lacks `forms` (known open issue). Severity: **minor**: the frontend fallback links `heiße/heißen/heißt` fine in reading passages (seen in screenshots) | `backend-agent` + spec (04) | `GET /content/words` keys | Add `forms: string[]` to `Word` (additive, `API CHANGE` entry) |
| m3 | POS mix outside 05: nouns 223/450 = 49.6% (spec 40–45%), adjectives+adverbs 65 = 14.4% (spec 15–20%) | `content-agent` | validator summary | Swap about 20 nouns for adjectives/adverbs in a later version, or relax the spec range |
| m4 | Awkward example: "Eine gesunde Ernährung hat viel Gemüse." | `content-agent` | `w-hard-148` | "Zu einer gesunden Ernährung gehört viel Gemüse." |
| m5 | Landing sample card says "A1 · travel" for *der Bahnhof*, which is `w-medium-001` (A2, theme `city`) | `frontend-agent` | `frontend/src/features/landing/LandingPage.tsx:245` | "A2 · city" |
| m6 | `POST /vocab/answers` with `mode:"ARTICLE"` on a non-noun is graded as a typing answer and penalises the word (200, recentAccuracy drops) instead of returning 400 | `backend-agent` | `backend/.../vocab/AnswerChecker.java:43`; post `{wordId:"w-easy-001",mode:"ARTICLE",answer:"der"}` | Return 400 `VALIDATION_FAILED` for ARTICLE on non-nouns |
| m7 | `/vocab/session?size=0` returns 1 item; size isn't validated (5000 is clamped silently) | `backend-agent` | `backend/.../vocab/VocabController.java:55` | Validate 1..50 → 400 otherwise, or document the clamp in 04 |
| m8 | `/stats/activity` returns a zero row `{date, xp:0, answers:0, minutes:0}`; the 04 note says "only days with activity" | `backend-agent` | Start a lesson on a new local day without answering; `GET /stats/activity` | Filter rows where xp, answers and minutes are all 0, or clarify in 04 that starting a lesson counts |
| m9 | Seeding runs as an `ApplicationRunner` after "Started": on a fresh DB, content requests in the first ~0.5 s see empty content | `backend-agent` | `backend/.../seed/ContentSeeder.java:50`; log order Started → Seeded | Seed before the web server accepts traffic (e.g. `SmartInitializingSingleton`/`@PostConstruct`), or report health DOWN until seeded |
| m10 | Editing the timezone lets a user unlock the next lesson on the same real day (Honolulu → Kiritimati) | spec owners / `backend-agent` | AC6 repro | Store `completedAt` instant and also require ≥ ~12 h elapsed, or accept and document it |
| m11 | Answers aren't bound to issued session items: a client can pick any `mode` (e.g. always `DE_TO_EN_CHOICE`) to promote words | `backend-agent` | `POST /vocab/answers` | Optional: keep issued `itemId`s for a short time and check mode. Low risk (self-cheating only) |
| m12 | Track station buttons fail `label-content-name-mismatch` (100 nodes): `aria-label` doesn't contain the visible day/score text | `frontend-agent` | `frontend/src/components/track/*.tsx:314` (`stationLabel`) | Start the aria-label with the visible text, e.g. "24 · Tag 24, Wie geht es dir? (heute)" |
| m13 | Practice page `heading-order` audit fails (heading level skips) | `frontend-agent` | `/app/practice` Lighthouse | Use h2 under the h1 "Üben" |
| m14 | Committed screenshots use `fullPage: true`, so `position: fixed` rail and bottom tabs render mid-page (they look like layout bugs). Practice-390 shows the tab bar over the umlaut row; in a real viewport `main` has `pb-28` and nothing is covered | `frontend-agent` | `frontend/e2e/screenshots.spec.ts`, `frontend/screenshots/*` | Take viewport screenshots (or hide fixed chrome) for full-page captures |

## Design notes (07-design-system.md)

- **Overall:** strong and on-brief. It reads as an editorial "Fahrplan": Fraunces display headings, paper
  background, article colors, a serpentine rail with level line colors, score labels under completed stations,
  a pulsing "today" node with a train marker, and a legend that includes the dashed "unlocks tomorrow" state.
  The landing page has the specified "100 Tage. Ein Weg. Deutsch." headline and the self-drawing rail. Dark mode
  holds up (reading player, popover). It is clearly not the generic purple SaaS look.
- **Rail height (orchestrator concern):** not a bug. `AppLayout.tsx:47` uses
  `fixed inset-y-0 ... md:flex`. In a live 1440×900 viewport scrolled to the bottom, the `aside` is
  `{top:0,bottom:900,position:fixed}` and runs full height. The truncated rail in `dashboard-1440-*.png` and the
  rail drawn halfway down `track-1440-light.png` come from Playwright `fullPage` capture of fixed elements (m14).
- **Heatmap (orchestrator concern):** cells render at about 18px with a 4px gap (12 weeks × 7), which is
  reasonable. They aren't oversized in the current build. Nits: the heatmap fills only about 40% of the card
  width and the "Sep Oct" month labels crowd together. Consider letting the grid stretch, or moving the three
  stat tiles beneath it on medium widths.
- **Mobile (375px):** every route works without horizontal scroll. The bottom tab bar has 5 icons with ≥ 60px
  targets and Einstellungen sits in the top bar. Word-browser filter chips scroll horizontally (intended).
  Tappable words in reading passages are inline and below 44px, which is acceptable for inline text.
- **Inputs:** `GermanInput` sets `lang="de"`, `autoCapitalize="off"`, `autoCorrect="off"`,
  `spellCheck={false}` as 07 requires. The UI never renders `segmentText`/`audioText` before submit.
- **Contrast:** see M2. This is the main gap against 07.

## Security quick pass

| Check | Result |
|---|---|
| Answer keys | None in exercise detail (AC4). Graded on the server. `segmentText`/`ttsText`/`audioText` contain spoken text by design (m1) |
| userId sourcing | From the JWT `sub` only. A body `userId` is ignored (AC2 spoof test). Every user collection doc has `userId` |
| JWT secret default | `JwtService` logs a WARN when `JWT_SECRET` is unset and when it's < 32 bytes (`security/JwtService.java:132-146`). Not triggered here because the env var was set |
| CORS | Allow-list `http://localhost:5173`; other origins get 403 on preflight; no credentials |
| Writing size limit | 2,000 chars enforced (2001 → 400). Oversized JSON bodies rejected |
| API key never logged | `ClaudeClient` logs only the model and the HTTP status / exception class. `AppProperties.Ai.toString()` is overridden. Key sent only as the `x-api-key` header |
| Passwords | BCrypt (`$2a$`, strength 10) |
| Rate limit | `/auth/login` 10/min/IP → 429 |

## Prioritised fix list

1. **M1** (`content-agent`): fix the 23 dictation prompts/accepted answers and add a validator rule.
2. **M2** (`frontend-agent`): replace `text-ink-3` on text with `text-ink-3-text`; fix primary-button contrast.
3. **M3** (`backend-agent`, spec 06 first): add a variety rule to the writing rubric.
4. m6, m7, m8 (`backend-agent`): input validation and activity-row cleanup.
5. m12, m13, m5, m14 (`frontend-agent`): a11y label/heading fixes, the landing card label, viewport screenshots.
6. m1, m2, m10 (spec owners): document the dictation trade-off, add `Word.forms`, decide on the timezone-hop policy.
7. m3, m4 (`content-agent`): POS balance and one example sentence (next content version).
8. m9, m11 (`backend-agent`): seed-before-serve; optional answer binding.
