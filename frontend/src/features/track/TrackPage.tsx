import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Ear, Lock, PenLine, Play, RotateCcw } from 'lucide-react';
import { useTrack } from '@/api/lessons';
import { useLessonDetail, useLessonSummaries } from '@/api/content';
import { useMe } from '@/api/auth';
import { RailTrack } from '@/components/track/RailTrack';
import { currentStationDay, levelColor } from '@/components/track/geometry';
import { Button } from '@/components/ui/Button';
import { Card, PageHeader } from '@/components/ui/Card';
import { Sheet } from '@/components/ui/Dialog';
import { LevelBadge } from '@/components/ui/German';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { formatDate, KIND_LABEL, localDate, relativeDay, scoreInk, STATION_LABEL, TYPE_LABEL } from '@/lib/format';
import { useDocumentTitle, useIsDesktop } from '@/lib/hooks';
import type { ExerciseType, TrackStation } from '@/types/api';

const TYPE_ICON: Record<ExerciseType, typeof BookOpen> = { READING: BookOpen, LISTENING: Ear, WRITING: PenLine };

export function TrackPage() {
  useDocumentTitle('Fahrplan');
  const track = useTrack();
  const desktop = useIsDesktop();
  const [selected, setSelected] = useState<number | null>(null);
  const stations = track.data ?? [];
  const done = stations.filter((s) => s.status === 'COMPLETED').length;
  const today = currentStationDay(stations);
  const station = stations.find((s) => s.day === selected) ?? null;

  return (
    <div>
      <PageHeader de="Fahrplan" en="Your 100-day track">
        {track.data && (
          <div className="flex items-baseline gap-2">
            <span className="num font-display text-[40px] font-semibold leading-none text-ink">{done}</span>
            <span className="text-[14px] font-bold text-ink-3-text">/ 100 stations</span>
          </div>
        )}
      </PageHeader>

      <Legend />

      {track.isLoading ? (
        <Skeleton rounded="lg" className="mt-6 h-[640px]" />
      ) : track.isError ? (
        <ErrorState error={track.error} onRetry={() => void track.refetch()} />
      ) : (
        <Card className="mt-6 px-3 py-6 sm:px-6 md:px-8 md:py-10">
          <h2 className="sr-only">Stations</h2>
          <RailTrack stations={stations} onSelect={setSelected} layout={desktop ? 'serpentine' : 'vertical'} />
        </Card>
      )}

      <LessonSheet station={station} isToday={station?.day === today} onClose={() => setSelected(null)} />
    </div>
  );
}

function Legend() {
  const items = [
    { label: 'A1 · Easy', color: levelColor('EASY') },
    { label: 'A2 · Medium', color: levelColor('MEDIUM') },
    { label: 'B1 · Hard', color: levelColor('HARD') },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-ink-2">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-2 font-bold">
          <span className="h-[5px] w-7 rounded-full" style={{ background: i.color }} aria-hidden />
          {i.label}
        </span>
      ))}
      <span className="hidden h-4 w-px bg-rule sm:block" aria-hidden />
      <span className="inline-flex items-center gap-2">
        <svg width="16" height="16" aria-hidden>
          <circle cx="8" cy="8" r="6" fill="var(--line-easy)" />
        </svg>
        completed
      </span>
      <span className="inline-flex items-center gap-2">
        <svg width="16" height="16" aria-hidden>
          <circle cx="8" cy="8" r="6" fill="var(--card)" stroke="var(--signal)" strokeWidth="3" />
        </svg>
        today
      </span>
      <span className="inline-flex items-center gap-2">
        <svg width="16" height="16" aria-hidden>
          <circle cx="8" cy="8" r="6" fill="var(--card)" stroke="var(--line-easy)" strokeWidth="2" strokeDasharray="3 2.5" />
        </svg>
        unlocks tomorrow
      </span>
      <span className="inline-flex items-center gap-2">
        <svg width="16" height="16" aria-hidden>
          <circle cx="8" cy="8" r="5" fill="var(--card)" stroke="var(--ink-3)" strokeWidth="1.75" />
        </svg>
        locked
      </span>
    </div>
  );
}

export function LessonSheet({ station, isToday, onClose }: { station: TrackStation | null; isToday: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const detail = useLessonDetail(station?.day);
  const summaries = useLessonSummaries();
  const me = useMe();
  const today = localDate(new Date(), me.data?.settings.timezone);
  const summary = summaries.data?.find((s) => s.day === station?.day);
  const s = station;
  const playable = s && (s.status === 'AVAILABLE' || s.status === 'IN_PROGRESS' || s.status === 'COMPLETED');
  const label = s?.status === 'IN_PROGRESS' ? 'Weitermachen' : s?.status === 'COMPLETED' ? 'Wiederholen' : 'Lektion starten';
  const types = detail.data?.exercises.map((e) => e.type) ?? summary?.exerciseTypes ?? [];

  return (
    <Sheet
      open={!!s}
      onOpenChange={(o) => !o && onClose()}
      title={
        s && (
          <div>
            <div className="flex items-center gap-2">
              <span className="smallcaps num">Tag {s.day}</span>
              <LevelBadge level={s.level} />
              {isToday && <span className="smallcaps !text-signal-ink">· Heute</span>}
            </div>
            <h2 lang="de" className="mt-1.5 text-[28px] text-ink">
              {s.title}
            </h2>
          </div>
        )
      }
      description={s ? `${KIND_LABEL[(detail.data?.kind ?? summary?.kind ?? 'LEARN')]} · ${STATION_LABEL[s.status]}` : undefined}
      footer={
        s &&
        (playable ? (
          <Button
            size="lg"
            className="w-full"
            icon={s.status === 'COMPLETED' ? <RotateCcw size={17} /> : <Play size={17} fill="currentColor" />}
            onClick={() => navigate(`/app/lesson/${s.day}`)}
            variant={s.status === 'COMPLETED' ? 'secondary' : 'primary'}
          >
            {label}
          </Button>
        ) : (
          <p className="flex items-center gap-2 text-[14px] text-ink-2">
            <Lock size={15} aria-hidden />
            {s.status === 'UNLOCKS_TOMORROW'
              ? `Unlocks ${relativeDay(s.unlocksOn, today)}. One new lesson per calendar day.`
              : 'Finish the earlier stations to unlock this one.'}
          </p>
        ))
      }
    >
      {s && (
        <div className="space-y-6">
          {s.status === 'COMPLETED' && (
            <div className="flex items-center justify-between rounded-[14px] bg-paper-2 px-4 py-3">
              <span className="text-[13px] font-bold text-ink-2">
                Completed {s.completedAt ? formatDate(s.completedAt, { day: 'numeric', month: 'long' }) : ''}
              </span>
              <span className="num text-[22px] font-bold" style={{ color: scoreInk(s.score) }}>
                {s.score ?? '–'}
              </span>
            </div>
          )}
          {detail.isLoading ? (
            <SkeletonText lines={4} />
          ) : (
            detail.data && (
              <>
                {detail.data.objectives.length > 0 && (
                  <section>
                    <h3 className="smallcaps mb-2 !font-bold">Ziele · objectives</h3>
                    <ul className="space-y-2">
                      {detail.data.objectives.map((o) => (
                        <li key={o} className="flex gap-2.5 text-[15px] text-ink">
                          <span className="mt-[9px] h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px] border-signal" aria-hidden />
                          {o}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-[14px] border border-rule p-4">
                    <dt className="smallcaps">New words</dt>
                    <dd className="num mt-1 text-[24px] font-bold text-ink">{detail.data.newWords.length || summary?.newWordCount || 0}</dd>
                  </div>
                  <div className="rounded-[14px] border border-rule p-4">
                    <dt className="smallcaps">Exercises</dt>
                    <dd className="mt-2 flex flex-wrap gap-1.5">
                      {types.length ? (
                        types.map((t, i) => {
                          const Icon = TYPE_ICON[t];
                          return (
                            <span key={i} className="inline-flex items-center gap-1 text-[13px] font-bold text-ink" title={TYPE_LABEL[t].en}>
                              <Icon size={14} aria-hidden /> <span lang="de">{TYPE_LABEL[t].de}</span>
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-[13px] text-ink-2">{detail.data.review ? 'Your 2 lowest' : '–'}</span>
                      )}
                    </dd>
                  </div>
                </dl>
                {detail.data.newWords.length > 0 && (
                  <section>
                    <h3 className="smallcaps mb-2">Wörter</h3>
                    <p lang="de" className="german-serif text-[17px] leading-relaxed text-ink">
                      {detail.data.newWords.map((w, i) => (
                        <span key={w.id}>
                          {w.article && <span style={{ color: `var(--${w.article})` }} className="font-semibold">{w.article} </span>}
                          {w.lemma}
                          {i < detail.data!.newWords.length - 1 ? ', ' : ''}
                        </span>
                      ))}
                    </p>
                  </section>
                )}
                {detail.data.grammarNote && (
                  <section className="rounded-[14px] bg-paper-2 p-4">
                    <h3 className="smallcaps">Grammatik</h3>
                    <p className="mt-1 text-[15px] font-bold text-ink">{detail.data.grammarNote.title}</p>
                  </section>
                )}
                {detail.data.review && (
                  <p className="text-[14px] text-ink-2">
                    Personal review: your {detail.data.review.weakWords} weakest words and a retake of your {detail.data.review.retakeLowestExercises}{' '}
                    lowest-scoring exercises.
                  </p>
                )}
              </>
            )
          )}
        </div>
      )}
    </Sheet>
  );
}
