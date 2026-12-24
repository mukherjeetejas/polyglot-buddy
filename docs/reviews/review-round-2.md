# Integration review: round 2 (2026-12-14)

Reviewer: `integration-reviewer`. Environment: Windows 11, Java 21, Node 24, local MongoDB, Google Chrome (headless,
via puppeteer-core), Lighthouse 12.8.2, `ANTHROPIC_API_KEY` unset. Scope: the uncommitted fixes for the round-1
majors (CHANGELOG 1.0.3 content, 1.0.4 frontend, 1.0.5 backend), plus a full regression pass.

Isolation: the user's own servers (backend :8080 on `wortweg`, Vite :5173) were not touched, and no users were
created in `wortweg`. I ran my own backend on **:8081** (`MONGODB_URI=mongodb://localhost:27017/wortweg_review2`,
`CORS_ORIGINS=http://localhost:5174`, a review `JWT_SECRET`) and my own Vite on **:5174**
(`VITE_API_BASE_URL=http://localhost:8081/api/v1`). Both have been stopped and `wortweg_review2` was dropped.
No code was changed. `git status` shows the same 47 entries as before the review.

## Summary verdict

**All three round-1 majors are fixed end to end. No blockers and no new majors.** Ready to commit.

- **M1 fixed.** I checked all 120 dictation items with my own splitter, independent of the validator.
  97 items have sentence N equal to `segmentText`. The other 23 are a narration plus quoted speech, and every
  one of them now says "write **only** what X says (after the colon)". Through the API, the segment answer gets
  `correct 1.0` on all 23.
- **M2 fixed.** Lighthouse found **0 color-contrast failures on all 22 runs**: 8 pages plus a mid-score results
  view, light and dark, plus the dashboard and track at 375px. Accessibility scores are **96–100**, and the
  dashboard is **100** in both themes. I recomputed every new `-ink` token by hand: all are ≥ 4.55:1 on paper,
  paper-2 and card. The design still reads clearly as the Fahrplan direction.
- **M3 fixed.** Through the API: spam **30**, one short sentence **33**, English **45**, all 60 model answers
  **100**. Some other inputs still pass: a word salad scores 90 and off-topic German scores 80. That is a
  limit of any rule-based grader, so I logged it as a minor (n7).

Regression: AC1–AC8 all **PASS**. Content validate, `mvnw verify` (106 tests), frontend build, lint,
unit tests (37), `npm run e2e` (mock), and the real-backend smoke are all green.

Round-1 minors: 2 fixed (m13, m14 in effect), 1 partly fixed (m12), and 11 still open (m1–m11 except m13).
Eight new minors came out of this round (n1–n8). None of them is a regression in function. Two (n1, n3) were
there before but only show up now because this round audits more pages.

## Build and test results

| Step | Result |
|---|---|
| `content: npm install && npm run validate` | 0 errors, 0 warnings. Words 450, Exercises 180, Lessons 100. Manifest version **1.0.1** |
| `backend: mvnw.cmd -q verify` | EXIT 0. Surefire: 20 test classes, **106 tests, 0 failures, 0 errors, 0 skipped** (round 1 had 19 classes; `WritingRubricSeedTest` is new). Test log: `Model answer rubric scores: min=100 max=100 avg=100.0`, `English text score on wr-easy-01: 45`, `M3 spam score on wr-easy-01: 30` |
| `frontend: npm run build` | OK (4.6 s) |
| `frontend: npm run lint` | clean |
| `frontend: npm test` | 6 files, **37 tests** pass |
| `frontend: npm run e2e` (MSW mocks, :5180) | **1 passed** (6.5 s) |
| Real-backend smoke (`smoke.spec.ts` against :5174 → :8081, via a scratch Playwright config) | **1 passed** (4.8 s) |
| `npm ci` | **Skipped on purpose.** It deletes `node_modules` under the user's running Vite (:5173). Instead, `npm ls --depth=0` is clean (the tree matches the lockfile) |

## Majors status

### M1 · Dictation prompt vs graded segment (`content-agent`): **FIXED**

- **Static check (my own script, not `validate.mjs`).** I split `audioText` after `.!?` + whitespace and looked up
  the sentence each prompt names, across all 120 DICTATION items:
  `{total: 120, exact: 97, tail: 23, tailWithOnly: 23, mismatch: 0, noSentenceRef: 0}`.
  The 23 tail items are the round-1 set (ls-easy-03/i1, i3; ls-easy-06/i2, i3; ls-easy-07/i1; ls-easy-08/i1;
  ls-easy-09/i1; ls-easy-11/i1; ls-easy-12/i1, i3; ls-easy-15/i1; ls-easy-16/i4; ls-easy-19/i1, i3;
  ls-medium-04/i3; ls-medium-06/i2, i5; ls-medium-08/i4; ls-medium-10/i3; ls-medium-12/i1; ls-medium-15/i4;
  ls-medium-16/i1; ls-hard-02/i6). Example of the new wording: ls-easy-03/i1 is
  "Sentence 2: write only the man's question (after the colon), exactly as you hear it."
- **Through the API (all 23 items, full narrated sentence vs segment):**
  ```
  ls-easy-03/i1:  full-sentence → wrong 0;     segment → correct 1
  ls-easy-06/i2:  full-sentence → wrong 0;     segment → correct 1
  ls-easy-11/i1:  full-sentence → wrong 0;     segment → correct 1
  ls-medium-12/i1: full-sentence → wrong 0.56; segment → correct 1
  ls-hard-02/i6:  full-sentence → wrong 0.82;  segment → correct 1
  ... (23/23 segment answers correct)
  ```
  The prompt now tells the learner exactly what to type, and the player renders `it.prompt` verbatim
  (`ExercisePlayer.tsx:294`), so the instruction and the grading agree.
- Validator: the new rule in `content/validate.mjs:287-300` catches both a sentence-N mismatch and a missing
  "only". Spec 05 and the CHANGELOG were updated, and the content version was bumped to 1.0.1. The backend
  re-seeded (`Seeded content version 1.0.1`), and the ETag changed to `"1.0.1"`, so stale clients refetch
  (`If-None-Match: "1.0.0"` → 200).
- Optional follow-up (not required): a learner who ignores "only" and types the whole sentence still gets 0–0.82.
  Adding the full narrated sentence as a second `acceptedAnswers` entry would make this more forgiving.

### M2 · AA text contrast (`frontend-agent`): **FIXED**

Lighthouse 12.8.2 (accessibility only) ran against a seeded user with mid-range data: day 1 completed with score 53,
exercise scores 25–100, 4 weak words, 24 learning words. That way every score color (die/senf/tanne) shows up. The
results view was audited in snapshot mode after a real in-page submission of `rd-easy-06` with 3/5 correct. Desktop
runs were 1440×900; the mobile runs used 375×812.

| Page | Light a11y | Light contrast fails | Dark a11y | Dark contrast fails | Other failing audits |
|---|---|---|---|---|---|
| Dashboard `/app` | **100** | 0 | **100** | 0 | none |
| Dashboard 375px | **100** | 0 | **100** | 0 | none |
| Track `/app/track` | 100 | 0 | 100 | 0 | `label-content-name-mismatch` (1 node: day 100) |
| Track 375px | 100 | 0 | 100 | 0 | `label-content-name-mismatch` (100 nodes, m12) |
| Words `/app/words` | 100 | 0 | 100 | 0 | none |
| Practice `/app/practice` | 100 | 0 | 100 | 0 | `label-content-name-mismatch` (1 node, n4) |
| Reading exercise `/app/exercises/rd-easy-05` | 100 | 0 | 100 | 0 | none |
| Progress `/app/progress` | 100 | 0 | 100 | 0 | none |
| Settings `/app/settings` | 100 | 0 | 100 | 0 | none |
| Exercise library `/app/exercises` | 98 | 0 | 98 | 0 | `heading-order` (n3) |
| Results view (rd-easy-06, 60, senf ring) | 96 | 0 | 96 | 0 | `aria-prohibited-attr` (5 nodes, n2) |

**Color-contrast failures: 0 on every page in both themes** (target met; round 1 had 23 on the dashboard, 205 on track
and 150 on words). `label-content-name-mismatch` carries no weight in Lighthouse 12, which is why the track scores
100 despite it.

I also checked the tokens independently. Ratios computed from the hex values against paper / paper-2 / card:
- Light: `--ink-3-text` 5.43/4.98/6.02, `--signal-ink` 4.97/4.55/5.50, `--senf-ink` 5.14/4.71/5.69, `--die-ink`
  5.09/4.66/5.64, `--der-ink` 5.03/4.61/5.57, `--das-ink` 5.04/4.62/5.58, `--line-easy-ink` 5.06/4.63/5.60,
  `--line-medium-ink` 5.08/4.65/5.62. The button label `#FFFDF8` on `--signal-ink` is **5.50** (was 4.01 on `--signal`).
- Dark: every `-ink` token is ≥ 5.74. Dark button `#14130F` on `#FF6A4D` is 6.57.
- Lowest ratio of any text token on any surface: **4.55:1**. The CHANGELOG 1.0.4 claims are accurate.
- Code check: 89 uses of `text-ink-3-text` now. The 21 remaining bare `text-ink-3` and 8 bare `text-signal`/`text-senf`
  uses are all icons or icon buttons (Lucide icons, close buttons, lock glyphs). The 07 usage rule allows that.

### M3 · Writing rubric gaming (`backend-agent`): **FIXED** (residual gaps logged as n7)

All results below are from the API (`POST /exercises/wr-easy-01/attempts`, no AI key, `graderType: RUBRIC`). The
required words are Hallo, der Name and sein; `minWords` 25 and `minSentences` 3.

| Input | Score | Passed | Rubric (len/req/sent/german/caps) |
|---|---|---|---|
| Spam `"Hallo Name sein. "` × 10 (round 1: 100) | **30** | no | 0/30/0/0/0. Comment: "Only 1 different; repeated sentences count once" |
| Single short sentence `"Hallo, ich bin Ravi."` | **33** | no | 3/20/5/2/3 |
| Model answer | **100** | yes | 20/30/15/15/20 |
| English translation of the model answer | **45** | no | 20/10/15/0/0 |
| Bare list `"Hallo Name sein"` | 41 | no | 2/30/5/2/2 |
| 10 distinct 3-word permutations of the required words | 44 | no | 4/30/3/3/4 |
| Model answer × 3 (over maxWords, repeated) | 42 | no | 2/30/3/3/4 |
| wr-medium-01 / wr-hard-01 spam of their own required words × 12 | 30 / 30 | no | |
| **All 60 `modelAnswerDe`** | **min 100, max 100** | 60/60 | |
| Model answer tokens shuffled, no punctuation (word salad) | **90** | **yes** | 20/30/5/15/20 (see n7) |
| Model answer of a *different* exercise (wr-easy-02, off-topic) | **80** | **yes** | 20/10/15/15/20 (see n7) |
| Model answer all lower-case | 80 | yes | 20/30/15/15/0 (reasonable: only caps lost) |

Spec 06 §5 was updated before the code and logged in CHANGELOG 1.0.5, and the comments explain the reduced
credit. The specific exploit from round 1 is closed. What remains is the inherent limit of a rule-based grader (n7).

## Acceptance criteria (regression)

| AC | Result | Evidence |
|---|---|---|
| AC1 counts | **PASS** | Fresh `wortweg_review2`: `Seeded content version 1.0.1: 450 words, 180 exercises, 100 lessons`. Driver counts words 450 / exercises 180 / lessons 100. `GET /content/version` → `{"version":"1.0.1","counts":{"words":450,"exercises":180,"lessons":100}}` (once seeding finished; see m9) |
| AC2 isolation | **PASS** | Users A and B. A: 40 words introduced, 1 weak, 1 reading attempt, XP 2, theme `system`. B: changed settings (`theme: dark`) and posted `/vocab/answers` with `"userId": <A's id>` in the body → 200, and the answer was recorded on **B** (B introduced 1, weak 0, attempts 0, XP 0). A's data did not change |
| AC3 restart | **PASS** | Killed the :8081 JVM and restarted it. The log says `Content up to date (version 1.0.1)`. `content_meta.seededAt` stayed `2026-12-14T08:28:45.836Z`. Users (7) and attempts (127) survived, a pre-restart JWT still gets `GET /lessons/track` 200, and the weak list is intact |
| AC4 no answer keys | **PASS** | I fetched all 180 `GET /content/exercises/{id}` and checked both the raw text and a recursive key walk: **0 hits** for `answerIndex`, `answer`, `acceptedAnswers`, `modelAnswerDe`, `explanation`, `passageEn`. Keys present: audioText, estimatedMinutes, id, instructions, items, kind, lemma, level, listening, maxWords, minSentences, minWords, options, passageDe, prompt, promptEn, questions, reading, requiredWords, rubricFocus, segmentText, speechRate, title, topic, translation, type, wordIds, writing (same as round 1; m1 still applies) |
| AC5 weak words | **PASS** | `w-easy-008` (der Name) answered wrong 3×: answer 2 returned `becameWeak: true`. `/vocab/weak` returns it with `word.lemma = "Name"`. It appeared in **5/5** fresh `/vocab/session?size=20` calls, in typing modes only (`LISTEN_TYPE`, `EN_TO_DE_TYPE`), composition `{"due":19,"weak":1,"recent":0}`. `focus=WEAK` returns only this word |
| AC6 unlock | **PASS** | Honolulu user completed day 1 (rd-easy-01 100, ls-easy-01 100): `{"score":100,"xpEarned":50,"nextUnlocksOn":"2026-12-14"}`. Day 2 had `status:"UNLOCKS_TOMORROW", unlocksOn:"2026-12-14"`, and `POST /lessons/2/start` → 409 `LESSON_LOCKED`. After `PATCH /me/settings {timezone:"Pacific/Kiritimati"}`: day 2 became `AVAILABLE` and start → 200 `IN_PROGRESS`. `LessonUnlockIT` (MutableClock) passes |
| AC7 no API key | **PASS** | Log: `AI writing feedback disabled (no ANTHROPIC_API_KEY): writing uses the rubric grader only`. Attempt returns `graderType: RUBRIC`, no `ai` key, `aiUnavailableReason: "AI feedback is not configured on this server"`, and `reveal.modelAnswerDe` present |
| AC8 a11y ≥ 90 and 375px | **PASS** | Dashboard Lighthouse a11y **100** (light/dark, desktop and 375px); every audited page scores ≥ 96. At 375×812, all 16 routes (`/`, `/register`, `/login`, `/app`, track, words, word detail, practice, exercise library, reading/listening/writing players, progress, settings, lesson 2 player, certificate) have `scrollWidth == clientWidth == 375` and **0 console errors** |

Other checks: all 20 user endpoints return **401 `UNAUTHORIZED`** both without a token and with a garbage token.
Content GETs send `ETag: "1.0.1"` and `Cache-Control: max-age=86400, public`. `If-None-Match` gets 304, and
`/content/version` sends `no-cache`. CORS: the :5174 preflight gets 200, `http://evil.example` gets 403. A
2001-character writing answer gets 400. No `sk-ant` / `x-api-key` strings appear in the logs. Shapes of
`/stats/overview` and `/lessons/today` are unchanged. No contract mismatches.

## Round-1 minors status

| # | Finding | Status | Evidence |
|---|---|---|---|
| m1 | DICTATION `segmentText` equals the answer | **Open** | Still in the public payload; 04 §ExercisePublic (line 66–70) still lists only `audioText` as the accepted trade-off |
| m2 | Public `Word` lacks `forms` | **Open** | `/content/words` keys: id, level, theme, lemma, article, partOfSpeech, plural, translation, altTranslations, ipa, pronunciationHint, exampleDe, exampleEn, introducedOnDay |
| m3 | POS mix outside 05 | **Open** | Validator: NOUN 223 (49.6%), ADJECTIVE 44 + ADVERB 21 = 65 (14.4%) |
| m4 | "Eine gesunde Ernährung hat viel Gemüse." | **Open** | `w-hard-148` unchanged |
| m5 | Landing card "A1 · travel" for der Bahnhof | **Open** | `frontend/src/features/landing/LandingPage.tsx:245` |
| m6 | `ARTICLE` on a non-noun is graded | **Open** | `POST /vocab/answers {wordId:"w-easy-001",mode:"ARTICLE",answer:"der"}` → 200 `correct:false` |
| m7 | `/vocab/session` size not validated | **Open** | `size=0` → 200 with 1 item; `size=5000` → 200 with 40 items |
| m8 | Zero activity rows | **Open** | New user, start lesson 1 only → `/stats/activity` = `[{"date":"2026-12-14","xp":0,"answers":0,"minutes":0}]` |
| m9 | Seeding after "Started" | **Open (re-observed)** | On a fresh DB the first `GET /content/version` right after `Started WortwegApplication` returned `{"version":"0.0.0","counts":{"words":0,"exercises":0,"lessons":0}}`; `Seeded ...` was logged about 0.7 s later |
| m10 | Timezone hop unlocks the next lesson the same real day | **Open** | AC6 repro still works (Honolulu → Kiritimati) |
| m11 | Answers not bound to issued session items | **Open** | Any `mode` is accepted for any introduced word |
| m12 | Track station `label-content-name-mismatch` | **Partly fixed** | Desktop serpentine: 99/100 fixed; only day 100 remains (`aria-label="Day 100, Abschlusstest, locked"`, visible text "B1"). The mobile/vertical list (`RailTrack.tsx:315`) still fails on **all 100** buttons: the visible text is "Tag 1 … Hallo, Deutsch! … 53", but the label starts "Day 1, …" |
| m13 | Practice page `heading-order` | **Fixed** | `/app/practice` now passes `heading-order` (the same audit fails on the exercise library: n3) |
| m14 | `fullPage` screenshots of fixed chrome | **Open in code, harmless** | `frontend/e2e/screenshots.spec.ts:24` still uses `fullPage: true`. My own viewport screenshots (below) show the rail and tab bar correctly |

## New findings (round 2)

None is a blocker or a major. All are minor. Owners are named.

| # | Finding | Owner | Where / repro | Suggested fix |
|---|---|---|---|---|
| n1 | **The track draws the "today" marker on a station that is `UNLOCKS_TOMORROW`.** After day 1 is completed, day 2 shows the pulsing signal ring, a filled red dot and the train, and the label "Tag 2 HEUTE". 07 says unlocks-tomorrow is a *dashed ring*, and that is what the legend shows. The tooltip ("Unlocks Monday"), the aria-label and the dashboard copy are all correct, so only the visual is misleading: it looks playable. This is older logic (`StationNode` hides the dashed ring when `isToday`, `RailTrack.tsx:227,248`), not a regression from M2 | `frontend-agent` | Complete day 1, open `/app/track` (desktop and 390px) | When `status === 'UNLOCKS_TOMORROW'`, draw the dashed ring (optionally with the train parked beside it) and drop the pulse; use a "Morgen" chip instead of "Heute" in the vertical list |
| n2 | Results view: `aria-prohibited-attr` (5 nodes). `aria-label="correct"/"incorrect"` sits on a plain `<span>`, so screen readers may ignore it. The results view scores 96 | `frontend-agent` | `frontend/src/features/exercises/Results.tsx:56`; the same pattern is in `features/vocab/WordDetailPage.tsx:158` (history dots) | Add `role="img"` to the span, or use a visually hidden text node |
| n3 | Exercise library `heading-order`: the card titles are `<h3>` directly under the page `<h1>` (score 98) | `frontend-agent` | `frontend/src/features/exercises/ExercisesPage.tsx:113` | Make the card titles `<h2>`, or add an `<h2>` per tab/section |
| n4 | Practice: `label-content-name-mismatch` on the audio button. The aria-label is "Play der Vater" but the visible text differs | `frontend-agent` | `frontend/src/features/vocab/VocabItemCard.tsx:156` | Start the aria-label with the visible text (e.g. "Anhören: der Vater") |
| n5 | Wrong plural in the sidebar: "**1 Tage** · 185 XP" (should be "1 Tag"). The dashboard chip correctly says "1 Tag" | `frontend-agent` | `frontend/src/app/AppLayout.tsx:91` | `` `${n} ${n === 1 ? 'Tag' : 'Tage'}` `` |
| n6 | Track at 390px auto-scrolls today into view, which leaves the page header ("1 / 100 stations") half hidden under the sticky top bar. Cosmetic | `frontend-agent` | `/app/track` at 390×844 | Use `scroll-margin-top` on the today row (≈ top-bar height + 16px), or scroll only when today is below the fold |
| n7 | Residual rubric gaps after M3. These inputs still pass without the AI grader: **a word salad** (the model answer's tokens shuffled, no punctuation) → **90**, and **off-topic German** (another exercise's model answer) → **80**. Also, `reveal.modelAnswerDe` is returned on the first attempt, so a learner can submit anything, copy the model answer and score 100 on retry. This matters most for the day-100 FINAL and the certificate | `backend-agent` + spec 06 owners | `POST /exercises/wr-easy-01/attempts` with the texts in the M3 table | Document it as a known limit of RUBRIC in 06 §5. Cheap hardening: cap the sentence credit when the average sentence length is > 25 tokens, scale German-ness/caps by `found/required`, and give 0 XP / no FINAL credit when the text is ≥ 90% identical to `modelAnswerDe` after it was revealed |
| n8 | Process note: the review brief asks for `npm ci`, which isn't safe while the user's Vite dev server is running from the same `frontend/` | `integration-reviewer` / orchestrator | — | Run `npm ci` in a copy (or with the dev server stopped) in future rounds |

## Design notes (07, after the darker colors)

Viewport screenshots (not `fullPage`) of the dashboard, track, words and progress at 1440×900 and 390×844, light and dark:

- **The Fahrplan direction holds.** The paper background, Fraunces headings, serpentine rail with green → mustard →
  red line segments, train marker, small-caps English subtitles and article colors are all intact. The darker
  colors only affect *text*; rings, bars, rail lines, dots and the today marker still use the base palette, so the
  signature visuals look the same as in round 1.
- **Primary button:** `--signal-ink` `#BE3720` (e.g. "Üben" on Wörter, "Nochmal versuchen" on Results) reads as a
  slightly deeper brick red. It is still warm and on-brand, with no visual conflict against the brighter `--signal`
  used for the logo, active nav marker and today ring. Good call.
- **Score and level text:** the light-mode `--senf-ink` (`#816022`) reads as dark ochre/olive rather than
  mustard. For example, "53" under day 1 on the track, "✓ 53" in the mobile list, and the "62" reading score on the
  dashboard. It is legible and still distinct from tanne/die, but the senf identity is muted next to the bright senf
  bars beside it. Acceptable. If the designer wants more warmth, `#8A6420`-ish hues are still ≥ 4.5:1. In dark mode
  the score numbers use the bright base colors and look great.
- **Level labels** ("A1 · TAG 1" in `--line-easy-ink`, "A2 · TAG 31" in `--line-medium-ink`) stay clearly tied to
  their line colors.
- **Dark mode:** everything is cohesive, and the dark `-ink` tokens equal the base colors, so nothing changed
  visually. The dark rail lines (`#4FA796`/`#E9A23F` on `#201F1A`) are fine for decoration.
- **Mobile 390px:** the dashboard hero card stacks cleanly ("Tag 2 · Ich bin …", chips wrap, a full-width secondary
  CTA), and the bottom tab bar has 5 items with the active-state marker. The track's vertical list is clear apart
  from n1 and n6.
- **n1** is the main design inconsistency I found: the "today" styling overrides the "unlocks tomorrow" state.

## Security quick pass (spot re-check)

| Check | Result |
|---|---|
| Answer keys | None in exercise detail (AC4). Grading is server-side; `segmentText` trade-off as before (m1) |
| userId sourcing | JWT only; a body `userId` is ignored (AC2 spoof landed on the caller) |
| CORS | Allow-list honored (:5174 → 200, evil origin → 403) |
| Writing size limit | 2001 chars → 400 |
| API key never logged | No key material in the startup or request logs; AI disabled message only |
| JWT secret warning | Not triggered (I set `JWT_SECRET`); code unchanged since round 1 |

## Prioritised fix list

1. **n1** (`frontend-agent`): render UNLOCKS_TOMORROW as the dashed ring even when it is the current station. This
   is the most visible remaining inconsistency with 07 and could make users think the lesson is playable.
2. **n7** (`backend-agent`, spec 06 first): document the RUBRIC limits, and protect the day-100 FINAL from
   copying the revealed model answer and from word salad.
3. **m12 remainder, n2, n3, n4** (`frontend-agent`): small a11y label/role/heading fixes that take every audited
   page to 100.
4. **n5, m5, n6** (`frontend-agent`): microcopy and cosmetics.
5. **m6, m7, m8, m9** (`backend-agent`): input validation, activity-row filter, seed-before-serve.
6. **m1, m2, m10** (spec owners): document the dictation trade-off, add `Word.forms`, decide the timezone-hop policy.
7. **m3, m4** (`content-agent`): POS balance and one example sentence in the next content version. Optionally also
   accept the full narrated sentence for the 23 "only" dictation items.
8. **m11, m14**: optional.
