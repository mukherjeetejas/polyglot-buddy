# 06 · Content authoring

All German content is pre-written JSON in `content/seed/`. Nothing is generated at runtime. This page shows how the content is
laid out, how to change it safely, how re-seeding works, and what you would have to touch to add another language.

Content is owned by the `content-agent` (see [07](07-agents.md)); the rules it follows are in
[`docs/specs/05-content-spec.md`](../specs/05-content-spec.md). You can also edit the files by hand, as long as the validator passes.

## What is in `content/`

```
content/
  seed/
    manifest.json                      version, language, list of files, counts
    words/{easy,medium,hard}.json      100 / 150 / 200 words
    exercises/{reading,writing,listening}-{easy,medium,hard}.json   20 each
    lessons/lessons-001-030.json ... lessons-091-100.json            30 / 30 / 30 / 10
  schemas/                             JSON Schemas for word, exercise, lesson and manifest
  validate.mjs                         the validator (ajv + cross-reference and content rules)
  PLAN.md                              map of the 100 days
  PROOFREAD_LOG.md                     notes from the German proofreading pass
```

Current state: version **1.0.1**, 450 words, 180 exercises, 100 lessons.

| Thing | ID pattern | Example |
|---|---|---|
| Word | `w-{level}-NNN` | `w-easy-008` (der Name) |
| Reading, writing, listening exercise | `rd-`, `wr-`, `ls-` + `{level}-NN` | `wr-easy-01` |
| Lesson | `day-NNN` | `day-095` |

Document shapes are in [03 Data model](03-data-model.md). The seed key `id` becomes MongoDB's `_id`.

## The safe edit loop

```bash
# 1. edit a seed file
# 2. validate
cd content
npm install            # first time only (installs ajv)
npm run validate       # or from the repo root: node content/validate.mjs
# 3. bump "version" in content/seed/manifest.json (semver)
# 4. restart the backend: it re-seeds on startup when the files changed
```

On Windows PowerShell the same commands work (`cd content; npm install; npm run validate`).
The validator prints a per-file table, then `0 error(s), 0 warning(s)` and exits 0 when everything is fine. It exits 1 on any error. (Checked while writing
these docs: 0 errors, 0 warnings on the committed content.)

### What the validator checks

- **Schema** of every file, no BOM, valid JSON.
- **Counts and ids**: exactly 100 / 150 / 200 words, 20 exercises per type and level, 100 lessons, ids contiguous and matching the file, no duplicate lemmas.
- **Word rules**: noun lemmas capitalised, `plural` is `die ...` or `—`, IPA has a stress mark for multi-syllable words, hints contain no IPA, example length (warning).
- **Lessons**: new words per day (4, 3, 5, 7, 6 by block), two exercises per day following the fixed rotation, each exercise used exactly once on days 1-90, grammar note of 80-200 words,
  REVIEW days (91-99) have `review {weakWords: 25, retakeLowestExercises: 2}` and nothing else, day 100 has the six fixed final exercises.
- **Cross references**: every id a lesson or exercise mentions exists, and `introducedOnDay` equals the day whose lesson lists the word. A warning appears if fewer than 70% of an exercise's words were introduced by the day it is used.
- **Exercises**: reading passage length and question count per level, `["Richtig","Falsch"]` for true/false, 4 distinct options for multiple choice, listening `speechRate` per level,
  `segmentText` found verbatim in `audioText`, at least 2 dictations, no speaker labels, and the dictation prompt rule (a prompt that names "sentence N" must match that sentence, or say "only" when
  `segmentText` is just its quoted tail), writing word and sentence limits and number of required words.

Because these rules hard-code the shape of the 100-day plan, **small edits are easy; growing the content is a design change**:

| Change | Effort |
|---|---|
| Fix a typo, improve an example sentence, reword a prompt, correct an IPA or explanation | Edit, validate, bump patch version |
| Replace one word with another in the same slot (same id, same level) | Edit the word file; keep `introducedOnDay`; make sure no other lemma duplicates it |
| Rewrite an exercise | Edit in place; keep its id, type, level and the schema limits |
| Add a 101st word or a 21st exercise per type | Not just data: the validator and the spec insist on the exact counts, and every exercise must be used in the track. Update spec 05 and `CHANGELOG.md` first, then `validate.mjs` (`WORD_COUNTS`, the rotation), the lessons and the manifest counts |
| Change the lesson plan | Same: spec first, then lessons, validator and tests |

## Worked example: fix a sentence and ship it

1. Open `content/seed/words/easy.json`, find `w-easy-008`, change `exampleDe`.
2. `cd content && npm run validate`. It must end with `0 error(s)`.
3. In `content/seed/manifest.json` change `"version": "1.0.1"` to `"1.0.2"` (and `generatedAt` if you like).
4. Restart the backend. You should see `Seeded content version 1.0.2: 450 words, 180 exercises, 100 lessons`.
5. Reload the app. The browser calls `GET /content/version`, sees a new version, drops the old content queries and refetches.
6. Restart once more: `Content up to date (version 1.0.2)`, no writes.

## How re-seeding works

On every backend start, `ContentSeeder`:

1. Reads `manifest.json` from `SEED_PATH` (default `../content/seed`). If the folder or manifest is missing, startup fails with a clear message.
2. Computes a SHA-256 over the manifest bytes and, for each listed file, its relative path and bytes.
3. Compares it with `content_meta.checksum` (and checks that the three content collections have the expected counts).
4. **Equal:** logs `Content up to date (version X)` and writes nothing.
5. **Different:** parses the files, runs a consistency check (counts match the manifest, referenced ids exist, each exercise has the right payload), then **upserts** every document by `_id`,
   **deletes** content documents whose ids are no longer in the seed, writes `content_meta` and clears the Caffeine cache.
6. User collections are never read or written. The seeder refuses to write to anything but `words`, `exercises`, `lessons` and `content_meta`.

Consequences worth knowing:

- Any byte change in a listed file triggers a re-seed on the server, including whitespace. That is harmless.
- **Always bump the version when content changes.** The browser caches content by version and the ETag is the version: without a bump, the server has the new text but returning
  browsers keep serving the old copy.
- If you rename or remove an id, learner rows that point at it (progress, attempts) stay in the database but are ignored by the API. Prefer keeping ids stable.
- The seeding runs after the web server has started (observed once: a request in the first second on an empty database saw version `0.0.0`). Not an issue after the first start.

## Add a second language later

Wortweg was built for German only. The content pipeline and the engine are language-neutral in shape, but several places are German-specific. This is what you would change.
A realistic first step is **one language per deployment** (a separate seed folder and database); a single deployment serving several languages at once would additionally need a
language field on content and user progress, which does not exist today.

| Where | What is German-specific | What to do for a new language |
|---|---|---|
| `content/seed/**` and `manifest.json` (`"language": "de"`) | All words, exercises, lessons; field names such as `exampleDe`, `passageDe`, `modelAnswerDe`, `grammarNote` content; the article enum `der/die/das` in `word.schema.json` | Write new seed files (the manifest `language` is informational today). Decide whether to keep the `...De` names (simplest) or rename them across schema, backend DTOs, frontend types and mocks |
| `content/validate.mjs` | German rules: capitalised noun lemmas, `die ...` plurals, `Richtig`/`Falsch`, IPA checks, word counts per CEFR level | Adjust the rules that do not apply (e.g. noun capitalisation, articles) |
| **TTS and speech recognition language code** | `frontend/src/lib/speech.ts`: `GERMAN_LANG` (`de-DE`) is used for `SpeechSynthesisUtterance.lang` and `SpeechRecognition.lang`; `isGermanVoice` and `germanVoices` filter voices by `de` | Make the language code a setting and filter voices by it. Update the "No German voice found" banner text |
| **Umlaut folding** | `backend/.../common/GermanText.java` `foldUmlauts` (ä=ae, ö=oe, ü=ue, ß=ss) and the note "Use ä/ö/ü/ß" in `vocab/AnswerChecker.java`; also used by `ListeningGrader` and the writing rubric | Replace with the new language's leniency (e.g. strip accents for French or Spanish: é to e). Keep the function name's contract: "fold so that two spellings compare equal". Update the tests |
| Articles in answer checking | `AnswerChecker` (the `ARTICLE` mode, `der/die/das`, "Article: die" notes), `WordView`/`Word.article`, `SessionBuilder` (ARTICLE mode for nouns), article colours in the frontend (`German.tsx`, tokens `--der/--die/--das`) | Remove or generalise for languages without grammatical gender articles |
| **AI prompt** | `exercise/WritingAiGrader.systemPrompt`: "You are an encouraging German teacher...", "correctedText ... in German", the CEFR level from `Level.cefr()` | Parameterise the language name in the prompt |
| Writing rubric | `WritingRubricGrader`: an **English stopword list** (the "German" criterion checks that the text is not English) and the **capitalised nouns** criterion | New stopword list for the "is it the target language" check; drop or replace the capitalisation criterion. Keep the weights summing to 100 or update spec 06 §5 |
| Sentence splitting | Rubric splits on `. ! ?` | Fine for most languages; revisit for others |
| UI copy | German labels in the layout and pages ("Heute", "Fahrplan", "Wörter", `lang="de"` attributes), landing page text | Extract strings or replace them; set `lang` correctly for accessibility |
| Defaults | `UserTime.DEFAULT_TIMEZONE` (`Asia/Kolkata`), CEFR mapping A1/A2/B1 in `Level` | Independent of language; change if your audience differs |
| Mocks | `frontend/src/mocks/fixtures.json` and `engine.ts` (a compact German-specific copy of the engine) | Regenerate fixtures; mirror any engine changes |

Order of work that keeps the project consistent with its own rules: **spec first** (05 content spec, 06 engine, 07 copy, and `CHANGELOG.md`), then content, then backend, then frontend, then docs.

## Using the agent

`/add-content <what to add or fix>` runs the `content-agent` with the instruction to keep all counts and rules from spec 05, bump the manifest version and make the validator pass.
It then reminds you that the backend re-seeds on its next restart.

Next: [07 Agents](07-agents.md).
