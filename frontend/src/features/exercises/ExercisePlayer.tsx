import { useMemo, useRef, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { ArrowRight, Check, CornerDownLeft, Headphones, Pause, Play, RotateCcw, Snail } from 'lucide-react';
import type { Answers, AttemptResult, ExercisePublic } from '@/types/api';
import { useSubmitAttempt } from '@/api/exercises';
import { useWords } from '@/api/content';
import { useVocabProgress } from '@/api/vocab';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/Card';
import { GermanInput, GermanTextarea } from '@/components/ui/GermanInput';
import { containsWord, countSentences, countWords } from '@/lib/normalize';
import { useHotkey, useSpeaker } from '@/lib/hooks';
import { SLOW_FACTOR } from '@/lib/speech';
import { ReadingPassage } from './ReadingPassage';
import { InlineCorrections, ItemResults, ResultHeader, Reveal, WritingFeedbackView } from './Results';

export interface ExercisePlayerProps {
  exercise: ExercisePublic;
  lessonDay?: number;
  previouslyPassed?: boolean;
  /** Lesson mode: shown as a "Weiter" button after results. */
  onContinue?: (result: AttemptResult) => void;
  continueLabel?: string;
}

/** Submits an attempt and holds the result. Correctness always comes from the server. */
function useAttempt(ex: ExercisePublic, lessonDay?: number, previouslyPassed?: boolean) {
  const submit = useSubmitAttempt(ex.id);
  const started = useRef(Date.now());
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [firstPass, setFirstPass] = useState(false);
  const send = (answers: Answers) => {
    const before = !!previouslyPassed;
    submit.mutate(
      { answers, ...(lessonDay ? { lessonDay } : {}), durationSec: Math.round((Date.now() - started.current) / 1000) },
      { onSuccess: (r) => { setFirstPass(r.passed && !before); setResult(r); } },
    );
  };
  const reset = () => {
    setResult(null);
    submit.reset();
    started.current = Date.now();
  };
  return { send, result, firstPass, reset, pending: submit.isPending, error: submit.error };
}

export function ExercisePlayer(props: ExercisePlayerProps) {
  const [round, setRound] = useState(0);
  const { exercise } = props;
  const common = { ...props, onRetry: () => setRound((r) => r + 1) };
  if (exercise.reading) return <ReadingPlayer key={round} {...common} />;
  if (exercise.listening) return <ListeningPlayer key={round} {...common} />;
  if (exercise.writing) return <WritingPlayer key={round} {...common} />;
  return <p className="text-ink-2">This exercise has no content.</p>;
}

type InnerProps = ExercisePlayerProps & { onRetry: () => void };

function SubmitError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="mt-3 text-[13.5px] font-medium text-die-ink">
      {isApiError(error) ? error.message : 'Could not submit. Please try again.'}
    </p>
  );
}

function ResultActions({ result, onRetry, onContinue, continueLabel }: { result: AttemptResult; onRetry: () => void; onContinue?: (r: AttemptResult) => void; continueLabel?: string }) {
  return (
    <div className="flex flex-wrap gap-3">
      {onContinue && (
        <Button onClick={() => onContinue(result)} iconRight={<ArrowRight size={16} />} data-testid="exercise-continue">
          {continueLabel ?? 'Weiter'}
        </Button>
      )}
      <Button variant={onContinue ? 'secondary' : 'primary'} icon={<RotateCcw size={16} />} onClick={onRetry}>
        Nochmal versuchen
      </Button>
    </div>
  );
}

function ChoiceGroup({
  name,
  options,
  value,
  onChange,
  disabled,
  label,
}: {
  name: string;
  options: string[];
  value: number | undefined;
  onChange: (i: number) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={clsx('grid gap-2', options.length === 2 && 'grid-cols-2')}>
      {options.map((o, i) => {
        const checked = value === i;
        return (
          <label
            key={i}
            className={clsx(
              'flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[12px] border px-3.5 py-2 text-[15px] transition-colors duration-150',
              checked ? 'border-ink bg-paper-2 font-bold text-ink' : 'border-rule bg-card text-ink-2 hover:border-ink-3',
              disabled && 'cursor-default opacity-70',
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onChange(i)} disabled={disabled} />
            <span
              className={clsx('grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', checked ? 'border-ink bg-ink' : 'border-rule')}
              aria-hidden
            >
              {checked && <span className="h-1.5 w-1.5 rounded-full bg-paper" />}
            </span>
            <span lang="de">{o}</span>
          </label>
        );
      })}
    </div>
  );
}

function QuestionShell({ n, prompt, children }: { n: number; prompt: string; children: ReactNode }) {
  return (
    <fieldset className="border-b border-rule pb-6 last:border-0 last:pb-0">
      <legend className="mb-3 flex gap-2 text-[15.5px] font-bold text-ink">
        <span className="num text-ink-3-text">{n}.</span>
        <span lang="de">{prompt}</span>
      </legend>
      {children}
    </fieldset>
  );
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

function ReadingPlayer({ exercise, lessonDay, previouslyPassed, onContinue, continueLabel, onRetry }: InnerProps) {
  const r = exercise.reading!;
  const words = useWords();
  const progress = useVocabProgress();
  const progressMap = useMemo(() => new Map((progress.data ?? []).map((p) => [p.wordId, p])), [progress.data]);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const att = useAttempt(exercise, lessonDay, previouslyPassed);
  const complete = r.questions.every((q) => choices[q.id] !== undefined);
  const prompts = Object.fromEntries(r.questions.map((q) => [q.id, q.prompt]));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <section aria-label="Text" className="card p-6 sm:p-8 lg:sticky lg:top-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="smallcaps">Text · tap a dotted word</p>
        </div>
        <ReadingPassage text={r.passageDe} words={words.data ?? []} progress={progressMap} />
        {att.result?.reveal.passageEn && (
          <div className="mt-6">
            <Reveal label="English translation">
              <p className="text-[15px] leading-relaxed text-ink-2">{att.result.reveal.passageEn}</p>
            </Reveal>
          </div>
        )}
      </section>

      <section aria-label="Questions" className="card p-6 sm:p-8">
        {att.result ? (
          <div className="space-y-6">
            <ResultHeader result={att.result} firstPass={att.firstPass} />
            <ItemResults result={att.result} prompts={prompts} />
            <ResultActions result={att.result} onRetry={onRetry} onContinue={onContinue} continueLabel={continueLabel} />
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (complete) att.send({ kind: 'READING', choices });
            }}
          >
            <p className="smallcaps mb-5">
              Fragen · <span className="num">{Object.keys(choices).length}</span> / {r.questions.length} answered
            </p>
            <div className="space-y-6">
              {r.questions.map((q, i) => (
                <QuestionShell key={q.id} n={i + 1} prompt={q.prompt}>
                  <ChoiceGroup name={q.id} label={q.prompt} options={q.options} value={choices[q.id]} onChange={(v) => setChoices((c) => ({ ...c, [q.id]: v }))} />
                </QuestionShell>
              ))}
            </div>
            <div className="mt-7 flex items-center justify-between gap-3">
              <span className="text-[13px] text-ink-3-text">{complete ? 'Ready when you are.' : 'Answer every question to submit.'}</span>
              <Button type="submit" disabled={!complete} loading={att.pending} data-testid="exercise-submit">
                Abgeben
              </Button>
            </div>
            <SubmitError error={att.error} />
          </form>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Listening
// ---------------------------------------------------------------------------

function ListeningPlayer({ exercise, lessonDay, previouslyPassed, onContinue, continueLabel, onRetry }: InnerProps) {
  const l = exercise.listening!;
  const { say, speaking, supported } = useSpeaker();
  const [plays, setPlays] = useState(0);
  const [responses, setResponses] = useState<Record<string, string | number>>({});
  const att = useAttempt(exercise, lessonDay, previouslyPassed);
  const prompts = Object.fromEntries(l.items.map((i) => [i.id, i.prompt]));
  const complete = l.items.every((it) => {
    const v = responses[it.id];
    return it.kind === 'MCQ' ? typeof v === 'number' : typeof v === 'string' && v.trim().length > 0;
  });
  const play = (slow = false) => {
    setPlays((p) => p + 1);
    void say(l.audioText, { rate: slow ? l.speechRate * SLOW_FACTOR : l.speechRate });
  };
  useHotkey((e) => e.key === ' ' && !att.result, () => play(false));

  return (
    <div className="mx-auto max-w-[760px] space-y-6">
      <section aria-label="Recording" className="card flex flex-col items-center gap-5 p-7 text-center sm:flex-row sm:text-left">
        <button
          type="button"
          onClick={() => play(false)}
          disabled={!supported}
          aria-label={plays ? 'Replay the recording' : 'Play the recording'}
          className={clsx(
            'relative grid h-[104px] w-[104px] shrink-0 place-items-center rounded-full bg-signal-ink text-on-signal shadow-lift transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] disabled:opacity-40',
          )}
          data-testid="listening-play"
        >
          {speaking && <span className="pulse-ring absolute inset-0 rounded-full border-2 border-signal" aria-hidden />}
          {speaking ? <Pause size={38} fill="currentColor" aria-hidden /> : <Play size={40} fill="currentColor" className="ml-1" aria-hidden />}
        </button>
        <div className="flex-1">
          <p className="smallcaps">Hörtext · recording</p>
          <p className="mt-1.5 text-[15px] text-ink-2">
            {supported
              ? 'Listen as often as you need. The text stays hidden until you submit.'
              : 'Speech synthesis is not available in this browser, so the recording cannot play.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <button
              type="button"
              onClick={() => play(true)}
              disabled={!supported}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-rule bg-card px-4 text-[13px] font-bold text-ink-2 hover:border-ink-3 hover:text-ink"
              aria-label="Play the recording slowly"
            >
              <Snail size={16} aria-hidden /> Langsam · 0.75×
            </button>
            <span className="num inline-flex h-11 items-center gap-1.5 rounded-full bg-paper-2 px-4 text-[13px] font-bold text-ink-2" aria-live="polite">
              <Headphones size={15} aria-hidden /> {plays}× played
            </span>
            <span className="hidden text-[12px] text-ink-3-text sm:inline">
              <Kbd>Space</Kbd> replay
            </span>
          </div>
        </div>
      </section>

      <section aria-label="Questions" className="card p-6 sm:p-8">
        {att.result ? (
          <div className="space-y-6">
            <ResultHeader result={att.result} firstPass={att.firstPass} />
            <ItemResults result={att.result} prompts={prompts} />
            {att.result.reveal.audioText && (
              <Reveal label="Show the transcript" defaultOpen>
                <p lang="de" className="german-serif text-[18px] leading-relaxed text-ink">
                  {att.result.reveal.audioText}
                </p>
              </Reveal>
            )}
            <ResultActions result={att.result} onRetry={onRetry} onContinue={onContinue} continueLabel={continueLabel} />
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (complete) att.send({ kind: 'LISTENING', responses });
            }}
          >
            <div className="space-y-6">
              {l.items.map((it, i) => (
                <QuestionShell key={it.id} n={i + 1} prompt={it.prompt}>
                  {it.kind === 'MCQ' && it.options ? (
                    <ChoiceGroup
                      name={it.id}
                      label={it.prompt}
                      options={it.options}
                      value={typeof responses[it.id] === 'number' ? (responses[it.id] as number) : undefined}
                      onChange={(v) => setResponses((r) => ({ ...r, [it.id]: v }))}
                    />
                  ) : (
                    <div>
                      {it.segmentText && supported && (
                        <div className="mb-2.5 flex gap-2">
                          <button
                            type="button"
                            onClick={() => void say(it.segmentText!, { rate: l.speechRate })}
                            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-rule bg-card px-3.5 text-[12.5px] font-bold text-ink-2 hover:border-ink-3"
                            aria-label={`Play sentence for item ${i + 1}`}
                          >
                            <Play size={13} fill="currentColor" aria-hidden /> This sentence
                          </button>
                          <button
                            type="button"
                            onClick={() => void say(it.segmentText!, { rate: l.speechRate * SLOW_FACTOR })}
                            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-rule bg-card px-3.5 text-[12.5px] font-bold text-ink-2 hover:border-ink-3"
                            aria-label={`Play sentence for item ${i + 1} slowly`}
                          >
                            <Snail size={14} aria-hidden /> Slow
                          </button>
                        </div>
                      )}
                      <label htmlFor={`dict-${it.id}`} className="sr-only">
                        Type what you hear
                      </label>
                      <GermanInput
                        id={`dict-${it.id}`}
                        value={String(responses[it.id] ?? '')}
                        onValueChange={(v) => setResponses((r) => ({ ...r, [it.id]: v }))}
                        placeholder="Was hörst du?"
                        className="german-serif text-[17px]"
                      />
                    </div>
                  )}
                </QuestionShell>
              ))}
            </div>
            <div className="mt-7 flex items-center justify-between gap-3">
              <span className="text-[13px] text-ink-3-text">{complete ? 'Ready when you are.' : 'Answer every item to submit.'}</span>
              <Button type="submit" disabled={!complete} loading={att.pending} iconRight={<CornerDownLeft size={15} />} data-testid="exercise-submit">
                Abgeben
              </Button>
            </div>
            <SubmitError error={att.error} />
          </form>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

const MAX_CHARS = 2000;

function WritingPlayer({ exercise, lessonDay, previouslyPassed, onContinue, continueLabel, onRetry }: InnerProps) {
  const w = exercise.writing!;
  const words = useWords();
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState('');
  const att = useAttempt(exercise, lessonDay, previouslyPassed);
  const count = countWords(text);
  const sentences = countSentences(text);
  const wordById = useMemo(() => new Map((words.data ?? []).map((x) => [x.id, x])), [words.data]);
  const used = w.requiredWords.map((r) => ({ ...r, ok: containsWord(text, r.lemma, wordById.get(r.id)) }));
  const tooLong = count > w.maxWords;
  const canSubmit = count >= w.minWords && text.length <= MAX_CHARS;
  const meterMax = Math.max(w.maxWords, count);

  if (att.result) {
    const r = att.result;
    return (
      <div className="mx-auto max-w-[820px] space-y-6">
        <section className="card p-6 sm:p-8">
          <ResultHeader result={r} firstPass={att.firstPass} />
        </section>
        <section className="card p-6 sm:p-8">
          {r.writingFeedback?.ai ? (
            <WritingFeedbackView result={r} text={submitted} />
          ) : (
            <>
              <h3 className="smallcaps mb-3">Dein Text · your text</h3>
              <div className="mb-6 rounded-[14px] border border-rule bg-paper p-4">
                <InlineCorrections text={submitted} issues={[]} />
              </div>
              <WritingFeedbackView result={r} text={submitted} />
            </>
          )}
        </section>
        {r.reveal.modelAnswerDe && (
          <Reveal label="Musterlösung · model answer" defaultOpen>
            <p lang="de" className="german-serif text-[18px] leading-[1.7] text-ink">
              {r.reveal.modelAnswerDe}
            </p>
          </Reveal>
        )}
        <ResultActions result={r} onRetry={onRetry} onContinue={onContinue} continueLabel={continueLabel} />
      </div>
    );
  }

  return (
    <form
      className="mx-auto max-w-[820px] space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSubmit) return;
        setSubmitted(text);
        att.send({ kind: 'WRITING', text });
      }}
    >
      <section className="card p-6 sm:p-8">
        <p className="smallcaps">Aufgabe · task</p>
        <p className="mt-2 text-[17px] leading-relaxed text-ink">{w.promptEn}</p>
        <div className="mt-5">
          <p className="mb-2 text-[13px] font-bold text-ink-2">Use these words</p>
          <ul className="flex flex-wrap gap-2" aria-label="Required words">
            {used.map((r) => (
              <li
                key={r.id}
                className={clsx(
                  'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[14px] transition-colors duration-200',
                  r.ok ? 'border-tanne tint-tanne font-bold text-ink' : 'border-rule bg-card text-ink-2',
                )}
                aria-label={`${r.lemma} (${r.translation}): ${r.ok ? 'used' : 'not used yet'}`}
              >
                <span className={clsx('grid h-4 w-4 place-items-center rounded-full', r.ok ? 'bg-tanne text-card' : 'border-[1.5px] border-rule')} aria-hidden>
                  {r.ok && <Check size={10} strokeWidth={4} />}
                </span>
                <span lang="de">{r.lemma}</span>
                <span className="text-[12px] font-medium text-ink-3-text">{r.translation}</span>
              </li>
            ))}
          </ul>
        </div>
        {w.rubricFocus.length > 0 && (
          <p className="mt-4 text-[13px] text-ink-3-text">
            Focus: <span className="text-ink-2">{w.rubricFocus.join(' · ')}</span>
          </p>
        )}
      </section>

      <section className="card p-6 sm:p-8">
        <label htmlFor="writing" className="smallcaps mb-3 block">
          Dein Text · write in German
        </label>
        <GermanTextarea id="writing" value={text} onValueChange={(v) => setText(v.slice(0, MAX_CHARS))} placeholder="Hallo! …" aria-describedby="wcount" />
        <div id="wcount" className="mt-4" aria-live="polite">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="font-bold text-ink-2">
              <span className="num text-[18px]" style={{ color: tooLong ? 'var(--die)' : count >= w.minWords ? 'var(--tanne)' : 'var(--ink)' }}>
                {count}
              </span>{' '}
              words <span className="font-medium text-ink-3-text">· aim for {w.minWords}–{w.maxWords}</span>
            </span>
            <span className="num text-ink-3-text">
              {sentences} / {w.minSentences}+ sentences
            </span>
          </div>
          <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-paper-2" aria-hidden>
            <span
              className="absolute inset-y-0 rounded-full"
              style={{ left: `${(w.minWords / meterMax) * 100}%`, width: `${((w.maxWords - w.minWords) / meterMax) * 100}%`, background: 'color-mix(in srgb, var(--tanne) 22%, transparent)' }}
            />
            <span
              className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-200"
              style={{ width: `${Math.min(100, (count / meterMax) * 100)}%`, background: tooLong ? 'var(--die)' : count >= w.minWords ? 'var(--tanne)' : 'var(--ink-3)' }}
            />
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <span className="text-[13px] text-ink-3-text">
            {count < w.minWords ? `${w.minWords - count} more word${w.minWords - count === 1 ? '' : 's'} to go.` : tooLong ? 'A little long, but you can still submit.' : 'Looks good. Submit when ready.'}
          </span>
          <Button type="submit" disabled={!canSubmit} loading={att.pending} data-testid="exercise-submit">
            Abgeben
          </Button>
        </div>
        <SubmitError error={att.error} />
      </section>
    </form>
  );
}
