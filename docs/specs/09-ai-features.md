# 09 · AI features at runtime

Wortweg works fully without AI. This spec covers the **optional** runtime Claude features, the rules every one of
them follows, and the roadmap. Phase 1 ("Why was I wrong?") is implemented; later phases are planned only.

## 1. Rules for every AI feature
1. **Optional, with a fallback.** Without `ANTHROPIC_API_KEY`, on any error, timeout, refusal, unusable reply or
   when the user's daily limit is reached, the feature returns its non-AI version. It never fails the request.
2. **Feedback, not content.** AI may explain, correct or coach. It never creates or changes seeded content at
   runtime (golden rule 3). Content changes still go through `content-agent` and the validator.
3. **After grading only.** AI sees answer keys only on the server and only for answers the server has already
   graded wrong, so nothing new is revealed (golden rule 4).
4. **No personal data in prompts.** Never send the user id, email, name or timezone. Learner text goes in the user
   message, never in the system prompt, and the prompt tells the model to treat it as data only.
5. **Cache what can be shared; budget the rest.** Results that do not depend on who asked are cached in a shared
   collection without user ids. Live calls count against a per-user daily limit (§4).
6. **Called only when the learner asks.** No AI call happens in the background of a normal request, except the
   writing feedback that already runs on submit (06 §5) and the weekly pre-warm (§3).
7. **Prompts are versioned in code.** A prompt or schema change bumps the feature's prompt version, which is part of
   the cache key.

## 2. Phase 1: "Why was I wrong?" (implemented)
After a wrong (or "almost") vocabulary answer, and for each wrong reading or listening item on the results page, the
learner can tap **Warum? · Why was I wrong?**. `POST /explain` (04, "Explanations") responds with:
- `source: "AI"`: Claude's explanation `{summary, rule, examples[{de, en}], tip}` in plain English for the item's
  CEFR level, either fresh or from the shared cache (`cached: true`).
- `source: "BASIC"`: built from content: the right answer, a rule from the checker note (article, umlaut, spelling),
  the word's example sentence and `pronunciationHint`, or a "where to look" tip for exercise items (their
  `explanation` is already shown on the results page, so it is not repeated). `aiUnavailableReason` says why.

Flow: build the subject from content and the stored attempt, never from the client's claims (the server re-checks a
vocab answer with the answer checker; an exercise item must belong to the caller's attempt and be graded wrong).
Then shared cache → AI enabled? → daily limit → one Claude call → store in the cache.

Writing attempts are excluded: they already get AI feedback on submit.

Model and call: `app.ai.explain-model` (default `claude-opus-5-6`, env `ANTHROPIC_EXPLAIN_MODEL`), structured output
with the schema above, effort `low`, `max_tokens` 4000, the client timeout of `app.ai.timeout-seconds`, 1 retry.
Prompt version `explain-v1`.

## 3. Weekly pre-warm (implemented)
`ExplanationPrewarmer` runs Mondays at 03:00 (`app.ai.prewarm-cron`). It looks at the last 28 days of reading and
listening attempts, finds wrong answers that **at least 3 different learners** gave the same way (normalized), most
common first, and generates up to `app.ai.prewarm-max-per-run` (default 40, 0 turns it off) missing explanations.
The next learner who makes that mistake gets the explanation instantly and without using their daily limit. It reads
aggregates only and does nothing without an API key.

## 4. Storage and limits
- `ai_explanations` (shared cache, no user fields): `_id` = SHA-256 of prompt version, kind, item ref, a fingerprint
  of the item's content, and the normalized answer. Also `kind`, `ref`, `answer`, `promptVersion`, `model`,
  `explanation`, `hits`, `createdAt`. A content fix changes the fingerprint, so stale explanations are not reused.
- `ai_usage` (user data): `{userId, feature, day (user's local date), count, updatedAt}`, unique
  `{userId, feature, day}`. `app.ai.explain-daily-limit` defaults to 30 calls per user per day. Cache hits are free.
  `remainingToday` is returned so the UI can say how many are left.

## 5. Cost
At about 1.5k input and 0.5k output tokens per explanation, one fresh explanation costs about one US cent on the
default model. Because the cache is shared, the cost grows with the number of distinct mistakes, not with the number
of learners. To spend less, set `ANTHROPIC_EXPLAIN_MODEL=claude-haiku-5-5`.

## 6. Roadmap (not implemented)
| Phase | Feature | When it calls Claude | Fallback |
|---|---|---|---|
| 2 | Writing tutor v2: retry with hints, compare drafts | on submit and resubmit | rubric |
| 2 | Conversation partner: role-play on the day's theme with known words | each chat turn (streaming, turn cap) | hidden |
| 2 | Prompt-eval agent: weekly LLM-judged regression set for every prompt | offline | — |
| 3 | Study coach: daily plan from stats and weak words (read-only tools scoped to the JWT user) | once a day or on demand | today's lesson + weak words |
| 3 | Mistake-pattern miner: extends spec 08 with AI issue categories, proposes grammar notes via PR | offline, weekly | — |
| 3 | German proofreader agent on content PRs | on PR | — |
| 3 | Pronunciation feedback from the "Say it" transcript | after a mismatch, cached | match / no match |

Every phase gets its own section here before it is built.
