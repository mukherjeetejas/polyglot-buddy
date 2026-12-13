# Wortweg content plan

Map of the 100-day track. While authoring, this file was generated from batch part files in `content/_parts/`.
Those parts were merged into `content/seed/` and then deleted. This file is kept as the reference map.
The seed JSON files are now the single source of truth; edit them directly and run `npm run validate`.

**Status: COMPLETE.** All 16 seed files and the manifest exist. `npm run validate` reports 0 errors and 0 warnings.
The proofreading pass is done (see `PROOFREAD_LOG.md`). Nothing remains.

## Progress

| Item | Done | Target |
|---|---|---|
| words/easy.json | 100 | 100 |
| words/medium.json | 150 | 150 |
| words/hard.json | 200 | 200 |
| exercises/reading-easy.json | 20 | 20 |
| exercises/reading-medium.json | 20 | 20 |
| exercises/reading-hard.json | 20 | 20 |
| exercises/listening-easy.json | 20 | 20 |
| exercises/listening-medium.json | 20 | 20 |
| exercises/listening-hard.json | 20 | 20 |
| exercises/writing-easy.json | 20 | 20 |
| exercises/writing-medium.json | 20 | 20 |
| exercises/writing-hard.json | 20 | 20 |
| lessons (days) | 100 | 100 |
| manifest.json | yes | yes |

Authoring order: words → lessons → reading → listening → writing per level, then lessons 91–100, manifest, proofreading.

## Conventions

- Word IDs follow the order of introduction: day 1 introduces `w-easy-001..004`, and so on.
- Exercise `wordIds` = track vocabulary that occurs in the exercise text and was introduced on or before the day the exercise is used (function words only on their own day), plus the writing task's required words.
- MCQ correct answers are placed with a shuffled, balanced rotation per file (answer-index spread).
- Exercise rotation per 30-day block (k = day in block): k%3==1 → READING+LISTENING, k%3==2 → WRITING+READING, k%3==0 → LISTENING+WRITING.

## Days 1–90

| Day | Level | Theme | Grammar | New words | Exercises | Lesson |
|---|---|---|---|---|---|---|
| 1 | EASY | greetings | Du vs. Sie; Wie heißt du? | Hallo, Tschüss, heißen, wie | rd-easy-01, ls-easy-01 | done |
| 2 | EASY | introductions | sein + personal pronouns | sein, ich, du, Name | wr-easy-01, rd-easy-02 | done |
| 3 | EASY | origin | Present tense of regular verbs; W-questions | kommen, wohnen, aus, wo | ls-easy-02, wr-easy-02 | done |
| 4 | EASY | languages | Yes/no questions (verb first) | sprechen, verstehen, Deutsch, Land | rd-easy-03, ls-easy-03 | done |
| 5 | EASY | numbers | Numbers 0–20; Wie alt bist du? | eins, zwei, zählen, Jahr | wr-easy-03, rd-easy-04 | done |
| 6 | EASY | family | haben | Familie, Mutter, Vater, haben | ls-easy-04, wr-easy-04 | done |
| 7 | EASY | family | Gender: der/die/das; mein/meine | Bruder, Schwester, Kind, mein | rd-easy-05, ls-easy-05 | done |
| 8 | EASY | food | Stem change e→i (essen → isst) | essen, trinken, Wasser, Brot | wr-easy-05, rd-easy-06 | done |
| 9 | EASY | cafe | gern + verb | Kaffee, Tee, Milch, gern | ls-easy-06, wr-easy-06 | done |
| 10 | EASY | shopping | Negation: nicht vs. kein | Apfel, kaufen, nicht, kein | rd-easy-07, ls-easy-07 | done |
| 11 | EASY | home | ein/eine; adjectives after sein | Haus, Wohnung, groß | wr-easy-07, rd-easy-08 | done |
| 12 | EASY | home | Plural forms | Zimmer, Küche, klein | ls-easy-08, wr-easy-08 | done |
| 13 | EASY | furniture | Accusative: einen/eine/ein | Tisch, Bett, Stuhl | rd-easy-09, ls-easy-09 | done |
| 14 | EASY | colors | Accusative definite article (den/die/das) | Farbe, rot, blau | wr-easy-09, rd-easy-10 | done |
| 15 | EASY | week | Word order: verb in second position | Tag, Woche, heute | ls-easy-10, wr-easy-10 | done |
| 16 | EASY | time | Telling the time; um ... Uhr | Uhr, Zeit, spät | rd-easy-11, ls-easy-11 | done |
| 17 | EASY | routine | Stem change a→ä; am Morgen/am Abend | Morgen, Abend, schlafen | wr-easy-11, rd-easy-12 | done |
| 18 | EASY | activities | Verbs with -t/-d stems (arbeitest, arbeitet) | machen, gehen, arbeiten | ls-easy-12, wr-easy-12 | done |
| 19 | EASY | body | Possessive articles mein/dein/sein/ihr | Kopf, Hand, Auge | rd-easy-13, ls-easy-13 | done |
| 20 | EASY | weather | Impersonal es (es ist kalt, es regnet) | Wetter, Sonne, kalt | wr-easy-13, rd-easy-14 | done |
| 21 | EASY | seasons | im Sommer / im Winter; seasons and months | warm, regnen, Sommer | ls-easy-14, wr-easy-14 | done |
| 22 | EASY | questions | W-questions overview | wer, was, fragen | rd-easy-15, ls-easy-15 | done |
| 23 | EASY | prepositions | für + accusative, mit + dative (as chunks), in | in, mit, für | wr-easy-15, rd-easy-16 | done |
| 24 | EASY | describing | sehr / zu / nicht so + adjective | gut, schön, müde | ls-easy-16, wr-easy-16 | done |
| 25 | EASY | friends | Feminine -in nouns (Freund → Freundin) | Freund, Buch, spielen | rd-easy-17, ls-easy-17 | done |
| 26 | EASY | hobbies | Stem change e→ie (lesen → liest) | Musik, lesen, hören | wr-easy-17, rd-easy-18 | done |
| 27 | EASY | breakfast | Food without article; zum Frühstück | Frühstück, kochen, lecker | ls-easy-18, wr-easy-18 | done |
| 28 | EASY | restaurant | möchte + infinitive at the end | möchten, bezahlen, teuer | rd-easy-19, ls-easy-19 | done |
| 29 | EASY | school | dein vs. Ihr (informal/formal your) | Schule, lernen, neu | wr-easy-19, rd-easy-20 | done |
| 30 | EASY | town | fahren (a→ä); mit dem Auto/Bus | Auto, Stadt, fahren | ls-easy-20, wr-easy-20 | done |
| 31 | MEDIUM | city | Imperative (Sie/du) for directions | Bahnhof, Straße, Supermarkt, links, rechts | rd-medium-01, ls-medium-01 | done |
| 32 | MEDIUM | transport | mit + dative | Bus, Zug, Fahrrad, Haltestelle, Fahrkarte | wr-medium-01, rd-medium-02 | done |
| 33 | MEDIUM | transport | Separable verbs | Verspätung, abfahren, ankommen, umsteigen, pünktlich | ls-medium-02, wr-medium-02 | done |
| 34 | MEDIUM | daily routine | Separable verbs with modal verbs and times | aufstehen, anrufen, einkaufen, fernsehen, früh | rd-medium-03, ls-medium-03 | done |
| 35 | MEDIUM | rules & abilities | Modal verbs | können, müssen, wollen, dürfen, sollen | wr-medium-03, rd-medium-04 | done |
| 36 | MEDIUM | shopping | Comparative (billiger, teurer) | Geschäft, Preis, Geld, kosten, billig | ls-medium-04, wr-medium-04 | done |
| 37 | MEDIUM | groceries | Quantities (ein Kilo, eine Flasche) and plurals | Gemüse, Obst, Fleisch, Flasche, brauchen | rd-medium-05, ls-medium-05 | done |
| 38 | MEDIUM | clothing | Adjective endings after ein/kein (accusative) | Kleidung, Hose, Hemd, Jacke, tragen | wr-medium-05, rd-medium-06 | done |
| 39 | MEDIUM | clothing | Verbs with dative (gefallen, passen) and mir/dir | Schuh, Größe, anprobieren, passen, gefallen | ls-medium-06, wr-medium-06 | done |
| 40 | MEDIUM | health | Imperative du/ihr for advice | Arzt, Schmerz, Fieber, krank, gesund | rd-medium-07, ls-medium-07 | done |
| 41 | MEDIUM | health | Dative pronouns: Mir tut ... weh | Medikament, Rücken, Bauch, Zahn, wehtun | wr-medium-07, rd-medium-08 | done |
| 42 | MEDIUM | weekend | Perfekt with haben | Wochenende, Party, gestern, besuchen, treffen | ls-medium-08, wr-medium-08 | done |
| 43 | MEDIUM | travel | Perfekt with sein | Reise, Urlaub, Meer, reisen, fliegen | rd-medium-09, ls-medium-09 | done |
| 44 | MEDIUM | travel | Perfekt without ge- (-ieren, be-/ver-) | Hotel, Koffer, Strand, buchen, packen | wr-medium-09, rd-medium-10 | done |
| 45 | MEDIUM | work | Präteritum of sein and haben (war, hatte) | Arbeit, Beruf, Kollege, Büro, Firma | ls-medium-10, wr-medium-10 | done |
| 46 | MEDIUM | office | Time prepositions am / um / im / von ... bis | Besprechung, E-Mail, Computer, Pause, schreiben | rd-medium-11, ls-medium-11 | done |
| 47 | MEDIUM | school | Irregular past participles | Prüfung, Lehrer, Kurs, Hausaufgabe, schwierig | wr-medium-11, rd-medium-12 | done |
| 48 | MEDIUM | reasons | weil (verb last) vs. denn vs. deshalb | weil, denn, deshalb, wichtig, einfach | ls-medium-12, wr-medium-12 | done |
| 49 | MEDIUM | hobbies | gern – lieber – am liebsten | Hobby, Sport, Fußball, schwimmen, tanzen | rd-medium-13, ls-medium-13 | done |
| 50 | MEDIUM | going out | Invitations: Hast du Lust ...? Wollen wir ...? | Kino, Film, Konzert, Lust, einladen | wr-medium-13, rd-medium-14 | done |
| 51 | MEDIUM | feelings | Accusative personal pronouns (mich, dich, ihn) | Angst, glücklich, traurig, nervös, lachen | ls-medium-14, wr-medium-14 | done |
| 52 | MEDIUM | opinions | dass-clauses | dass, glauben, hoffen, wissen, sicher | rd-medium-15, ls-medium-15 | done |
| 53 | MEDIUM | nature | Two-way prepositions: Wohin? (accusative) | Wald, Berg, See, Natur, wandern | wr-medium-15, rd-medium-16 | done |
| 54 | MEDIUM | habits | wenn-clauses | wenn, bald, manchmal, oft, immer | ls-medium-16, wr-medium-16 | done |
| 55 | MEDIUM | moving house | Superlative (am hellsten, der größte) | Miete, Nachbar, Balkon, umziehen, hell | rd-medium-17, ls-medium-17 | done |
| 56 | MEDIUM | chores | man + verb | Müll, putzen, waschen, aufräumen, sauber | wr-medium-17, rd-medium-18 | done |
| 57 | MEDIUM | errands | Dative prepositions (aus, bei, mit, nach, seit, von, zu) | bei, nach, seit, von, zu | ls-medium-18, wr-medium-18 | done |
| 58 | MEDIUM | at home | Two-way prepositions: Wo? (dative); liegen/stehen | neben, hinter, zwischen, liegen, stehen | rd-medium-19, ls-medium-19 | done |
| 59 | MEDIUM | celebrations | Verbs with dative and accusative objects | Geburtstag, Geschenk, Gast, feiern, schenken | wr-medium-19, rd-medium-20 | done |
| 60 | MEDIUM | messages | Connectors und, aber, oder, sondern | Handy, Nachricht, schicken, antworten, leider | ls-medium-20, wr-medium-20 | done |
| 61 | HARD | opinions | Giving opinions: Meiner Meinung nach ..., Ich finde, dass ... | Meinung, Vorteil, Nachteil, Argument, zustimmen, überzeugen, eigentlich | rd-hard-01, ls-hard-01 | done |
| 62 | HARD | discussion | trotzdem and außerdem (adverbs in position 1) | Diskussion, Thema, diskutieren, behaupten, widersprechen, außerdem, trotzdem | wr-hard-01, rd-hard-02 | done |
| 63 | HARD | media | Präteritum of regular verbs | Zeitung, Artikel, Sendung, Werbung, Internet, informieren, veröffentlichen | ls-hard-02, wr-hard-02 | done |
| 64 | HARD | digital life | Präteritum of irregular and modal verbs | Bildschirm, Nutzer, Passwort, Gerät, herunterladen, online, aktuell | rd-hard-03, ls-hard-03 | done |
| 65 | HARD | environment | zu + infinitive (Es ist wichtig, ... zu ...) | Umwelt, Klima, Energie, Plastik, schützen, verschwenden, nachhaltig | wr-hard-03, rd-hard-04 | done |
| 66 | HARD | environment | Passive voice, present tense | Verkehr, Luft, Verpackung, trennen, sparen, vermeiden, umweltfreundlich | ls-hard-04, wr-hard-04 | done |
| 67 | HARD | wellbeing | Reflexive verbs (accusative) | Stress, sich fühlen, sich erholen, sich beeilen, sich entspannen, sich ärgern, sich verabreden | rd-hard-05, ls-hard-05 | done |
| 68 | HARD | plans & feelings | Verbs with prepositions; worauf/darauf | sich freuen auf, warten auf, sich interessieren für, denken an, sich erinnern an, träumen von, Geduld | wr-hard-05, rd-hard-06 | done |
| 69 | HARD | job search | Formal letters; sich bewerben um/bei | Bewerbung, Stelle, Lebenslauf, Erfahrung, Gehalt, Vorstellungsgespräch, sich bewerben | ls-hard-06, wr-hard-06 | done |
| 70 | HARD | workplace | Genitive (des/der) | Kunde, Vertrag, Verantwortung, Aufgabe, Team, verdienen, selbstständig | rd-hard-07, ls-hard-07 | done |
| 71 | HARD | connecting ideas | Subordinate clauses: obwohl, damit, nachdem, bevor, während, ob, falls | obwohl, damit, nachdem, bevor, während, ob, falls | wr-hard-07, rd-hard-08 | done |
| 72 | HARD | life story | als vs. wenn in the past; Präteritum narration | Kindheit, Erinnerung, Jugend, Heimat, aufwachsen, damals, als | ls-hard-08, wr-hard-08 | done |
| 73 | HARD | relationships | Plusquamperfekt | Beziehung, Partner, Hochzeit, Vertrauen, heiraten, sich verlieben, sich streiten | rd-hard-09, ls-hard-09 | done |
| 74 | HARD | conflict | Adjective endings after der/die/das | Streit, Missverständnis, Kompromiss, sich entschuldigen, verzeihen, ehrlich, enttäuscht | wr-hard-09, rd-hard-10 | done |
| 75 | HARD | bureaucracy | Passive with modal verbs (muss ausgefüllt werden) | Termin, Antrag, Anmeldung, Formular, Behörde, Unterschrift, ausfüllen | ls-hard-10, wr-hard-10 | done |
| 76 | HARD | bureaucracy | Indirect questions (Können Sie mir sagen, wo ...?) | Ausweis, Gebühr, Frist, Bescheinigung, beantragen, verlängern, zuständig | rd-hard-11, ls-hard-11 | done |
| 77 | HARD | wishes | Konjunktiv II: hätte, wäre, würde | Wunsch, Traum, Möglichkeit, werden, gewinnen, lieber, unbedingt | wr-hard-11, rd-hard-12 | done |
| 78 | HARD | advice | Konjunktiv II for advice: sollte, könnte | Ratschlag, Vorschlag, Entscheidung, empfehlen, vorschlagen, sich entscheiden, an deiner Stelle | ls-hard-12, wr-hard-12 | done |
| 79 | HARD | personality | Relative clauses (nominative/accusative) | Eigenschaft, Persönlichkeit, Charakter, zuverlässig, neugierig, geduldig, höflich | rd-hard-13, ls-hard-13 | done |
| 80 | HARD | education | Relative clauses with dative and prepositions | Ausbildung, Studium, Weiterbildung, Abschluss, Zeugnis, studieren, sich vorbereiten | wr-hard-13, rd-hard-14 | done |
| 81 | HARD | flat hunting | Comparative and superlative before nouns | Vermieter, Kaution, Anzeige, Lage, besichtigen, möbliert | ls-hard-14, wr-hard-14 | done |
| 82 | HARD | healthy living | Verbs + zu-infinitive (versuchen, aufhören, anfangen) | Gesundheit, Ernährung, Gewohnheit, sich bewegen, verzichten auf, regelmäßig | rd-hard-15, ls-hard-15 | done |
| 83 | HARD | volunteering | um ... zu vs. damit | Gesellschaft, Ehrenamt, Verein, Mitglied, sich engagieren, unterstützen | wr-hard-15, rd-hard-16 | done |
| 84 | HARD | complaints | Polite requests with Konjunktiv II (Könnten Sie ...?) | Beschwerde, Lieferung, Schaden, Ersatz, sich beschweren, reklamieren | ls-hard-16, wr-hard-16 | done |
| 85 | HARD | technology | Passive voice in the past (wurde erfunden) | Entwicklung, Erfindung, Technik, Fortschritt, entwickeln, erfinden | rd-hard-17, ls-hard-17 | done |
| 86 | HARD | culture | Two-part connectors (nicht nur ... sondern auch, sowohl ... als auch) | Ausstellung, Veranstaltung, Kultur, Eintritt, Publikum, beeindruckend | wr-hard-17, rd-hard-18 | done |
| 87 | HARD | money | Genitive prepositions wegen and trotz | Konto, Rechnung, Versicherung, überweisen, sich leisten, monatlich | ls-hard-18, wr-hard-18 | done |
| 88 | HARD | problem solving | Cause and effect: deshalb, sodass, wegen | Ursache, Folge, Ergebnis, Lösung, Ziel, erreichen | rd-hard-19, ls-hard-19 | done |
| 89 | HARD | work-life balance | je ... desto | Homeoffice, Arbeitszeit, Gleichgewicht, Überstunde, flexibel, sich konzentrieren | wr-hard-19, rd-hard-20 | done |
| 90 | HARD | future | Futur I (werden + infinitive) | Zukunft, Herausforderung, Veränderung, planen, schaffen, optimistisch | ls-hard-20, wr-hard-20 | done |

## Days 91–100

- Days 91–99: `REVIEW` (level HARD), no new words/exercises; runtime picks 25 weak words and retakes the 2 lowest exercises.
- Day 100: `FINAL` with rd-hard-19, rd-hard-20, wr-hard-19, wr-hard-20, ls-hard-19, ls-hard-20.
- Status: 10/10 written.
