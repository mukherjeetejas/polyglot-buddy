import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import clsx from 'clsx';
import { ArrowRight, Check, Flame, Lightbulb, Lock, Sparkles, X } from 'lucide-react';
import { useCompleteLesson, useCompleteStep, useLessonRun, useStartLesson, useTrack } from '@/api/lessons';
import { useExercise, useLessonDetail, useWordMap } from '@/api/content';
import { useExerciseProgress } from '@/api/exercises';
import { isApiError } from '@/api/client';
import type { LessonCompletion, LessonDetail, LessonRun, LessonStep, Word } from '@/types/api';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { LevelBadge } from '@/components/ui/German';
import { PlayButtons } from '@/components/ui/Audio';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState, StationArt } from '@/components/ui/States';
import { Wordmark } from '@/components/Logo';
import { Confetti } from '@/features/exercises/Results';
import { ExercisePlayer } from '@/features/exercises/ExercisePlayer';
import { buildNewWordQuiz, buildWarmup, SessionSummary, VocabRunner, type SessionOutcome } from '@/features/vocab/session';
import { NewWordCards } from './NewWordCards';
import { formatDate, TYPE_LABEL } from '@/lib/format';
import { useCountUp, useDocumentTitle, useHotkey } from '@/lib/hooks';
import { EASE } from '@/lib/motion';

const STEPS: { key: LessonStep | 'summary'; de: string; en: string }[] = [
  { key: 'warmup', de: 'Aufwärmen', en: 'Warm-up' },
  { key: 'newWords', de: 'Neue Wörter', en: 'New words' },
  { key: 'grammar', de: 'Grammatik', en: 'Grammar' },
  { key: 'exercises', de: 'Übungen', en: 'Exercises' },
  { key: 'summary', de: 'Ergebnis', en: 'Summary' },
];
const ORDER: LessonStep[] = ['warmup', 'newWords', 'grammar', 'exercises'];

export function LessonPlayer() {
  const { day: dayParam } = useParams();
  const day = Number(dayParam);
  const navigate = useNavigate();
  const track = useTrack();
  const lesson = useLessonDetail(day);
  const station = track.data?.find((s) => s.day === day);
  const start = useStartLesson();
  const runQ = useLessonRun(day, station?.status === 'IN_PROGRESS' && !start.isPending);
  const startedRef = useRef(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [completion, setCompletion] = useState<LessonCompletion | null>(null);
  // Replaying a COMPLETED lesson: start returns the finished run, so steps are walked locally.
  const [replay, setReplay] = useState(false);
  const [replayStep, setReplayStep] = useState<LessonStep | 'complete'>('warmup');
  useDocumentTitle(lesson.data ? `Tag ${day} · ${lesson.data.title}` : `Tag ${day}`);

  // Resume an in-progress run (GET), otherwise start one (AVAILABLE, or replay of a COMPLETED lesson).
  useEffect(() => {
    if (!station || startedRef.current) return;
    if (station.status === 'AVAILABLE' || station.status === 'COMPLETED') {
      startedRef.current = true;
      if (station.status === 'COMPLETED') setReplay(true);
      start.mutate(day);
    } else if (station.status === 'IN_PROGRESS') {
      startedRef.current = true;
    }
  }, [station, day, start]);

  useHotkey((e) => e.key === 'Escape' && !completion, () => setConfirmExit(true), { allowInInputs: true });

  const run = runQ.data ?? start.data;
  const locked = station && (station.status === 'LOCKED' || station.status === 'UNLOCKS_TOMORROW');
  const error = track.error ?? lesson.error ?? (start.error as unknown) ?? runQ.error;
  const currentStep: LessonStep | 'summary' | 'complete' = completion
    ? 'summary'
    : replay
      ? replayStep
      : run
      ? (ORDER.find((s) => !run.steps[s]) ?? 'complete')
      : 'warmup';
  const stepIndex = currentStep === 'complete' ? 4 : STEPS.findIndex((s) => s.key === currentStep);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-rule bg-[color-mix(in_srgb,var(--paper)_90%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-4 px-4 sm:px-8">
          <span className="hidden sm:block">
            <Wordmark />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-ink">
              <span className="num text-ink-3-text">Tag {day}</span>
              {lesson.data && (
                <>
                  {' · '}
                  <span lang="de">{lesson.data.title}</span>
                </>
              )}
            </p>
            <StepBar index={stepIndex} done={completion !== null} skip={lesson.data?.kind !== 'LEARN' ? ['newWords'] : []} />
          </div>
          <button
            type="button"
            onClick={() => (completion ? navigate('/app') : setConfirmExit(true))}
            aria-label="Exit lesson (Esc)"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink"
          >
            <X size={20} />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
        {locked ? (
          <Locked unlocksOn={station?.unlocksOn ?? null} tomorrow={station?.status === 'UNLOCKS_TOMORROW'} />
        ) : error && !(isApiError(error) && error.status === 404 && run) ? (
          <div className="mx-auto max-w-[640px]">
            <ErrorState error={error} onRetry={() => window.location.reload()} />
          </div>
        ) : !run || !lesson.data ? (
          <div className="mx-auto max-w-[640px] space-y-4" role="status" aria-label="Loading lesson">
            <Skeleton className="h-5 w-40" />
            <Skeleton rounded="lg" className="h-[380px]" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={currentStep} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: EASE }}>
              <StepView
                step={currentStep}
                run={run}
                lesson={lesson.data}
                completion={completion}
                onCompleted={setCompletion}
                replay={replay}
                onReplayAdvance={(from) => setReplayStep(nextReplayStep(from, lesson.data!, run))}
              />
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title="Lektion verlassen?"
        body="Your progress so far is saved. You can pick up exactly where you left off."
        confirmLabel="Exit lesson"
        cancelLabel="Weiterlernen"
        onConfirm={() => navigate('/app')}
      />
    </div>
  );
}

function StepBar({ index, done, skip }: { index: number; done: boolean; skip: string[] }) {
  return (
    <ol className="mt-1.5 grid grid-cols-5 gap-1" aria-label="Lesson steps">
      {STEPS.map((s, i) => {
        const state = done || i < index ? 'done' : i === index ? 'current' : 'todo';
        return (
          <li key={s.key} aria-current={state === 'current' ? 'step' : undefined} className="min-w-0">
            <span
              className="block h-[5px] rounded-full transition-colors duration-300"
              style={{
                background: state === 'done' ? 'var(--tanne)' : state === 'current' ? 'var(--signal)' : 'var(--rule)',
                opacity: skip.includes(s.key) && state !== 'current' ? 0.45 : 1,
              }}
            />
            <span className={clsx('mt-1 hidden truncate text-[10.5px] font-bold sm:block', state === 'current' ? 'text-ink' : 'text-ink-3-text')}>
              <span lang="de">{s.de}</span>
              <span className="sr-only">
                {' '}
                ({s.en}, {state})
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Locked({ unlocksOn, tomorrow }: { unlocksOn: string | null; tomorrow: boolean }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <StationArt />
      <Lock size={18} className="mt-6 text-ink-3" aria-hidden />
      <h1 lang="de" className="display mt-3 text-[40px] text-ink">
        {tomorrow ? 'Morgen geht’s weiter.' : 'Noch gesperrt.'}
      </h1>
      <p className="mt-3 text-[15px] text-ink-2">
        {tomorrow
          ? `One new lesson per day. This one unlocks ${unlocksOn ? formatDate(unlocksOn, { weekday: 'long', day: 'numeric', month: 'long' }) : 'tomorrow'}.`
          : 'Finish the earlier stations on the track first.'}
      </p>
      <div className="mt-7 flex gap-2">
        <ButtonLink to="/app/practice">Practise words</ButtonLink>
        <ButtonLink to="/app/track" variant="secondary">
          Fahrplan
        </ButtonLink>
      </div>
    </div>
  );
}

function nextReplayStep(from: LessonStep, lesson: LessonDetail, run: LessonRun): LessonStep | 'complete' {
  const skip: Record<LessonStep, boolean> = {
    warmup: false,
    newWords: lesson.newWords.length === 0,
    grammar: lesson.grammarNote === null,
    exercises: run.exerciseIds.length === 0,
  };
  for (const s of ORDER.slice(ORDER.indexOf(from) + 1)) if (!skip[s]) return s;
  return 'complete';
}

function StepView({
  step,
  run,
  lesson,
  completion,
  onCompleted,
  replay,
  onReplayAdvance,
}: {
  step: LessonStep | 'summary' | 'complete';
  run: LessonRun;
  lesson: LessonDetail;
  completion: LessonCompletion | null;
  onCompleted: (c: LessonCompletion) => void;
  replay: boolean;
  onReplayAdvance: (from: LessonStep) => void;
}) {
  const stepMut = useCompleteStep();
  const complete = useCompleteLesson();
  const words = useWordMap();
  const markDone = (s: LessonStep) => (replay ? onReplayAdvance(s) : stepMut.mutate({ day: run.day, step: s }));

  if (step === 'summary' && completion) return <LessonSummaryView c={completion} lesson={lesson} />;
  if (step === 'complete')
    return <Completing day={run.day} onDone={onCompleted} mutation={complete} />;
  if (step === 'warmup') return <WarmupStep run={run} lesson={lesson} words={words.map} loading={words.isLoading} onDone={() => markDone('warmup')} pending={stepMut.isPending} />;
  if (step === 'newWords') return <NewWordsStep lesson={lesson} all={words.data ?? []} onDone={() => markDone('newWords')} />;
  if (step === 'grammar') return <GrammarStep lesson={lesson} onDone={() => markDone('grammar')} pending={stepMut.isPending} />;
  return <ExercisesStep run={run} fresh={replay} onDone={() => markDone('exercises')} pending={stepMut.isPending} error={stepMut.error} />;
}

// ----- Warm-up -----
function WarmupStep({
  run,
  lesson,
  words,
  loading,
  onDone,
  pending,
}: {
  run: LessonRun;
  lesson: LessonDetail;
  words: Map<string, Word>;
  loading: boolean;
  onDone: () => void;
  pending: boolean;
}) {
  const ids = lesson.kind === 'REVIEW' && run.reviewWordIds.length ? run.reviewWordIds : run.warmupWordIds;
  const list = useMemo(() => ids.map((id) => words.get(id)).filter((w): w is Word => !!w).slice(0, lesson.kind === 'REVIEW' ? 25 : 12), [ids, words, lesson.kind]);
  const items = useMemo(() => buildWarmup(list), [list]);
  const [outcome, setOutcome] = useState<SessionOutcome | null>(null);
  const skipped = useRef(false);
  // "Skipped if none"
  useEffect(() => {
    if (!loading && ids.length === 0 && !skipped.current) {
      skipped.current = true;
      onDone();
    }
  }, [loading, ids.length, onDone]);

  if (loading || ids.length === 0) return <Skeleton rounded="lg" className="mx-auto h-[300px] max-w-[640px]" />;
  if (outcome)
    return (
      <div className="card mx-auto max-w-[640px] px-6 py-10">
        <SessionSummary outcome={outcome} title="Aufgewärmt." />
        <div className="mt-8 flex justify-center">
          <Button onClick={onDone} loading={pending} iconRight={<ArrowRight size={16} />}>
            {lesson.kind === 'REVIEW' ? 'Weiter zur Grammatik' : 'Zu den neuen Wörtern'}
          </Button>
        </div>
      </div>
    );
  return (
    <div className="mx-auto max-w-[680px]">
      <StepIntro de={lesson.kind === 'REVIEW' ? 'Deine schwächsten Wörter' : 'Aufwärmen'} en={`${items.length} words that are due or shaky`} />
      <VocabRunner items={items} words={words} onFinish={setOutcome} />
    </div>
  );
}

function StepIntro({ de, en }: { de: string; en: string }) {
  return (
    <div className="mb-6">
      <h1 lang="de" className="display text-[36px] text-ink sm:text-[44px]">
        {de}
      </h1>
      <p className="mt-1.5 text-[15px] text-ink-2">{en}</p>
    </div>
  );
}

// ----- New words: cards → quiz -----
function NewWordsStep({ lesson, all, onDone }: { lesson: LessonDetail; all: Word[]; onDone: () => void }) {
  const [stage, setStage] = useState<'cards' | 'quiz' | 'done'>(lesson.newWords.length ? 'cards' : 'done');
  const [outcome, setOutcome] = useState<SessionOutcome | null>(null);
  const items = useMemo(() => buildNewWordQuiz(lesson.newWords, all), [lesson.newWords, all]);
  const wordMap = useMemo(() => new Map([...all, ...lesson.newWords].map((w) => [w.id, w])), [all, lesson.newWords]);
  const fired = useRef(false);
  useEffect(() => {
    if (stage === 'done' && !outcome && !fired.current) {
      fired.current = true;
      onDone();
    }
  }, [stage, outcome, onDone]);

  if (stage === 'cards')
    return (
      <div>
        <div className="mx-auto max-w-[640px]">
          <StepIntro de="Neue Wörter" en={`${lesson.newWords.length} new words today. Listen, read, then a quick quiz.`} />
        </div>
        <NewWordCards words={lesson.newWords} onDone={() => setStage('quiz')} />
      </div>
    );
  if (stage === 'quiz' && !outcome)
    return (
      <div className="mx-auto max-w-[680px]">
        <StepIntro de="Kurzes Quiz" en="How many did you catch?" />
        <VocabRunner items={items} words={wordMap} lessonDay={lesson.day} onFinish={setOutcome} />
      </div>
    );
  if (outcome)
    return (
      <div className="card mx-auto max-w-[640px] px-6 py-10" data-testid="quiz-summary">
        <SessionSummary outcome={outcome} title={outcome.accuracy >= 0.7 ? 'Sehr gut!' : 'Gut begonnen.'} />
        <div className="mt-8 flex justify-center">
          <Button onClick={onDone} iconRight={<ArrowRight size={16} />} data-testid="quiz-done">
            Weiter zur Grammatik
          </Button>
        </div>
      </div>
    );
  return <Skeleton rounded="lg" className="mx-auto h-[300px] max-w-[640px]" />;
}

// ----- Grammar -----
function GrammarStep({ lesson, onDone, pending }: { lesson: LessonDetail; onDone: () => void; pending: boolean }) {
  const g = lesson.grammarNote;
  return (
    <div className="mx-auto max-w-[760px]" data-testid="grammar-step">
      <p className="smallcaps">Grammatik · grammar</p>
      <h1 className="display mt-2 text-[36px] text-ink sm:text-[46px]">{g ? g.title : 'Heute ohne Grammatik'}</h1>
      <div className="card mt-6 p-6 sm:p-9">
        {g ? (
          <>
            <div className="grammar-md">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{g.bodyMarkdown}</ReactMarkdown>
            </div>
            {g.examples.length > 0 && (
              <ul className="mt-6 space-y-3 border-t border-rule pt-6">
                {g.examples.map((ex) => (
                  <li key={ex.de} className="flex items-start justify-between gap-3">
                    <div>
                      <p lang="de" className="german-serif text-[19px] text-ink">
                        {ex.de}
                      </p>
                      <p className="text-[14px] text-ink-3-text">{ex.en}</p>
                    </div>
                    <PlayButtons text={ex.de} size="sm" showSlow={false} label={ex.de} />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="text-[15px] text-ink-2">No new grammar on this stop. Take a breath, then on to the exercises.</p>
        )}
        {lesson.culturalTip && (
          <aside className="mt-7 flex gap-3 rounded-[14px] p-4" style={{ background: 'color-mix(in srgb, var(--senf) 14%, var(--card))' }}>
            <Lightbulb size={18} className="mt-0.5 shrink-0 text-senf" aria-hidden />
            <p className="text-[14.5px] text-ink-2">
              <span className="font-bold text-ink">Landeskunde · </span>
              {lesson.culturalTip}
            </p>
          </aside>
        )}
      </div>
      <div className="mt-6 flex justify-end">
        <Button onClick={onDone} loading={pending} iconRight={<ArrowRight size={16} />} data-testid="grammar-done">
          Zu den Übungen
        </Button>
      </div>
    </div>
  );
}

// ----- Exercises -----
function ExercisesStep({ run, fresh, onDone, pending, error }: { run: LessonRun; fresh: boolean; onDone: () => void; pending: boolean; error: unknown }) {
  // Resume from the run's scores at mount, then advance only when the learner continues
  // (a refetched run must not yank the results screen away).
  const [resumed] = useState(() => (fresh ? [] : Object.keys(run.exerciseScores)));
  const [localDone, setLocalDone] = useState<string[]>([]);
  const done = new Set([...resumed, ...localDone]);
  const currentId = run.exerciseIds.find((id) => !done.has(id));
  const ex = useExercise(currentId);
  const progress = useExerciseProgress();
  const idx = currentId ? run.exerciseIds.indexOf(currentId) : run.exerciseIds.length;

  if (!currentId)
    return (
      <div className="card mx-auto flex max-w-[560px] flex-col items-center px-6 py-12 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-tanne text-card" aria-hidden>
          <Check size={26} strokeWidth={3} />
        </span>
        <h2 lang="de" className="display mt-5 text-[34px] text-ink">
          Alle Übungen erledigt.
        </h2>
        <p className="mt-2 text-[15px] text-ink-2">Ready to see how today went?</p>
        <Button className="mt-7" size="lg" onClick={onDone} loading={pending} iconRight={<ArrowRight size={17} />}>
          Lektion abschließen
        </Button>
        {!!error && <p className="mt-3 text-[13px] text-die-ink">{isApiError(error) ? error.message : 'Something went wrong.'}</p>}
      </div>
    );
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="smallcaps num">
            Übung {idx + 1} / {run.exerciseIds.length}
            {ex.data && ` · ${TYPE_LABEL[ex.data.type].de}`}
          </p>
          <h1 lang="de" className="display mt-2 text-[34px] text-ink sm:text-[42px]">
            {ex.data?.title ?? ' '}
          </h1>
          {ex.data && <p className="mt-1.5 text-[15px] text-ink-2">{ex.data.instructions}</p>}
        </div>
        {ex.data && <LevelBadge level={ex.data.level} long />}
      </div>
      {ex.isLoading || !ex.data ? (
        <Skeleton rounded="lg" className="h-[420px]" />
      ) : (
        <ExercisePlayer
          key={currentId}
          exercise={ex.data}
          lessonDay={run.day}
          previouslyPassed={!!progress.data?.find((p) => p.exerciseId === currentId)?.passed}
          continueLabel={idx + 1 < run.exerciseIds.length ? 'Nächste Übung' : 'Weiter'}
          onContinue={() => setLocalDone((d) => [...d, currentId])}
        />
      )}
    </div>
  );
}

// ----- Complete + summary -----
function Completing({ day, onDone, mutation }: { day: number; onDone: (c: LessonCompletion) => void; mutation: ReturnType<typeof useCompleteLesson> }) {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    mutation.mutate(day, { onSuccess: onDone });
  }, [day, mutation, onDone]);
  if (mutation.isError)
    return (
      <div className="mx-auto max-w-[560px]">
        <ErrorState error={mutation.error} onRetry={() => mutation.mutate(day, { onSuccess: onDone })} />
      </div>
    );
  return (
    <div className="mx-auto max-w-[560px] space-y-4" role="status" aria-label="Finishing lesson">
      <Skeleton rounded="full" className="mx-auto h-40 w-40" />
      <Skeleton className="mx-auto h-10 w-64" />
    </div>
  );
}

export function LessonSummaryView({ c, lesson }: { c: LessonCompletion; lesson: Pick<LessonDetail, 'title' | 'day' | 'kind'> }) {
  const navigate = useNavigate();
  const xp = useCountUp(c.xpEarned, 1100);
  const passed = c.score >= 70;
  useEffect(() => {
    if (!c.certificate) return;
    const t = setTimeout(() => navigate('/app/certificate'), 3500);
    return () => clearTimeout(t);
  }, [c.certificate, navigate]);
  return (
    <div className="mx-auto max-w-[640px]" data-testid="lesson-summary">
      <div className="card relative overflow-hidden px-6 pb-9 pt-10 text-center sm:px-10">
        <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-signal" />
        {passed && <div className="absolute left-1/2 top-[34px] -translate-x-[66px]"><Confetti /></div>}
        <p className="smallcaps">
          Tag {c.day} · <span lang="de">{lesson.title}</span>
        </p>
        <h1 lang="de" className="display mt-2 text-[44px] text-ink sm:text-[56px]">
          {c.certificate ? 'Geschafft!' : passed ? 'Station erreicht.' : lesson.kind === 'FINAL' ? 'Fast am Ziel.' : 'Station erreicht.'}
        </h1>
        <div className="mt-8 flex justify-center">
          <ScoreRing score={c.score} size={168} stroke={12} label="Lesson score" />
        </div>
        <dl className="mx-auto mt-8 grid max-w-[420px] grid-cols-2 gap-3">
          <div className="rounded-[16px] p-4" style={{ background: 'color-mix(in srgb, var(--senf) 18%, var(--card))' }}>
            <dt className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-2">
              <Sparkles size={13} className="text-senf" aria-hidden /> XP earned
            </dt>
            <dd className="num mt-1 text-[34px] font-bold leading-none text-ink" aria-label={`${c.xpEarned} XP`}>
              +{xp}
            </dd>
          </div>
          <div className="rounded-[16px] p-4" style={{ background: 'color-mix(in srgb, var(--signal) 10%, var(--card))' }}>
            <dt className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-2">
              Streak
            </dt>
            <dd className="mt-1 flex items-center justify-center gap-1.5 text-[34px] font-bold leading-none text-ink">
              <motion.span
                initial={{ scale: 0.4, rotate: -12 }}
                animate={{ scale: [0.4, 1.25, 1], rotate: 0 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.3 }}
                className="inline-flex"
                aria-hidden
              >
                <Flame size={30} className="text-signal" fill="var(--senf)" />
              </motion.span>
              <span className="num" aria-label={`${c.streak} day streak`}>
                {c.streak}
              </span>
            </dd>
          </div>
        </dl>
        <p className="mx-auto mt-7 max-w-[40ch] text-[15px] text-ink-2">
          {c.certificate
            ? 'You completed the final assessment. Your certificate is ready.'
            : lesson.kind === 'FINAL' && !passed
              ? 'You need 70 to pass the final. Review your weak words and try again.'
              : c.nextDay
                ? c.nextUnlocksOn
                  ? `Tag ${c.nextDay} unlocks ${formatDate(c.nextUnlocksOn, { weekday: 'long' })}. Bis morgen!`
                  : `Tag ${c.nextDay} is ready.`
                : 'That was the last station.'}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {c.certificate ? (
            <ButtonLink to="/app/certificate" size="lg" iconRight={<ArrowRight size={17} />}>
              Zum Zertifikat
            </ButtonLink>
          ) : (
            <>
              <ButtonLink to="/app" size="lg" variant="ink">
                Zu Heute
              </ButtonLink>
              <ButtonLink to="/app/track" size="lg" variant="secondary">
                Fahrplan
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
