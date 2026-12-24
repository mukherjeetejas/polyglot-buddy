import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock } from 'lucide-react';
import { useExercise } from '@/api/content';
import { useAttempts, useExerciseProgress } from '@/api/exercises';
import { LevelBadge } from '@/components/ui/German';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { capitalize, formatDate, scoreColor, scoreInk, TYPE_LABEL } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import { ExercisePlayer } from './ExercisePlayer';

export function ExercisePage() {
  const { id } = useParams();
  const ex = useExercise(id);
  const attempts = useAttempts(id);
  const progress = useExerciseProgress();
  useDocumentTitle(ex.data?.title ?? 'Übung');
  const prev = progress.data?.find((p) => p.exerciseId === id);

  if (ex.isLoading)
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-12 w-80" />
        <Skeleton rounded="lg" className="h-[420px]" />
      </div>
    );
  if (ex.isError || !ex.data) return <ErrorState error={ex.error} onRetry={() => void ex.refetch()} />;
  const e = ex.data;

  return (
    <div>
      <Link to={`/app/exercises?type=${e.type}`} className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> Übungen
      </Link>
      <header className="mb-8 flex flex-col gap-4 border-b border-rule pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span lang="de" className="smallcaps">
              {TYPE_LABEL[e.type].de} · {TYPE_LABEL[e.type].en}
            </span>
            <LevelBadge level={e.level} />
            <span className="inline-flex items-center gap-1 text-[12px] font-bold text-ink-3-text">
              <Clock size={12} aria-hidden /> {e.estimatedMinutes} min
            </span>
          </div>
          <h1 lang="de" className="display mt-2 text-[38px] text-ink sm:text-[48px]">
            {e.title}
          </h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {capitalize(e.topic)} · {e.instructions}
          </p>
        </div>
        {attempts.data && attempts.data.length > 0 && (
          <div className="flex items-end gap-5">
            <div>
              <p className="smallcaps">Best</p>
              <p className="num text-[30px] font-bold leading-none" style={{ color: scoreInk(prev?.bestScore ?? null) }}>
                {prev?.bestScore ?? Math.max(...attempts.data.map((a) => a.score))}
              </p>
            </div>
            <div>
              <p className="smallcaps">Recent attempts</p>
              <ol className="mt-1.5 flex gap-1.5" aria-label="Recent attempt scores, newest first">
                {attempts.data.slice(0, 6).map((a) => (
                  <li
                    key={a.attemptId}
                    title={formatDate(a.submittedAt)}
                    className="num grid h-8 min-w-[36px] place-items-center rounded-[8px] px-1.5 text-[12px] font-bold"
                    style={{ color: scoreInk(a.score), background: `color-mix(in srgb, ${scoreColor(a.score)} 12%, var(--card))` }}
                  >
                    {a.score}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </header>
      <ExercisePlayer exercise={e} previouslyPassed={!!prev?.passed} />
    </div>
  );
}
