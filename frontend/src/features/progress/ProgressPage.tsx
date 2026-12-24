import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useHistory, useStatsOverview } from '@/api/stats';
import { useExerciseProgress } from '@/api/exercises';
import { useExerciseSummaries } from '@/api/content';
import { Card, PageHeader, SectionHeading } from '@/components/ui/Card';
import { Bar } from '@/components/ui/ScoreRing';
import { LevelBadge } from '@/components/ui/German';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/States';
import { formatDate, scoreInk, TYPE_LABEL } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import type { HistoryPoint } from '@/types/api';
import { WordsRing } from '@/features/dashboard/widgets';

const axis = { fontSize: 11, fill: 'var(--ink-3-text)', fontFamily: 'Manrope' };

function ChartTooltip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number; name?: string; color?: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[10px] bg-ink px-3 py-2 text-[12px] text-paper shadow-lift">
      <p className="font-bold">{label ? formatDate(label, { day: 'numeric', month: 'short' }) : ''}</p>
      {payload.map((p, i) => (
        <p key={i} className="num">
          {p.name ? `${p.name}: ` : ''}
          {Math.round(p.value)}
          {unit}
        </p>
      ))}
    </div>
  );
}

function Empty() {
  return <EmptyState title="Noch keine Daten.">Your history appears here after a few days of practice.</EmptyState>;
}

export function ProgressPage() {
  useDocumentTitle('Fortschritt');
  const stats = useStatsOverview();
  const acc = useHistory('vocabAccuracy');
  const intro = useHistory('wordsIntroduced');
  const rd = useHistory('skillScore', 'READING');
  const ls = useHistory('skillScore', 'LISTENING');
  const wr = useHistory('skillScore', 'WRITING');
  const exProgress = useExerciseProgress();
  const exAll = useExerciseSummaries();

  const accData = useMemo(() => (acc.data ?? []).map((p) => ({ date: p.date, value: p.value * 100 })), [acc.data]);
  const skillData = useMemo(() => mergeSkill(rd.data, ls.data, wr.data), [rd.data, ls.data, wr.data]);
  const ranked = useMemo(() => {
    const titles = new Map((exAll.data ?? []).map((e) => [e.id, e]));
    return (exProgress.data ?? [])
      .map((p) => ({ ...p, ex: titles.get(p.exerciseId) }))
      .filter((p) => p.ex)
      .sort((a, b) => b.bestScore - a.bestScore);
  }, [exProgress.data, exAll.data]);

  return (
    <div className="space-y-6">
      <PageHeader de="Fortschritt" en="Your progress" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="p-6">
          <SectionHeading de="Fahrplan" en="Track completion" />
          {stats.data ? (
            <>
              <p className="mt-5 flex items-baseline gap-2">
                <span className="num font-display text-[64px] font-semibold leading-none text-ink">{Math.round(stats.data.trackPercent)}</span>
                <span className="text-[18px] font-bold text-ink-3-text">%</span>
              </p>
              <div className="mt-4">
                <Bar value={stats.data.trackPercent} label="Track completion" color="var(--signal)" height={10} />
              </div>
              <dl className="mt-6 grid grid-cols-3 gap-3 text-center">
                {[
                  ['Lessons', stats.data.lessonsCompleted],
                  ['XP', stats.data.xp],
                  ['Best streak', stats.data.longestStreak],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-[14px] bg-paper-2 p-3">
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-3-text">{k}</dt>
                    <dd className="num mt-1 text-[22px] font-bold text-ink">{(v as number).toLocaleString('en')}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <Skeleton className="mt-5 h-48" />
          )}
        </Card>
        <Card className="p-6">
          <SectionHeading de="Wortschatz" en="Words learned over time" />
          <div className="mt-5 grid items-center gap-6 sm:grid-cols-[auto_1fr]">
            {stats.data && <WordsRing stats={stats.data} size={132} />}
            <div className="h-[180px] min-w-0">
              {intro.isLoading ? (
                <Skeleton className="h-full" />
              ) : intro.data?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={intro.data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="g-intro" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--tanne)" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="var(--tanne)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--rule)" vertical={false} />
                    <XAxis dataKey="date" tick={axis} tickLine={false} axisLine={false} tickFormatter={(d: string) => formatDate(d)} minTickGap={36} />
                    <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip unit=" words" />} />
                    <Area type="monotone" dataKey="value" stroke="var(--tanne)" strokeWidth={2.5} fill="url(#g-intro)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <Empty />
              )}
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <SectionHeading de="Genauigkeit" en="Vocabulary accuracy · last 90 days" />
        <div className="mt-5 h-[240px]">
          {acc.isLoading ? (
            <Skeleton className="h-full" />
          ) : accData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={accData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="var(--rule)" vertical={false} />
                <XAxis dataKey="date" tick={axis} tickLine={false} axisLine={false} tickFormatter={(d: string) => formatDate(d)} minTickGap={40} />
                <YAxis tick={axis} tickLine={false} axisLine={false} domain={[0, 100]} unit="%" />
                <Tooltip content={<ChartTooltip unit="%" />} />
                <Line type="monotone" dataKey="value" stroke="var(--signal)" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <Empty />
          )}
        </div>
      </Card>

      <Card className="p-6">
        <SectionHeading de="Fähigkeiten" en="Score history per skill" />
        <div className="mt-3 flex flex-wrap gap-4 text-[12.5px] font-bold text-ink-2">
          {[
            ['READING', 'var(--der)'],
            ['LISTENING', 'var(--senf)'],
            ['WRITING', 'var(--tanne)'],
          ].map(([t, c]) => (
            <span key={t} className="inline-flex items-center gap-1.5">
              <span className="h-[3px] w-5 rounded-full" style={{ background: c }} aria-hidden />
              <span lang="de">{TYPE_LABEL[t as 'READING'].de}</span>
            </span>
          ))}
        </div>
        <div className="mt-4 h-[240px]">
          {rd.isLoading ? (
            <Skeleton className="h-full" />
          ) : skillData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={skillData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="var(--rule)" vertical={false} />
                <XAxis dataKey="date" tick={axis} tickLine={false} axisLine={false} tickFormatter={(d: string) => formatDate(d)} minTickGap={40} />
                <YAxis tick={axis} tickLine={false} axisLine={false} domain={[0, 100]} />
                <Tooltip content={<ChartTooltip />} />
                <Line connectNulls type="monotone" name="Lesen" dataKey="READING" stroke="var(--der)" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line connectNulls type="monotone" name="Hören" dataKey="LISTENING" stroke="var(--senf)" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line connectNulls type="monotone" name="Schreiben" dataKey="WRITING" stroke="var(--tanne)" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <Empty />
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <ExerciseList title="Beste Übungen" en="Best exercises" items={ranked.slice(0, 5)} />
        <ExerciseList title="Zum Wiederholen" en="Lowest scores" items={[...ranked].reverse().slice(0, 5)} />
      </div>
    </div>
  );
}

function ExerciseList({ title, en, items }: { title: string; en: string; items: { exerciseId: string; bestScore: number; attempts: number; ex?: { title: string; type: 'READING' | 'WRITING' | 'LISTENING'; level: 'EASY' | 'MEDIUM' | 'HARD' } }[] }) {
  return (
    <Card className="p-6">
      <SectionHeading de={title} en={en} />
      {items.length === 0 ? (
        <EmptyState title="Noch nichts hier.">Finish an exercise to see it ranked.</EmptyState>
      ) : (
        <ol className="mt-4 divide-y divide-[var(--rule)]">
          {items.map((p) => (
            <li key={p.exerciseId}>
              <Link to={`/app/exercises/${p.exerciseId}`} className="flex min-h-[56px] items-center gap-3 py-2 hover:text-signal-ink">
                <span className="min-w-0 flex-1">
                  <span lang="de" className="block truncate text-[15px] font-bold text-ink">
                    {p.ex?.title}
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-[12px] text-ink-3-text">
                    {p.ex && <LevelBadge level={p.ex.level} />} · <span lang="de">{p.ex && TYPE_LABEL[p.ex.type].de}</span> · {p.attempts}×
                  </span>
                </span>
                <span className="num text-[22px] font-bold" style={{ color: scoreInk(p.bestScore) }}>
                  {p.bestScore}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function mergeSkill(r?: HistoryPoint[], l?: HistoryPoint[], w?: HistoryPoint[]) {
  const map = new Map<string, { date: string; READING?: number; LISTENING?: number; WRITING?: number }>();
  const add = (pts: HistoryPoint[] | undefined, key: 'READING' | 'LISTENING' | 'WRITING') => {
    for (const p of pts ?? []) {
      const row = map.get(p.date) ?? { date: p.date };
      row[key] = p.value;
      map.set(p.date, row);
    }
  };
  add(r, 'READING');
  add(l, 'LISTENING');
  add(w, 'WRITING');
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}
