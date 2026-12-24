import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as Tabs from '@radix-ui/react-tabs';
import clsx from 'clsx';
import { BookOpen, Clock, Ear, PenLine } from 'lucide-react';
import { useExerciseSummaries } from '@/api/content';
import { useExerciseProgress } from '@/api/exercises';
import { PageHeader } from '@/components/ui/Card';
import { LevelBadge } from '@/components/ui/German';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { capitalize, scoreInk, TYPE_LABEL } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import type { ExerciseProgress, ExerciseSummary, ExerciseType, Level } from '@/types/api';

const TYPES: ExerciseType[] = ['READING', 'LISTENING', 'WRITING'];
const ICON: Record<ExerciseType, typeof BookOpen> = { READING: BookOpen, LISTENING: Ear, WRITING: PenLine };
const LEVELS: (Level | 'ALL')[] = ['ALL', 'EASY', 'MEDIUM', 'HARD'];
const LEVEL_TXT: Record<Level | 'ALL', string> = { ALL: 'All', EASY: 'A1', MEDIUM: 'A2', HARD: 'B1' };

export function ExercisesPage() {
  useDocumentTitle('Übungen');
  const [params, setParams] = useSearchParams();
  const type = (TYPES.find((t) => t === params.get('type')) ?? 'READING') as ExerciseType;
  const level = (LEVELS.find((l) => l === params.get('level')) ?? 'ALL') as Level | 'ALL';
  const list = useExerciseSummaries(type, level === 'ALL' ? undefined : level);
  const progress = useExerciseProgress();
  const pmap = useMemo(() => new Map((progress.data ?? []).map((p) => [p.exerciseId, p])), [progress.data]);
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    n.set(k, v);
    setParams(n, { replace: true });
  };

  return (
    <div>
      <PageHeader de="Übungen" en="Graded exercises · pass at 70" />
      <Tabs.Root value={type} onValueChange={(v) => set('type', v)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs.List aria-label="Exercise type" className="flex gap-1 rounded-[14px] border border-rule bg-card p-1">
            {TYPES.map((t) => {
              const Icon = ICON[t];
              return (
                <Tabs.Trigger
                  key={t}
                  value={t}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-[10px] px-4 text-[14px] font-bold text-ink-2 transition-colors data-[state=active]:bg-ink data-[state=active]:text-paper sm:flex-none"
                >
                  <Icon size={16} aria-hidden />
                  <span lang="de">{TYPE_LABEL[t].de}</span>
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Level">
            {LEVELS.map((l) => (
              <button
                key={l}
                role="radio"
                aria-checked={level === l}
                onClick={() => set('level', l)}
                className={clsx(
                  'h-10 min-w-[48px] rounded-full border px-3.5 text-[13px] font-bold transition-colors',
                  level === l ? 'border-ink bg-ink text-paper' : 'border-rule bg-card text-ink-2 hover:border-ink-3',
                )}
              >
                {LEVEL_TXT[l]}
              </button>
            ))}
          </div>
        </div>
        {TYPES.map((t) => (
          <Tabs.Content key={t} value={t} className="mt-6 outline-none">
            {list.isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} rounded="lg" className="h-40" />
                ))}
              </div>
            ) : list.isError ? (
              <ErrorState error={list.error} onRetry={() => void list.refetch()} />
            ) : !list.data?.length ? (
              <div className="card">
                <EmptyState title="Keine Übungen hier.">No exercises for this level yet. Try another level.</EmptyState>
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.data.map((e) => (
                  <li key={e.id}>
                    <ExerciseCard ex={e} progress={pmap.get(e.id)} />
                  </li>
                ))}
              </ul>
            )}
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </div>
  );
}

function ExerciseCard({ ex, progress }: { ex: ExerciseSummary; progress?: ExerciseProgress }) {
  const Icon = ICON[ex.type];
  return (
    <Link
      to={`/app/exercises/${ex.id}`}
      className="card group flex h-full flex-col p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className="flex items-center justify-between">
        <LevelBadge level={ex.level} />
        <Icon size={16} className="text-ink-3" aria-hidden />
      </div>
      <h3 lang="de" className="mt-4 text-[21px] text-ink group-hover:text-signal-ink">
        {ex.title}
      </h3>
      <p className="mt-1 text-[13px] text-ink-3-text">{capitalize(ex.topic)}</p>
      <div className="mt-auto flex items-end justify-between pt-6">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-ink-2">
          <Clock size={14} aria-hidden /> {ex.estimatedMinutes} min
        </span>
        {progress ? (
          <span className="text-right">
            <span className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-3-text">Best</span>
            <span className="num text-[24px] font-bold leading-none" style={{ color: scoreInk(progress.bestScore) }}>
              {progress.bestScore}
            </span>
          </span>
        ) : (
          <span className="text-[12px] font-bold text-ink-3-text">Not tried yet</span>
        )}
      </div>
    </Link>
  );
}
