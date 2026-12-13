# Proofreading log

Proofreading pass over all German strings in `content/seed/`, done after everything validated
(2026-12-13/14). I read the text as a strict German teacher and checked articles and gender,
case after prepositions, verb-second, verb-final in subordinate clauses, separable prefixes,
sein/haben in the Perfekt, capitalised nouns, ß vs. ss and idiomatic usage. I also checked
facts in the cultural tips and the factual reading texts.

## Method

1. Automated scan of every German string (word examples, passages, audio texts, dictation
   segments, questions, options, model answers, grammar examples) for typical error patterns:
   old spelling (daß, muß), ss/ß confusions (Strasse, gross, heiss, Spass ...), suspicious
   preposition + article combinations, haben/sein with motion verbs, and doubled pronouns or
   punctuation. Nothing was found.
2. Manual read-through of:
   - all 250 EASY and MEDIUM word examples, plus the 200 HARD word examples while I wrote them
   - all 60 reading passages with their questions and options
   - all 60 listening audio texts, dictation segments and questions
   - all 60 writing model answers
   - every grammar-note example and every German fragment inside the grammar-note bodies (days 1–90)
   - all German phrases quoted in the cultural tips
3. After each round of fixes I re-ran `npm run validate`.

## Changes

| Where | Before | After | Reason |
|---|---|---|---|
| words/easy.json, die Sonne | plural `die Sonnen` | `—` | The plural is technical only and not useful for learners. |
| words/medium.json, das Geld | plural `die Gelder` | `—` | *Gelder* means "funds" (specialised); learners should treat *Geld* as having no plural. |
| rd-easy-11 passage | „Ja, aber ich bin vielleicht ein bisschen spät.“ | „Ja, aber ich komme vielleicht ein bisschen zu spät.“ | Anglicism ("I'm late"): German says *zu spät kommen*. |
| rd-easy-11 question | Warum ist Kemal vielleicht spät? | Warum kommt Kemal vielleicht zu spät? | Same issue. |
| rd-medium-19 question | Wie spät kommt er ins Büro? | Mit wie viel Verspätung kommt er ins Büro? | *Wie spät* asks for the time of day, not for the delay. |
| ls-easy-11 audio | Der Bus ist oft spät. | Der Bus kommt oft zu spät. | Anglicism. |
| ls-medium-18 audio | Seit einem Monat waren meine Haare viel zu lang! | Meine Haare waren schon viel zu lang! | *seit* + Präteritum for a state that is still going on is unidiomatic. |
| wr-medium-18 model | denn seit zwei Monaten waren meine Haare zu lang | denn meine Haare waren viel zu lang | Same issue (the required word *seit* still appears later in the text). |
| ls-hard-09 audio | auf der Hochzeit von meiner Cousine Laila | auf der Hochzeit meiner Cousine Laila | At B1, use the genitive instead of colloquial *von* + dative. |
| rd-hard-08 passage | ..., falls die Leute nicht zu schnell sprechen. | ..., solange die Leute nicht zu schnell sprechen. | *falls* means "in case"; the meaning here is "provided that". |
| rd-hard-19 passage + explanation | eine Baustelle ..., wegen der die Busse einen Umweg fahren mussten | ... eine Baustelle in der Innenstadt. Wegen dieser Baustelle mussten die Busse einen Umweg fahren. | *wegen der* as a relative construction is wrong (the genitive relative pronoun would be *wegen derer*, which sounds stilted); I split it into two sentences. |
| wr-hard-02 model | Meine Lieblingssendung war ... | Meine liebste Sendung war ... | The required word *Sendung* must appear as a separate word for the grader. |
| wr-hard-07 model | Er wollte wissen, ob ich den Bericht fertig habe. | Er wollte wissen, ob ich den Bericht schon fertig hatte. | Tense agreement in a past-tense narrative. |
| wr-hard-10 model | (82 words) | Added: „Nach dem Termin wird dir eine Meldebescheinigung gegeben, die du gut aufbewahren musst.“ | Below the B1 minimum of 90 words. |
| wr-hard-16 model | Am 3. März habe ich ... | Am dritten März habe ich ... | The ordinal dot would count as a sentence end for the grader's sentence counter. |
| day-046 grammar example | Im August mache ich keine Pause, aber im September. | Im August arbeite ich, aber im September mache ich Urlaub. | *Pause* means a short break, not a holiday; the elliptical sentence was also unclear. |
| day-075 grammar example | Hier muss noch eine Unterschrift gemacht werden. | Ohne Unterschrift kann der Antrag nicht bearbeitet werden. | *eine Unterschrift machen* is unidiomatic (it should be *leisten* or *unterschreiben*). |
| ls-hard-01 dictation | Eigentlich würde er gern weniger fahren. | Ohne Auto wäre das für ihn unmöglich. | The original segment was not verbatim in the audio (the audio continues with "..., aber"). |
| day-077 cultural tip | "6 aus 49" has been drawn on television since 1955 | "6 aus 49" has existed since 1955 | Fact: the first draw was in 1955, but TV broadcasts started later. |
| rd-hard-11 passage + translation | Ab dem Ablaufdatum sollten Sie nicht länger als drei Monate warten. | Beantragen Sie den neuen Ausweis am besten sechs Wochen vor dem Ablaufdatum. | Fact: there is no legal grace period after an ID card expires. |

## Checked and left unchanged (deliberate)

- *Tschüss* (not *Tschüs*): both spellings are standard, and *tschüs* is in `forms`.
- *Mein Lieblingsfrühstück gibt es am Sonntag.* (wr-easy-18): natural German.
- *Homeoffice* (one word, capital H): Duden spelling.
- Easy listening texts introduce speech with "sagt eine Frau: ..." and so on. These are narrated
  quotes, not speaker labels, so they don't break the no-speaker-label rule for TTS.
- Times in model answers are written as *17:20 Uhr* and ordinals as words (*am dritten März*)
  so the sentence counter of the writing grader is not confused.
