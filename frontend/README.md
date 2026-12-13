# Wortweg · frontend

React 18 + TypeScript (strict) + Vite web app for Wortweg, the 100-day German track.
It implements `docs/specs/04-api-contract.md` (the binding API) and `docs/specs/07-design-system.md` ("Fahrplan").

## Setup

```bash
cd frontend
npm install
npx playwright install chromium   # only needed for the e2e / screenshot specs
```

### Environment

| Variable | Default | Meaning |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080/api/v1` | Base URL of the Spring Boot API |
| `VITE_USE_MOCKS` | `false` | `true` intercepts every API call with the in-browser MSW mock backend |

Copy `.env.example` to `.env` to override. `.env.mock` (committed, no secrets) is used by `--mode mock`.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:5173 against the real backend |
| `npm run dev:mock` | Dev server with MSW mocks (no backend needed) |
| `npm run build` | Typecheck (`tsc -b`) + production build into `dist/` |
| `npm run lint` | ESLint + typescript-eslint |
| `npm test` | Vitest unit/component tests |
| `npm run e2e` | Playwright smoke test against the **mocks** (starts its own server on :5180) |
| `npm run e2e:real` | The same smoke test against the **real backend** (starts Vite on :5173; the API must be running) |
| `npm run screenshots` | Design-review screenshots (mocks) into `screenshots/`: landing, dashboard, track, practice, reading, lesson summary · 1440px and 390px · light and dark |

The smoke test: register, dashboard, start day 1, finish the new-word quiz, reach the grammar step.

### Against the real backend

```bash
# terminal 1 (repo root): MongoDB running locally, then
cd backend && mvnw.cmd spring-boot:run      # ./mvnw on macOS/Linux, port 8080
# terminal 2
cd frontend && npm run dev                   # http://localhost:5173 (allowed by the backend's CORS)
# or run the smoke test against it
cd frontend && npm run e2e:real
```

## Mocks (`src/mocks/`)

Enabled with `VITE_USE_MOCKS=true` (`npm run dev:mock`). MSW intercepts `VITE_API_BASE_URL/**` in the browser and
implements every endpoint in the contract, including the error format, using a small fixture set taken from the real
seed: **10 words, 3 exercises (reading, listening, writing), 5 full lessons**, plus the 100 real station titles for the
track. `engine.ts` is a compact version of `06-learning-engine.md` (answer checking, Leitner boxes, weak words, graders,
unlock policy), so the UI behaves realistically. Mock state is stored in `localStorage` (`wortweg.mockdb.v1`).

- Demo account: **demo@wortweg.app / wortweg123**, a learner on day 24 with a streak, history and weak words.
- Reset: run `wortwegMock.reset()` in the browser console.
- Writing gets a fake "AI" review (capitalisation issues) so the inline-corrections UI can be exercised.

## Architecture

```
src/
  api/          client.ts (fetch wrapper, JWT, ApiError, 401 → /login), queryClient + persister, keys,
                one hook file per resource (auth, content, vocab, exercises, lessons, stats)
  app/          router (lazy routes, per-route error boundaries), providers, layout, theme sync
  components/   ui primitives (Button, Card, Sheet, Toast, GermanInput + umlaut bar, Last5Dots, ScoreRing …),
                track/ (hand-built SVG rail line)
  features/     landing, auth, dashboard, track, lesson, vocab, exercises, progress, settings, certificate
  lib/          speech.ts (TTS + "Say it"), normalize.ts (display helpers only), format, hooks, motion
  mocks/        MSW backend
  styles/       tokens.css (design tokens), globals.css
  types/api.ts  types mirrored exactly from the API contract
```

- **Caching**: content queries use `staleTime/gcTime: Infinity`, keys `['content', version, …]`, persisted to
  `localStorage`. On boot `/content/version` is fetched; a changed version drops the old `['content']` queries.
  User queries use a 30 s stale time; mutations invalidate `['vocab']`, `['exercises']`, `['lessons']`, `['stats']`.
- **Correctness always comes from the server.** The client never grades; `normalize.ts` only powers display hints
  (word counts, required-word chips, tappable reading words).
- **Speech**: `speak()` uses `speechSynthesis` with `de-DE`, the user's chosen voice or the best German voice
  (Google / Microsoft / Anna / Helena preferred). A notice appears when no German voice is installed. "Say it" uses
  `SpeechRecognition` and is hidden when unsupported.
- **Keyboard**: Enter submits/continues, 1–4 pick options, Space replays audio, Ctrl+. toggles capital umlauts,
  Esc exits a lesson (with a confirm).
- **Lesson replay**: `start` on a completed lesson returns the finished run, so the player walks the steps locally
  and calls `complete` at the end (best score kept, 0 XP), per the 04 behaviour notes.
