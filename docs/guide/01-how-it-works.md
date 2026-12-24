# 01 · How Wortweg works: one learner's day

This page follows a learner through a normal day: sign in, do today's lesson, practise the words that are giving
them trouble, and see what unlocks tomorrow. The screenshots come from the mock demo data (user "Lena Fischer",
day 24); in the real app the numbers are your own. All images live in
[`frontend/screenshots/`](../../frontend/screenshots/).

The track is **100 days**: days 1-30 are A1, 31-60 A2, 61-90 B1, 91-99 are a personalised review and day 100 is a final test.

## 0. First visit: landing page and account

![Landing page](../../frontend/screenshots/landing-1440-light.png)

The public landing page pitches the idea and links to **Konto erstellen** (register) and **Anmelden** (log in).
Registering needs an email, a display name and a password of at least 8 characters. The browser's timezone is sent
along automatically, because "one lesson per day" is counted in *your* calendar day. You can change it later in
Settings. After registering you land on the dashboard and **day 1 is available immediately**.

## 1. The dashboard ("Heute")

![Dashboard](../../frontend/screenshots/dashboard-1440-light.png)

Everything you need today is on one screen:

- **Today's lesson card**: day number, title, objectives, which skills it trains (here Lesen and Hören), an estimate
  of the time, a mini view of the track with the little train on today's station, and the big **Lektion starten** button.
- **Streak and XP** (top right). The streak counts consecutive local days with any XP-earning activity.
- **Wortschatz** ring: how many words are Learning, Review and Mastered, how many are **due for review now**, and an
  **Üben** (practise) button.
- **Schwache Wörter** (weak words): the words you keep missing, with their last five answers as dots (newest on the left)
  and the recent accuracy. The speaker button plays the word.
- **Fähigkeiten** (skills): average scores for reading, listening, writing and vocabulary.
- **Aktivität**: a 12-week heatmap, active days, minutes and XP.

If your device has no German voice, a yellow banner explains how to install one. Text-to-speech uses whatever German
voices your browser exposes, so the quality depends on your system.

## 2. The track ("Fahrplan")

![The 100-day track](../../frontend/screenshots/track-1440-light.png)

The track is drawn as a rail line with 100 stations, coloured by level (green A1, amber A2, red B1). Station states:

| State | What you see | Can you open it? |
|---|---|---|
| Completed | Filled dot with your score | Yes, replay any time |
| Today | Red ring and the train | Yes |
| In progress | Same as today | Yes |
| Unlocks tomorrow | Dashed ring | No, until the next calendar day in your timezone |
| Locked | Empty dot | No, finish the previous day first |

On a phone the track becomes a vertical list. (Known quirk: the "today" marker can also appear on a day that is still
"unlocks tomorrow"; opening it is refused. See [known differences](known-differences.md).)

## 3. The lesson player

Press **Lektion starten**. The lesson opens in a focused view with a progress bar of five steps:
**Aufwärmen, Neue Wörter, Grammatik, Übungen, Ergebnis**. Starting a lesson does two things on the server: it
introduces the lesson's new words to you (they enter your spaced-repetition system, due immediately) and freezes
which warm-up words and exercises this run will use, so a page refresh never reshuffles your lesson.

1. **Warm-up (Aufwärmen).** Up to 12 words from earlier days that are weak or due, in the same question format as
   practice. If you have nothing due (always the case on day 1) this step is skipped automatically.
2. **New words (Neue Wörter).** One card per word: the German with its coloured article, the plural, IPA, a plain-English
   pronunciation hint, an example sentence and play buttons (normal and slow). Then a quick quiz on exactly these words.
   The quiz accuracy becomes part of your lesson score.
3. **Grammar (Grammatik).** A short note in Markdown with examples, for instance "du vs. Sie" on day 1, plus a one-line
   cultural tip.
4. **Exercises (Übungen).** Two graded exercises chosen by the lesson (rotating reading, listening and writing).
   You must submit at least one attempt for each before this step can be marked done. You can retry as often as you like;
   the best score of this run counts.
5. **Summary (Ergebnis).**

![Lesson summary](../../frontend/screenshots/lesson-summary-1440-light.png)

The summary shows the lesson score (the average of your quiz accuracy and each exercise's best score), XP earned, your
streak, and "Tag 2 unlocks tomorrow". Completing a lesson again later (replay) never lowers your score and earns no extra XP.

## 4. Practising words ("Üben")

![Vocabulary practice](../../frontend/screenshots/practice-1440-light.png)

Open **Üben** any time. The server builds a session of 20 words from three sources: **weak** words (at least 30% of the
session when you have that many), words that are **due**, and words you met in the last three days. The header says
how it was composed ("4 weak · 16 due · 0 recent"). Tabs let you switch to **Schwach** (weak only) or **Fällig** (due only).

Each item uses one of four modes, depending on how well you know the word:

| Mode | You see | You do |
|---|---|---|
| Choose the English (`DE_TO_EN_CHOICE`) | German word | Pick one of 4 translations |
| Type the German (`EN_TO_DE_TYPE`) | English meaning | Type it; nouns need the article ("der Name") |
| Listen and type (`LISTEN_TYPE`) | A play button (screenshot above) | Type what you hear |
| Article (`ARTICLE`) | A noun | Pick der, die or das |

After each answer you get immediate feedback: correct, **almost** (right word, but an umlaut was typed as `ae`/`oe`/`ue` or
there is one typo) or wrong, plus the right answer and a note such as "Article: der". The check happens on the server;
the browser never knows the answer in advance. Handy helpers are on the card: buttons for ä ö ü ß, and keyboard shortcuts
listed under it (Enter to submit, 1-4 to choose, Space to replay audio).

At the end you see accuracy, words promoted and words that newly became weak. Why a word is "weak" and how the boxes
work is explained with numbers in [04 Learning engine](04-learning-engine.md).

## 5. Reading, listening and writing exercises

The **Übungen** tab is a library of 180 exercises with tabs for reading, writing and listening and a level filter. Each
card shows your best score.

![Reading exercise](../../frontend/screenshots/reading-1440-light.png)

- **Reading.** A German passage in a serif font. Words that are in the word list are underlined; tap one for a popover
  with translation, IPA and a play button. Then 5 to 8 multiple-choice or true/false questions.
  The English translation of the passage and the explanations appear only after you submit.
- **Listening.** The text is spoken by your browser (play, slow, replay) and **not shown** until you submit. Items are
  dictation (type a sentence) and multiple choice. Dictation is graded by word similarity, so a small slip costs a little
  instead of everything.
- **Writing.** An English prompt, required German words and a word range. You write German; a rule-based rubric scores
  length, required words, sentences, "is it German?" and capitalised nouns, and shows each criterion with a comment. With an
  `ANTHROPIC_API_KEY` configured, the feedback also contains corrections with explanations. A model answer is shown after you submit.

A score of **70 or more passes**. The first pass earns a bonus of 5 XP. Every submission is stored as an attempt, so the
exercise page shows your recent scores next to the best one.

## 6. Words, progress and settings

- **Wörter** (words): browse all 450 words, filter by level, theme, part of speech and your status, search in German or
  English, open a word page (with your last five answers and an optional "Say it" microphone check where the browser
  supports speech recognition) and **learn words early** if you want to get ahead.
- **Fortschritt** (progress): accuracy over time, words learned over time, score history per skill, track completion and
  your best and worst exercises.
- **Einstellungen** (settings): theme (light, dark, system), speech rate, preferred German voice, reminder time (only stored,
  no notifications are sent), and timezone.

## 7. Days 91 to 100

Days 91-99 are review days with no new words. When you **start** one, the server picks (and freezes) your 25 weakest
words for the warm-up and the 2 exercises you scored lowest on (filling with unattempted B1 exercises if you have not
attempted enough). Day 100 is a fixed final test of six B1 exercises. A lesson score of 70 or more passes it and opens the
certificate page; otherwise you can restart the final.

## 8. Tomorrow

Come back the next calendar day (in your timezone) and the next station opens. Words you answered wrong are due again
within minutes; words you know move out to 1, 2, 4, 8 and finally 16 days.

## Mobile

Everything works at 375px wide. The sidebar becomes a bottom tab bar and the track becomes a vertical list.

| Dashboard (390px, light) | Track (390px, dark) |
|---|---|
| ![Dashboard on a phone](../../frontend/screenshots/dashboard-390-light.png) | ![Track on a phone, dark theme](../../frontend/screenshots/track-390-dark.png) |

Next: [02 Architecture](02-architecture.md).
