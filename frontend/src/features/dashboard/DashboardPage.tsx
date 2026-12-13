import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Clock, Ear, PenLine, Play, RotateCcw, Zap } from 'lucide-react';
import { useToday, useTrack } from '@/api/lessons';
import { useActivity, useStatsOverview } from '@/api/stats';
import { useWeakWords } from '@/api/vocab';
import { useMe } from '@/api/auth';
import { ButtonLink } from '@/components/ui/Button';
import { Card, SectionHeading } from '@/components/ui/Card';
import { LevelBadge } from '@/components/ui/German';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { addDays, KIND_LABEL, localDate, relativeDay, TYPE_LABEL } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import { riseItem, stagger } from '@/lib/motion';
import type { ExerciseType, TodayResponse } from '@/types/api';
import { ActivitySummary, CardLink, Heatmap, MiniLine, SkillBars, StreakXp, WeakWordsList, WordsRing } from './widgets';

const TYPE_ICON: Record<ExerciseType, typeof BookOpen> = { READING: BookOpen, LISTENING: Ear, WRITING: PenLine };

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return 'Guten Morgen';
  if (h < 18) return 'Guten Tag';
  return 'Guten Abend';
}

export function DashboardPage() {
  useDocumentTitle('Heute');
  const me = useMe();
  const tz = me.data?.settings.timezone;
  const today = localDate(new Date(), tz);
  const todayQ = useToday();
  const stats = useStatsOverview();
  const weak = useWeakWords(5);
  const activity = useActivity(addDays(today, -7 * 12 - 7), today);
  const track = useTrack();
  const firstName = me.data?.displayName.split(' ')[0];

  return (
    <motion.div variants={stagger(0.05)} initial="initial" animate="animate" className="space-y-6">
      <motion.header variants={riseItem} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="smallcaps">
            {new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz }).format(new Date())}
          </p>
          <h1 lang="de" className="display mt-2 text-[40px] text-ink sm:text-[52px]">
            {greeting()}
            {firstName ? `, ${firstName}` : ''}.
          </h1>
        </div>
        {stats.data ? <StreakXp stats={stats.data} /> : <Skeleton className="h-10 w-48 !rounded-full" />}
      </motion.header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <motion.div variants={riseItem}>
          {todayQ.isLoading ? (
            <Skeleton rounded="lg" className="h-[360px]" />
          ) : todayQ.isError ? (
            <ErrorState error={todayQ.error} onRetry={() => void todayQ.refetch()} />
          ) : todayQ.data ? (
            <TodayHero data={todayQ.data} today={today} track={track.data} />
          ) : null}
        </motion.div>

        <motion.div variants={riseItem}>
          <Card className="h-full p-6">
            <SectionHeading de="Wortschatz" en="Your words" action={<CardLink to="/app/words">All words</CardLink>} />
            <div className="mt-6">{stats.data ? <WordsRing stats={stats.data} /> : <Skeleton className="h-[148px]" />}</div>
            <div className="mt-6 flex items-center justify-between gap-3 rounded-[14px] bg-paper-2 p-3 pl-4">
              <div>
                <p className="num text-[22px] font-bold leading-none text-ink">{stats.data?.dueNow ?? '–'}</p>
                <p className="mt-1 text-[12px] font-bold text-ink-3">due for review now</p>
              </div>
              <ButtonLink to="/app/practice" variant="ink" size="md" icon={<Zap size={16} />}>
                Üben
              </ButtonLink>
            </div>
            {stats.data && stats.data.weakCount > 0 && (
              <Link
                to="/app/practice?focus=WEAK"
                className="mt-3 flex min-h-[48px] items-center justify-between rounded-[14px] border border-rule px-4 text-[13px] font-bold text-ink-2 hover:border-ink-3 hover:text-ink"
              >
                <span>
                  <span className="num text-die">{stats.data.weakCount}</span> words to revisit
                </span>
                <ArrowRight size={15} aria-hidden />
              </Link>
            )}
          </Card>
        </motion.div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <motion.div variants={riseItem}>
          <Card className="h-full p-6">
            <SectionHeading
              de="Schwache Wörter"
              en="Words to revisit"
              action={stats.data && stats.data.weakCount > 0 ? <CardLink to="/app/practice?focus=WEAK">Practise these</CardLink> : undefined}
            />
            <div className="mt-4">
              {weak.isLoading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-12" />
                  ))}
                </div>
              ) : weak.isError ? (
                <ErrorState error={weak.error} onRetry={() => void weak.refetch()} />
              ) : weak.data && weak.data.length > 0 ? (
                <WeakWordsList words={weak.data} />
              ) : (
                <EmptyState title="Nothing shaky right now.">
                  Words you miss twice or more show up here, with your last five answers as dots.
                </EmptyState>
              )}
            </div>
          </Card>
        </motion.div>
        <motion.div variants={riseItem}>
          <Card className="h-full p-6">
            <SectionHeading de="Fähigkeiten" en="Skill averages" action={<CardLink to="/app/progress">Progress</CardLink>} />
            <div className="mt-5">{stats.data ? <SkillBars stats={stats.data} /> : <Skeleton className="h-60" />}</div>
          </Card>
        </motion.div>
      </div>

      <motion.div variants={riseItem}>
        <Card className="p-6">
          <SectionHeading de="Aktivität" en="Last 12 weeks" />
          <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-12">
            <div className="overflow-x-auto">{activity.data ? <Heatmap days={activity.data} today={today} /> : <Skeleton className="h-44 w-[300px]" />}</div>
            <div className="lg:flex-1">{activity.data && <ActivitySummary days={activity.data} />}</div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}

function TodayHero({ data, today, track }: { data: TodayResponse; today: string; track?: import('@/types/api').TrackStation[] }) {
  const { station, lesson } = data;
  const status = station.status;
  const canStart = status === 'AVAILABLE' || status === 'IN_PROGRESS';
  const allDone = status === 'COMPLETED';
  const cta = status === 'IN_PROGRESS' ? 'Weitermachen' : 'Lektion starten';
  const types = lesson.exercises.map((e) => e.type);
  const minutes = 6 + lesson.newWords.length * 1.5 + lesson.exercises.reduce((s, e) => s + e.estimatedMinutes, 0);
  return (
    <section
      aria-labelledby="today-title"
      className="card relative flex h-full flex-col overflow-hidden p-6 sm:p-8"
      style={{ background: 'linear-gradient(180deg, var(--card) 0%, var(--card) 60%, color-mix(in srgb, var(--paper-2) 70%, var(--card)) 100%)' }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="smallcaps !text-signal">{allDone ? 'Fahrplan' : 'Heute'}</span>
        <span className="text-ink-3" aria-hidden>·</span>
        <LevelBadge level={station.level} long />
        <span className="text-ink-3" aria-hidden>·</span>
        <span className="text-[12px] font-bold text-ink-3">{KIND_LABEL[lesson.kind]}</span>
      </div>
      <h2 id="today-title" lang="de" className="display mt-4 text-[40px] text-ink sm:text-[56px]">
        <span className="num text-ink-3">Tag {station.day}</span>
        <span className="text-rule"> · </span>
        <br className="sm:hidden" />
        {station.title}
      </h2>
      {lesson.objectives.length > 0 && (
        <ul className="mt-5 space-y-1.5">
          {lesson.objectives.slice(0, 3).map((o) => (
            <li key={o} className="flex gap-2.5 text-[15px] text-ink-2">
              <span className="mt-[9px] h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px] border-signal" aria-hidden />
              {o}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {lesson.newWords.length > 0 && (
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-paper-2 px-3 text-[12.5px] font-bold text-ink-2">
            <span className="num">{lesson.newWords.length}</span> neue Wörter
          </span>
        )}
        {types.map((t, i) => {
          const Icon = TYPE_ICON[t];
          return (
            <span key={`${t}-${i}`} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-paper-2 px-3 text-[12.5px] font-bold text-ink-2">
              <Icon size={13} aria-hidden /> <span lang="de">{TYPE_LABEL[t].de}</span>
            </span>
          );
        })}
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[12.5px] font-bold text-ink-3">
          <Clock size={13} aria-hidden /> ~{Math.round(minutes)} min
        </span>
      </div>

      {track && track.length > 0 && (
        <div className="mt-8 hidden sm:block">
          <MiniLine stations={track} today={station.day} />
        </div>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-8 sm:flex-row sm:items-center">
        {canStart ? (
          <ButtonLink to={`/app/lesson/${station.day}`} size="lg" icon={<Play size={17} fill="currentColor" />} data-testid="start-lesson">
            {cta}
          </ButtonLink>
        ) : status === 'UNLOCKS_TOMORROW' ? (
          <>
            <p className="text-[15px] text-ink-2">
              <span className="font-bold text-ink">Next stop unlocks {relativeDay(station.unlocksOn, today)}.</span> One lesson a day keeps the
              words fresh.
            </p>
            <ButtonLink to="/app/practice" variant="secondary" size="lg" iconRight={<ArrowRight size={17} />}>
              Practise meanwhile
            </ButtonLink>
          </>
        ) : allDone ? (
          <ButtonLink to="/app/certificate" size="lg" iconRight={<ArrowRight size={17} />}>
            Zum Zertifikat
          </ButtonLink>
        ) : (
          <ButtonLink to="/app/track" variant="secondary" size="lg" icon={<RotateCcw size={16} />}>
            Open the track
          </ButtonLink>
        )}
        {canStart && (
          <Link to="/app/track" className="inline-flex min-h-[44px] items-center px-2 text-[14px] font-bold text-ink-2 hover:text-ink">
            View the whole track
          </Link>
        )}
      </div>
    </section>
  );
}
