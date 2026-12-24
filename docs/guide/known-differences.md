# Known differences and limitations

This guide documents what the code actually does. Where that differs from [`docs/specs/`](../specs/), or where a known issue is still open, it is listed here.
Sources: reading the code, the latest independent review ([`review-round-2.md`](../reviews/review-round-2.md), 2026-12-14), and the open items in
[`OPEN_ISSUES.md`](../specs/OPEN_ISSUES.md). Numbers like m1 or n7 are the review's finding ids. None of these are blockers; review round 2 found no blockers or majors.

## 1. Where the code differs from the specs

| # | Topic | Spec says | Code does | Impact |
|---|---|---|---|---|
| D1 | Seed skip condition | Skip when the checksum equals `content_meta.checksum` (02) | Skips only if the checksum matches **and** the three content collections have the expected document counts | Safer: an emptied collection is repaired on the next start |
| D2 | Seed checksum scope | "SHA-256 over all seed files" | Over `manifest.json` bytes plus each listed file's relative path and bytes. Bumping the manifest version therefore also changes the checksum | None; it is the reason a version bump always re-seeds |
| D3 | Swagger and health paths | Listed as `/swagger-ui.html` and `/actuator/health` | Served under the context path: `/api/v1/swagger-ui.html`, `/api/v1/v3/api-docs`, `/api/v1/actuator/health` | Documentation only |
| D4 | OpenAPI security markers | Content GETs are public | The OpenAPI document declares a global bearer requirement, and only `/auth/*` opts out. Swagger UI therefore shows a lock on `/content/**`, which is in fact public | Cosmetic in Swagger; the real security config permits `GET /content/**` |
| D5 | Practice session size | Default 20, no limit stated | Clamped to 1-50. `size=0` returns one item and `size=5000` returns every introduced word up to the cap of 50 (m7) | No validation error is returned |
| D6 | `recentAccuracy` precision | Example `0.73` | Rounded to 3 decimals in API responses (for example 0.556) | None |
| D7 | `ARTICLE` mode on a non-noun | Mode is for nouns | The API accepts it and checks the answer as typed German text, so `der` for a non-noun is marked wrong (m6) | The session builder never issues it for non-nouns; only a hand-made request does |
| D8 | Answers vs issued session | Server checks the answer | Any mode is accepted for any introduced word; answers are not bound to the items the server issued (m11) | Only matters for a user cheating their own progress |
| D9 | Test database | Testcontainers, falling back to embedded Mongo | Also honours `TEST_MONGODB_URI` first | Convenience |
| D10 | Content before seeding finishes | Seed on startup | The first request right after `Started WortwegApplication` on an **empty** database can see version `0.0.0` and zero counts; seeding finishes about a second later (m9) | Only the first start on a new database |
| D11 | Zero-activity rows | Activity rows are for active days | Starting a lesson alone creates a row with `xp 0, answers 0, minutes 0` in `/stats/activity` (m8) | A heatmap cell with no activity |
| D12 | Review reports naming | Reviewer writes `review-<date>.md` | Files are `review-round-1.md` and `review-round-2.md` | Naming only |
| D13 | Root README | `CLAUDE.md` calls it the "app section" of the README | The original README (agent setup instructions) was replaced by the app README; its content moved to [07 Agents](07-agents.md) | Documentation only |

## 2. Open issues from the specs' `OPEN_ISSUES.md`

| Item | State |
|---|---|
| Dictation `segmentText` equals the answer (m1) | Open. It is in the public payload because the browser needs it for per-item speech. The UI never renders it, but it is readable in the network tab. Treated as the same accepted trade-off as `audioText`; the spec still lists only `audioText` |
| Public `Word` has no `forms` (m2) | Open. Reading passages cannot link inflected words reliably. The UI falls back to lemma, plural and simple verb and adjective endings, and will use `forms` as soon as the server sends them. Suggested fix: add `forms: string[]` to `Word` in 04 and return it |
| Dictation prompts do not match the graded segment | **Fixed** in content 1.0.1 (verified in round 2). The checkbox in `OPEN_ISSUES.md` is still unticked until the owner ticks it |
| Text contrast below AA | **Fixed** (verified: 0 colour-contrast failures in 22 Lighthouse runs). Same note on the checkbox |
| Rubric writing grader can be gamed to 100 | **Fixed** for repetition (spam now scores 30); residual limits below. Same note on the checkbox |

## 3. Limitations of the rule-based writing grader

Without an `ANTHROPIC_API_KEY` writing is scored by a rubric that measures form: length, required words, distinct sentences, "not English" and capitalised nouns. After the round-1 fix:

| Input (exercise `wr-easy-01`) | Score |
|---|---|
| The same short sentence repeated 10 times | 30 (fails) |
| One short sentence | 33 (fails) |
| The English translation of the model answer | 45 (fails) |
| A shuffled, unpunctuated copy of the model answer (word salad) | **90 (passes)** |
| Another exercise's model answer (off-topic German) | **80 (passes)** |

- The rubric cannot judge grammar or relevance. That is what the optional AI step adds (and it is still bounded by the same rubric plus an adjustment of -20 to +10).
- The model answer is returned with the very first attempt, so a learner can copy it on the next try and score 100. This matters most for the day-100 final test and the certificate.
- Suggested hardening (not done, logged as n7): cap sentence credit for very long sentences, scale German-ness and capitalisation by the found/required ratio, and give no XP or final-test credit to text that is almost identical to the revealed model answer.

## 4. Frontend minors still open

| Id | Finding |
|---|---|
| n1 | **The track draws the "today" marker (pulsing ring and train) on a station that is "unlocks tomorrow".** For example, after finishing day 1 the track shows day 2 as today although it cannot be opened yet. The tooltip, the accessible label and the dashboard text say the right thing; starting it is refused with 409. The legend shows the dashed ring for this state, but it is hidden when the station is also "today" |
| n2 | Results view: the "correct"/"incorrect" dots have `aria-label` on a plain `span` (needs `role="img"` or hidden text). Same pattern in the word history dots |
| n3 | Exercise library: card titles are `h3` directly under the page `h1` (heading order) |
| n4 | Practice: the audio button's accessible name does not start with its visible text |
| n5 | Sidebar says "1 Tage" for a one-day streak (the dashboard chip is correct) |
| n6 | On a phone the track auto-scrolls so that its page header is partly under the sticky top bar |
| m12 | Track buttons: the accessible name ("Day 1, ...") does not start with the visible text ("Tag 1 ...") on the mobile list; one station (day 100) on the desktop track |
| m5 | The landing-page sample card is hard-coded and labels *der Bahnhof* "A1 · travel"; in the content it is `w-medium-001`, level A2, theme "city" |
| m14 | `frontend/e2e/screenshots.spec.ts` takes `fullPage` screenshots, so fixed chrome appears mid-image. You can see this in `track-1440-light.png`, where the sidebar starts halfway down |

## 5. Behaviour you may not expect

- **Timezone hop.** The "one lesson per day" rule uses the timezone in your settings. Changing it to a timezone that is already on the next calendar day unlocks the next lesson immediately
  (m10; reproduced with Honolulu to Kiritimati). The rule is not tied to real elapsed time.
- **Speech depends on the device.** Text-to-speech and speech recognition use the browser's Web Speech API. Without an installed German voice a banner is shown, and "Say it" is hidden where recognition is unsupported.
- **Reminder time is stored only.** No notifications are sent.
- **Mock data in the docs' screenshots.** `frontend/screenshots/` is generated against the in-browser mock backend (a compact re-implementation of the engine with demo data), not against the real API.
- **Content cache and versions.** Browsers key content by `contentVersion`. If you edit seed files without bumping `manifest.json`, the server re-seeds but returning browsers can keep the old text.
- **Content shape is fixed.** The validator enforces the exact counts and the day-by-day plan. See [06 Content authoring](06-content-authoring.md).
- **Content proportions.** Parts of speech are 49.6% nouns and 14.4% adjectives and adverbs versus the 40-45% and 15-20% targets in the content spec (m3), and one example sentence (`w-hard-148`,
  "Eine gesunde Ernährung hat viel Gemüse.") was flagged as awkward (m4).
- **Stale text in `backend/README.md`.** Its sample `curl` output shows content version `1.0.0`; the current content is 1.0.1. (Owned by the backend agent.)
- **The old documentation of the agent setup** (decisions table, tips) now lives in [07 Agents](07-agents.md).

## 6. What was not verified while writing these docs

- `mvnw verify` and the Playwright suites were not re-run (the maintainer's backend and dev server were running); their results are quoted from review round 2.
- `brew services`, `systemctl` and `docker compose up -d mongo` were not run. Only the Windows service check and `curl.exe` were.
- The AI writing-feedback path was not exercised (no API key was available); it is described from the code and its unit tests.
- PowerShell variants of the curl walkthrough were not run end to end.
