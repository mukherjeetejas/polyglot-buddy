import type { Article } from '@/types/api';

/**
 * F7 starter words: the ~25 German words a complete beginner meets on screen before
 * Day 1 can teach them. This is UI copy (it explains the app's own labels and question
 * words), not seeded learning content: it is not in content/seed, does not count toward
 * the 450 words and never touches user data. See docs/specs/01-product-spec.md F7.
 */
export interface StarterWord {
  de: string;
  article?: Article;
  en: string;
  /** Plain-English "sound it out" hint; CAPS = stressed syllable. */
  say: string;
  exampleDe: string;
  exampleEn: string;
}

export interface StarterGroup {
  id: string;
  de: string;
  en: string;
  words: StarterWord[];
}

export const STARTER_GROUPS: StarterGroup[] = [
  {
    id: 'screen',
    de: 'Auf dem Bildschirm',
    en: 'Buttons & labels',
    words: [
      { de: 'Heute', en: 'today', say: 'HOY-tuh', exampleDe: 'Heute', exampleEn: 'Your home screen: today’s stop.' },
      { de: 'Tag', article: 'der', en: 'day', say: 'tahk', exampleDe: 'Tag 1 · Hallo, Deutsch!', exampleEn: 'Day 1 · Hello, German!' },
      { de: 'Lektion', article: 'die', en: 'lesson', say: 'lek-TSYOHN', exampleDe: 'Lektion starten', exampleEn: 'Start the lesson' },
      { de: 'starten', en: 'to start', say: 'SHTAR-ten', exampleDe: 'Lektion starten', exampleEn: 'Start the lesson' },
      { de: 'weiter', en: 'next, continue', say: 'VY-ter', exampleDe: 'Weiter', exampleEn: 'Next (go on to the next step)' },
      { de: 'üben', en: 'to practise', say: 'UE-ben (ü = “ee” with rounded lips)', exampleDe: 'Üben', exampleEn: 'Practise your due words' },
      { de: 'wiederholen', en: 'to repeat, review', say: 'vee-der-HOH-len', exampleDe: 'Wiederholen', exampleEn: 'Replay a finished lesson' },
      { de: 'Übung', article: 'die', en: 'exercise', say: 'UE-bung', exampleDe: 'Übungen', exampleEn: 'Exercises (plural: -en)' },
      { de: 'Wort', article: 'das', en: 'word', say: 'vort (w sounds like v)', exampleDe: 'Wörter', exampleEn: 'Words (plural)' },
    ],
  },
  {
    id: 'skills',
    de: 'Fähigkeiten',
    en: 'The skills',
    words: [
      { de: 'lesen', en: 'to read', say: 'LAY-zen', exampleDe: 'Lesen', exampleEn: 'Reading exercise' },
      { de: 'hören', en: 'to listen, hear', say: 'HUR-en (ö = “e” with rounded lips)', exampleDe: 'Hören', exampleEn: 'Listening exercise' },
      { de: 'schreiben', en: 'to write', say: 'SHRY-ben', exampleDe: 'Schreiben', exampleEn: 'Writing exercise' },
    ],
  },
  {
    id: 'questions',
    de: 'Fragewörter',
    en: 'Question words',
    words: [
      { de: 'wer', en: 'who', say: 'vair', exampleDe: 'Wer ist auch neu?', exampleEn: 'Who is also new?' },
      { de: 'was', en: 'what', say: 'vass', exampleDe: 'Was sagt der Chef über Ewa?', exampleEn: 'What does the boss say about Ewa?' },
      { de: 'wie', en: 'how', say: 'vee', exampleDe: 'Wie heißt die Lehrerin?', exampleEn: 'What is the teacher called? (lit. “how is she called”)' },
      { de: 'wo', en: 'where', say: 'voh', exampleDe: 'Wo wohnt Mehmet jetzt?', exampleEn: 'Where does Mehmet live now?' },
      { de: 'wie viel', en: 'how much, how many', say: 'vee FEEL', exampleDe: 'Wie viel kostet alles zusammen?', exampleEn: 'How much does it all cost together?' },
    ],
  },
  {
    id: 'answers',
    de: 'Antworten',
    en: 'Answers & glue words',
    words: [
      { de: 'richtig', en: 'right, true', say: 'RIKH-tikh (kh = soft hiss)', exampleDe: 'Richtig!', exampleEn: 'Correct! (also the “True” option)' },
      { de: 'falsch', en: 'wrong, false', say: 'falsh', exampleDe: 'Richtig oder falsch?', exampleEn: 'True or false?' },
      { de: 'ja', en: 'yes', say: 'yah', exampleDe: 'Ja, richtig!', exampleEn: 'Yes, right!' },
      { de: 'nein', en: 'no', say: 'nine', exampleDe: 'Nein, falsch.', exampleEn: 'No, wrong.' },
      { de: 'ist', en: 'is', say: 'isst', exampleDe: 'Fatima ist neu im Kurs.', exampleEn: 'Fatima is new in the course.' },
      { de: 'und', en: 'and', say: 'oont', exampleDe: 'Mehmet und Priya essen um zwölf Uhr.', exampleEn: 'Mehmet and Priya eat at twelve o’clock.' },
      { de: 'nicht', en: 'not', say: 'nikht', exampleDe: 'Was gibt es im Supermarkt nicht mehr?', exampleEn: 'What is no longer available at the supermarket?' },
      { de: 'sagt', en: 'says', say: 'zahkt (s before a vowel = z)', exampleDe: 'Was sagt Ravi am Abend?', exampleEn: 'What does Ravi say in the evening?' },
    ],
  },
];

export const STARTER_WORDS: StarterWord[] = STARTER_GROUPS.flatMap((g) => g.words);

/** Text to speak: nouns with their article, so the article is heard too. */
export const spoken = (w: StarterWord) => (w.article ? `${w.article} ${w.de}` : w.de);
