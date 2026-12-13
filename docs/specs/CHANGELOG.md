# Spec changelog

Every change to a file in `docs/specs/` gets an entry here (newest first).
Prefix changes to the API contract with `API CHANGE:`.

## 1.0.1 · 2026-12-14 (backend-agent)
- 04-api-contract.md: added "Behaviour notes" that pin down semantics the backend implements (promoted/becameWeak,
  session composition counting, pre-set lesson steps, start idempotency, error codes for steps, replay rules,
  stats defaults and series shapes). Clarifications only: no endpoint, field or type changed, so no `API CHANGE`.
- 03-data-model.md: listed extra stored fields used by the backend (lesson_progress, activity_days, user_stats,
  exercise_attempts). User data only; content collections unchanged.

## 1.0.0 · 2026-12-13
- Initial specs: product, architecture, data model, API contract, content, learning engine, design system.
