import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { ArrowRight, Check, Play, RotateCcw, X } from 'lucide-react';
import { ButtonLink, Button } from '@/components/ui/Button';
import { Card, PageHeader, SectionHeading } from '@/components/ui/Card';
import { PlayButtons, SpeakIcon } from '@/components/ui/Audio';
import { ArticleText } from '@/components/ui/German';
import { useDocumentTitle } from '@/lib/hooks';
import { useToday } from '@/api/lessons';
import { STARTER_GROUPS, STARTER_WORDS, spoken, type StarterWord } from './starterWords';

/** F7 · Erste Schritte: a two-minute on-ramp for complete beginners. */
export function StartPage() {
  useDocumentTitle('Erste Schritte');
  return (
    <div className="space-y-6">
      <PageHeader de="Erste Schritte" en="Complete beginner? Start here">
        <ButtonLink to="/app" variant="secondary" iconRight={<ArrowRight size={16} />}>
          Go to Heute
        </ButtonLink>
      </PageHeader>
      <HowItWorks />
      <section aria-labelledby="starter-words" className="space-y-4">
        <SectionHeading
          id="starter-words"
          de="25 Startwörter"
          en={`The ${STARTER_WORDS.length} words you'll see before Day 1 teaches them`}
        />
        {/* Two balanced columns: buttons + skills (12 words) | questions + answers (13 words). */}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {[STARTER_GROUPS.slice(0, 2), STARTER_GROUPS.slice(2)].map((col, ci) => (
            <div key={ci} className="space-y-6">
              {col.map((g) => (
                <Card key={g.id} className="p-5 sm:p-6">
                  <SectionHeading as="h3" de={g.de} en={g.en} />
                  <ul className="mt-4 divide-y divide-rule">
                    {g.words.map((w) => (
                      <WordRow key={w.de} word={w} />
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          ))}
        </div>
      </section>
      <QuickCheck />
    </div>
  );
}

const TLDR: { title: string; body: string }[] = [
  {
    title: 'One stop a day.',
    body: 'The Fahrplan has 100 stops (Tag 1–100). Finish today’s lesson and the next one opens tomorrow.',
  },
  {
    title: 'Each lesson is about 15 minutes.',
    body: 'Warm-up → new words → a short grammar note → two exercises → your score. Press Weiter to move on.',
  },
  {
    title: 'Questions are in German, on purpose.',
    body: 'The words below cover them. In a reading text, tap any underlined word to see what it means. The English translation appears after you submit.',
  },
  {
    title: 'Listen a lot.',
    body: 'Press ▶ to hear any word, or Slow for a slower version. Buttons under each text box type ä ö ü ß for you.',
  },
  {
    title: 'Words come back.',
    body: 'Press Üben to review words when they’re due. Words you miss go to Schwache Wörter (weak words) until you get them right.',
  },
  {
    title: '70 passes, retries are free.',
    body: 'Score 70 or more to pass an exercise. You can try again as often as you like.',
  },
];

function HowItWorks() {
  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading de="So funktioniert’s" en="How it works, in 30 seconds" />
      <ol className="mt-5 grid gap-x-8 gap-y-4 md:grid-cols-2">
        {TLDR.map((t, i) => (
          <li key={t.title} className="flex gap-3.5">
            <span
              className="num mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-signal text-[13px] font-bold text-signal-ink"
              aria-hidden
            >
              {i + 1}
            </span>
            <p className="text-[15px] leading-relaxed text-ink-2">
              <span className="font-bold text-ink">{t.title}</span> {t.body}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 border-t border-rule pt-4 text-[14px] text-ink-2">
        <span className="font-bold text-ink">Colours show a noun’s article:</span>
        <span>
          <ArticleText article="der" /> Tag
        </span>
        <span>
          <ArticleText article="die" /> Lektion
        </span>
        <span>
          <ArticleText article="das" /> Wort
        </span>
      </p>
    </Card>
  );
}

function WordRow({ word }: { word: StarterWord }) {
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span lang="de" className="text-[18px] font-bold text-ink">
            {word.article && (
              <>
                <ArticleText article={word.article} />{' '}
              </>
            )}
            {word.de}
          </span>
          <span className="text-[15px] text-ink-2">{word.en}</span>
        </p>
        <p className="mt-0.5 text-[12.5px] font-medium text-ink-3-text">
          say: <span className="font-bold">{word.say}</span>
        </p>
        <p className="mt-1.5 font-serif text-[14.5px] text-ink">
          <span lang="de">{word.exampleDe}</span>
          <span className="text-ink-3-text"> · {word.exampleEn}</span>
        </p>
      </div>
      <PlayButtons text={spoken(word)} label={word.de} size="sm" className="shrink-0 self-start" />
    </li>
  );
}

const QUIZ_LEN = 10;

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeQuiz() {
  return shuffle(STARTER_WORDS)
    .slice(0, QUIZ_LEN)
    .map((w) => {
      const distractors = shuffle(STARTER_WORDS.filter((o) => o.en !== w.en)).slice(0, 3);
      return { word: w, options: shuffle([w, ...distractors]).map((o) => o.en) };
    });
}

/** Self-check only: nothing is sent to the server, stored or scored (F7). */
function QuickCheck() {
  const [seed, setSeed] = useState(0);
  const quiz = useMemo(makeQuiz, [seed]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const today = useToday();
  const day = today.data?.station.day ?? 1;

  const restart = () => {
    setSeed((s) => s + 1);
    setI(0);
    setPicked(null);
    setRight(0);
  };

  const done = i >= quiz.length;
  const q = quiz[Math.min(i, quiz.length - 1)];
  const correct = picked !== null && picked === q.word.en;

  return (
    <Card className="p-5 sm:p-7" aria-live="polite">
      <SectionHeading
        de="Kurzer Test"
        en="Quick check · just for you, not scored"
        action={!done ? <span className="num text-[13px] font-bold text-ink-3-text">{i + 1} / {quiz.length}</span> : undefined}
      />
      {done ? (
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="num display text-[44px] text-ink">
              {right} / {quiz.length}
            </p>
            <p className="mt-1 text-[15px] text-ink-2">
              {right >= 8
                ? 'Sehr gut! You’re ready for your first lesson.'
                : 'Nearly there. Have another look at the words above, or try again.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" icon={<RotateCcw size={16} />} onClick={restart}>
              Try again
            </Button>
            <ButtonLink to={`/app/lesson/${day}`} icon={<Play size={16} fill="currentColor" />}>
              Lektion starten
            </ButtonLink>
          </div>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex items-center gap-2">
            <p lang="de" className="display text-[36px] text-ink">
              {q.word.article && (
                <>
                  <ArticleText article={q.word.article} />{' '}
                </>
              )}
              {q.word.de}
            </p>
            <SpeakIcon text={spoken(q.word)} label={q.word.de} />
          </div>
          <p className="mt-1 text-[14px] text-ink-3-text">What does it mean?</p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {q.options.map((opt) => {
              const isAnswer = opt === q.word.en;
              const state = picked === null ? 'idle' : isAnswer ? 'right' : opt === picked ? 'wrong' : 'idle';
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => {
                    setPicked(opt);
                    if (isAnswer) setRight((r) => r + 1);
                  }}
                  className={clsx(
                    'flex min-h-[52px] items-center justify-between gap-2 rounded-[12px] border px-4 text-left text-[15px] font-bold transition-colors',
                    state === 'right' && 'tint-tanne border-tanne text-ink',
                    state === 'wrong' && 'tint-die border-die text-ink',
                    state === 'idle' && 'border-rule bg-card text-ink-2 enabled:hover:border-ink-3 enabled:hover:text-ink',
                    picked !== null && state === 'idle' && 'opacity-60',
                  )}
                >
                  {opt}
                  {state === 'right' && <Check size={18} className="shrink-0 text-tanne" aria-label="correct" />}
                  {state === 'wrong' && <X size={18} className="shrink-0 text-die" aria-label="wrong" />}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div
              className={clsx(
                'mt-4 flex flex-col gap-3 rounded-[14px] px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
                correct ? 'tint-tanne' : 'tint-senf',
              )}
            >
              <p className="text-[14.5px] text-ink-2">
                <span lang="de" className="font-bold text-ink">
                  {correct ? 'Richtig!' : 'Falsch.'}
                </span>{' '}
                <span lang="de">{q.word.de}</span> = {q.word.en}.{' '}
                <span className="font-serif">
                  <span lang="de">{q.word.exampleDe}</span> · {q.word.exampleEn}
                </span>
              </p>
              <Button
                variant="ink"
                iconRight={<ArrowRight size={16} />}
                autoFocus
                onClick={() => {
                  setPicked(null);
                  setI((n) => n + 1);
                }}
              >
                Weiter
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
