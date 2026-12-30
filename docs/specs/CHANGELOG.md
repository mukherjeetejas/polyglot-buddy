# Spec changelog

Every change to a file in `docs/specs/` gets an entry here (newest first).
Prefix changes to the API contract with `API CHANGE:`.

## 1.0.8 · 2026-12-31
- New 09-ai-features.md: rules for optional runtime AI (fallback always, feedback not content, after grading
  only, no personal data, shared cache + per-user daily limit) and a phased roadmap. Phase 1 implemented:
  "Why was I wrong?" plus a weekly cache pre-warm from common wrong answers.
- API CHANGE: 04-api-contract.md: new `POST /explain` (`ExplainRequest` → `ExplainResult`). Additive.
- 03-data-model.md: new `ai_explanations` (shared cache, no user fields) and `ai_usage` (per user and day).
- CLAUDE.md golden rule 3 clarified: no runtime AI for *content*; optional AI *feedback* is allowed under spec 09.
- Backend now calls Claude through the official Java SDK (`com.anthropic:anthropic-java`) instead of raw HTTP;
  the writing feedback behaviour (06 §5) is unchanged.

## 1.0.7 · 2026-12-30
- New 08-content-quality.md: weekly agent loop that flags suspect content from first-attempt answer statistics
  (8 signals with sample-size gates), keeps a decision memory in `tools/content-quality/reviewed.json`, applies
  fixes through `content-agent` behind `validate.mjs`, and opens a PR. Aggregates only; no user data in output.
  CLAUDE.md: ownership and spec index updated. No API change; reads MongoDB read-only.

## 1.0.6 · 2026-12-24
- 01-product-spec.md: new feature F7 "Beginner start" (`/app/start`): a TL;DR of how the app works, 25 starter
  words with audio, and an ungraded quick check. The starter words are frontend UI copy, not seeded content,
  so content counts (AC1) and user data are unchanged.
- 07-design-system.md: key screen 10 (Erste Schritte) and the dashboard beginner banner. No API change.

## 1.0.5 · 2026-12-14 (backend-agent)
- 06-learning-engine.md §5: added a variety and coverage rule to the writing rubric (review round 1, M3:
  "Hallo Name sein." × 10 scored 100). `tokenVariety` ramps the type-token ratio from 0 at ≤ 0.2 to 1 at ≥ 0.5;
  `variety = min(tokenVariety, distinct sentences / sentences)`; `coverage = min(1, words / minWords)`.
  Length × `variety`; sentences count only distinct ones, × `tokenVariety`; German-ness and capitalisation
  × min(`coverage`, `variety`); each required word counts once. The spam now scores 30, all 60 model answers
  still score 100. Criteria keys, maxima and the response shape are unchanged. No API change.

## 1.0.4 · 2026-12-14 (frontend-agent)
- 07-design-system.md: AA contrast fix (review round 1, M2). `--ink-3-text` darkened #6F695E → #67615A (was 4.43:1
  on `--paper-2`, now 4.98:1). New token `--signal-ink` (#BE3720 light, #FF6A4D dark) for primary button fills
  and small signal-colored text (white on `--signal` was 4.01:1, now 5.50:1). Added the usage rule: `--ink-3` /
  `--signal` for icons, borders and decoration only. Base palette unchanged. No API change.
- Same fix, extended to status/article/level text colors that failed AA in light mode: new text-safe tokens
  `--senf-ink` #816022 (`--senf` was 1.71–2.06:1), `--die-ink` #B93737 (`--die` 4.21:1 on `--paper-2`),
  `--der-ink` #2A69AB (4.41:1), `--das-ink` #29744E (3.70:1), `--line-easy-ink` #2B7263 (4.00:1),
  `--line-medium-ink` #8F5B14 (2.25:1). All now ≥ 4.6:1 on paper, paper-2, card and their tints. In dark mode
  they equal the base colors, which already pass. Score numbers use the `-ink` colors; rings and bars keep
  the base colors.

## 1.0.3 · 2026-12-14 (content-agent)
- 05-content-spec.md: added the DICTATION prompt/segment rule (review round 1, M1): a prompt that names
  "sentence N" must match sentence N of `audioText`, or ask for "only" its tail when `segmentText` is quoted
  speech. Enforced by `content/validate.mjs`. Content version bumped to 1.0.1 (23 prompts reworded). No API change.

## 1.0.2 · 2026-12-14 (frontend-agent)
- 07-design-system.md: added dark-mode overrides for the article and line colors (the light values fail AA as text
  on dark cards) and listed the derived helper tokens the frontend uses (`--on-signal`, `--ink-3-text`,
  `--shadow-lift`, `--grain`). Light-mode values are unchanged. No API change.

## 1.0.1 · 2026-12-14 (backend-agent)
- 04-api-contract.md: added "Behaviour notes" that pin down semantics the backend implements (promoted/becameWeak,
  session composition counting, pre-set lesson steps, start idempotency, error codes for steps, replay rules,
  stats defaults and series shapes). Clarifications only: no endpoint, field or type changed, so no `API CHANGE`.
- 03-data-model.md: listed extra stored fields used by the backend (lesson_progress, activity_days, user_stats,
  exercise_attempts). User data only; content collections unchanged.

## 1.0.0 · 2026-12-13
- Initial specs: product, architecture, data model, API contract, content, learning engine, design system.
