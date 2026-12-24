# 05 · Content spec (German seed data)

All content is **pre-written JSON** in `content/seed/` (no AI at runtime). It is authored
by `content-agent` and validated by `content/validate.mjs` against `content/schemas/`.
Explanations and translations are in English; the learning content is in German.

## Files & counts (exact)
| File | Items | ID pattern |
|---|---|---|
| `words/easy.json` | 100 | `w-easy-001` … `w-easy-100` |
| `words/medium.json` | 150 | `w-medium-001` … `w-medium-150` |
| `words/hard.json` | 200 | `w-hard-001` … `w-hard-200` |
| `exercises/reading-{level}.json` | 20 each | `rd-{level}-01` … `rd-{level}-20` |
| `exercises/writing-{level}.json` | 20 each | `wr-{level}-01` … `wr-{level}-20` |
| `exercises/listening-{level}.json` | 20 each | `ls-{level}-01` … `ls-{level}-20` |
| `lessons/lessons-001-030.json` etc. | 30/30/30/10 | `day-001` … `day-100` |
| `manifest.json` | — | `{version, files[], counts}` |

Each file is a JSON **array**. Content is UTF-8 with real umlauts (ä ö ü ß), never ae/oe/ue.

## Levels → CEFR → what belongs there
- **EASY (A1)**: greetings, numbers 1–20, family, food & drink, home, colors, days/time,
  body, weather, basic verbs (sein, haben, gehen, machen, kommen, heißen, wohnen,
  trinken, essen, ...), basic adjectives, question words, key prepositions.
- **MEDIUM (A2)**: city & transport, shopping, health basics, work & school, hobbies,
  travel, clothing, feelings, the perfect tense with common verbs, modal verbs,
  separable verbs (anrufen, einkaufen, aufstehen), dative prepositions, connectors (weil, dass, wenn).
- **HARD (B1)**: opinions & discussion, media, environment, jobs & applications,
  bureaucracy (Termin, Antrag, Anmeldung), relationships, abstract nouns
  (Erfahrung, Entscheidung, Möglichkeit), reflexive verbs, verbs with prepositions
  (sich freuen auf, warten auf), subordinate clauses, Konjunktiv II phrases (hätte, wäre, würde).
- No duplicate lemmas across the whole word list. Prefer high-frequency words.
  Roughly 40–45% nouns, 25–30% verbs, 15–20% adjectives/adverbs, the rest phrases and function words.

## Word rules
- Nouns: `lemma` **without** the article (`Haus`), `article` set, `plural` with the article (`die Häuser`)
  or `"—"` if there's no plural.
- Verbs: infinitive lemma; put the 3rd person singular and the Perfekt in `forms` too
  (e.g. `["gehen","geht","gegangen","ging","gehe","gehst"]`). For separable verbs include the split
  forms (`"rufe ... an"` → list `"rufe"`, `"an"` is not needed; just include `"ruft an"`, `"angerufen"`).
- `ipa` in slashes, standard German pronunciation (Duden-style), with a stress mark `ˈ`.
  Mark long vowels with `ː`. Examples: Haus `/haʊ̯s/`, Mädchen `/ˈmɛːtçən/`, schön `/ʃøːn/`.
- `pronunciationHint`: short, for an English (and Indian-English) speaker, e.g.
  "ch after e/i is a soft hiss like the 'h' in 'huge'". Don't use IPA in the hint.
- `exampleDe` uses mostly words from the same or a lower level, ≤ 12 words (A1), ≤ 15 (A2), ≤ 20 (B1).
- `introducedOnDay` must match the lesson that lists the word in `newWordIds`.

## Lesson track
| Days | Level | New words per day | Exercises per day |
|---|---|---|---|
| 1–10 | EASY | 4 | 2 |
| 11–30 | EASY | 3 | 2 |
| 31–60 | MEDIUM | 5 | 2 |
| 61–80 | HARD | 7 | 2 |
| 81–90 | HARD | 6 | 2 |
| 91–99 | review (kind REVIEW, level HARD) | 0 | resolved at runtime (`review: {weakWords: 25, retakeLowestExercises: 2}`) |
| 100 | FINAL | 0 | 6 fixed: `rd-hard-19, rd-hard-20, wr-hard-19, wr-hard-20, ls-hard-19, ls-hard-20` |

Word totals: 10·4 + 20·3 = 100 ✓, 30·5 = 150 ✓, 20·7 + 10·6 = 200 ✓.

**Exercise rotation** within each level block of 30 days (k = day index within the block, 1..30):
`k mod 3 == 1 → READING + LISTENING`, `== 2 → WRITING + READING`, `== 0 → LISTENING + WRITING`.
Exercises are assigned in ascending ID order, so each exercise is used exactly once across days 1–90
(each type appears 20 times per block ✓). Day 100 re-uses six HARD ones as the final test (allowed).

Each LEARN lesson: a theme; its new words come from that theme; its exercises should use
mostly words introduced **on or before** that day (the validator warns if < 70% of an exercise's
`wordIds` have `introducedOnDay ≤ day`). Grammar notes progress logically (A1: du/Sie, sein/haben,
word order V2, articles, plural, negation nicht/kein, accusative, ...; A2: modal verbs, Perfekt,
separable verbs, dative, weil/dass; B1: Nebensätze, reflexive verbs, Präteritum, Konjunktiv II,
Passiv basics, Relativsätze). Each grammar note: 80–200 words of markdown + 2–4 examples.
`culturalTip`: one or two sentences, practical, about life in Germany/Austria/Switzerland.

## Exercise rules
**Reading**
- Passage length: A1 60–110 words, A2 110–180, B1 180–280. `passageEn` is a faithful translation.
- 5 questions (A1), 6 (A2), 8 (B1). Mix MCQ (4 options) and TRUE_FALSE (`["Richtig","Falsch"]`).
  Questions in German (simple); each has an English `explanation` that quotes the evidence.
- Spread `answerIndex` evenly; options are plausible, not trick questions.

**Listening**
- `audioText`: A1 30–60 words, A2 60–100, B1 100–150. Written to be spoken: short sentences, a dialogue
  marked with names ("Lena: ... Tom: ...") is fine but **don't** include speaker labels in what
  is read aloud. Instead use narration ("Lena fragt: ...").
- `speechRate`: A1 0.85, A2 0.95, B1 1.0.
- 4 items (A1), 5 (A2), 6 (B1); at least 2 DICTATION (each `segmentText` is a sentence that appears
  word for word in `audioText`; `acceptedAnswers[0] == segmentText`, plus variants like numerals vs words).
  If a DICTATION prompt refers to "sentence N", sentence N of `audioText` (split after `.`, `!`, `?`)
  must equal `segmentText` or end with it. If it only ends with it (e.g. quoted speech after
  "Ben sagt:"), the prompt must ask for **only** that part ("Sentence 4: write only what Ben says
  (after the colon), exactly as you hear it."). The validator enforces both.

**Writing**
- `promptEn` is concrete and personal (email to a friend, describe your flat, complain about a
  delivery, give your opinion on home office...). `minWords/maxWords`: A1 25/60, A2 50/100, B1 90/160.
  `minSentences`: 3 / 5 / 7. `requiredWordIds`: 2–3 (A1), 3–4 (A2), 4–5 (B1), all introduced
  on or before the lesson day that uses the exercise.
- `modelAnswerDe` must meet its own constraints (word count, required words, sentences).
- `rubricFocus`: 1–3 grammar points matching the lesson's grammar note.

## Quality bar
- Natural, correct, standard German (Germany). No Denglisch in examples unless it's real usage.
- Inclusive names and situations (Anna, Mehmet, Priya, Jonas, Fatima, Luca...).
- Nothing political, religious, medical-advice, or otherwise sensitive.
- After writing each file: run the validator and fix all errors. Then do a second,
  separate **proofreading pass** for German grammar (articles, cases, verb positions, umlauts).

## manifest.json
```json
{ "version": "1.0.0", "language": "de", "generatedAt": "2026-12-13",
  "files": ["words/easy.json", "..."], "counts": {"words": 450, "exercises": 180, "lessons": 100} }
```
Bump `version` (semver) whenever content changes. The backend re-seeds when the checksum changes.
