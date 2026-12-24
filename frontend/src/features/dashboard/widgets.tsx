import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, Flame, Sparkles } from 'lucide-react';
import type { ActivityDay, StatsOverview, TrackStation, WeakWord, WordStatus } from '@/types/api';
import { GermanWord, Last5Dots } from '@/components/ui/German';
import { Bar } from '@/components/ui/ScoreRing';
import { SpeakIcon } from '@/components/ui/Audio';
import { addDays, formatDate, pct, scoreInk } from '@/lib/format';
import { EASE } from '@/lib/motion';
import { useCountUp } from '@/lib/hooks';
import { StationNode, TrainBadge } from '@/components/track/RailTrack';
import { levelColor } from '@/components/track/geometry';

export function StreakXp({ stats }: { stats: StatsOverview }) {
  const xp = useCountUp(stats.xp, 900);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-bold text-ink"
        style={{ background: 'color-mix(in srgb, var(--senf) 22%, var(--card))', boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--senf) 45%, transparent)' }}
        aria-label={`${stats.currentStreak} day streak`}
      >
        <Flame size={17} className="text-senf" fill="var(--senf)" aria-hidden />
        <span className="num">{stats.currentStreak}</span>
        <span className="font-medium text-ink-2">{stats.currentStreak === 1 ? 'Tag' : 'Tage'}</span>
      </span>
      <span
        className="inline-flex h-10 items-center gap-2 rounded-full border border-rule bg-card px-4 text-[14px] font-bold text-ink"
        aria-label={`${stats.xp} XP`}
      >
        <Sparkles size={15} className="text-senf" aria-hidden />
        <span className="num">{xp.toLocaleString('en')}</span>
        <span className="font-medium text-ink-2">XP</span>
      </span>
    </div>
  );
}

const RING: { key: WordStatus; label: string; color: string }[] = [
  { key: 'LEARNING', label: 'Learning', color: 'var(--senf)' },
  { key: 'REVIEW', label: 'Review', color: 'var(--der)' },
  { key: 'MASTERED', label: 'Mastered', color: 'var(--tanne)' },
];

/** Words by status as a donut (LEARNING / REVIEW / MASTERED) over the whole word list. */
export function WordsRing({ stats, size = 148 }: { stats: StatsOverview; size?: number }) {
  const counts = stats.wordsByStatus;
  const total = Object.values(counts).reduce((s, n) => s + n, 0) || 1;
  const introduced = counts.LEARNING + counts.REVIEW + counts.MASTERED;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={`${introduced} of ${total} words introduced`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--paper-2)" strokeWidth={stroke} />
          {RING.map(({ key, color }) => {
            const len = (counts[key] / total) * c;
            const el = (
              <motion.circle
                key={key}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={stroke}
                strokeDasharray={`${Math.max(0, len - (len > 3 ? 2 : 0))} ${c}`}
                initial={{ strokeDashoffset: -offset + len }}
                animate={{ strokeDashoffset: -offset }}
                transition={{ duration: 0.8, ease: EASE }}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="num text-[30px] font-bold leading-none text-ink">{introduced}</div>
            <div className="mt-1 text-[11px] font-bold text-ink-3-text">
              of <span className="num">{total}</span> words
            </div>
          </div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2.5">
        {RING.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-2.5 text-[14px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
            <span className="flex-1 text-ink-2">{label}</span>
            <span className="num font-bold text-ink">{counts[key]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WeakWordsList({ words, compact }: { words: WeakWord[]; compact?: boolean }) {
  return (
    <ul className="divide-y divide-[var(--rule)]">
      {words.map((w) => (
        <li key={w.wordId} className="flex items-center gap-2">
          <Link
            to={`/app/words/${w.wordId}`}
            className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-[10px] py-2 pr-2 transition-colors hover:bg-paper-2 sm:-ml-2 sm:pl-2"
          >
            <span className="min-w-0 flex-1">
              <GermanWord word={w.word} className="block truncate text-[16px] font-bold text-ink" />
              <span className="block truncate text-[13px] text-ink-3-text">{w.word.translation}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <Last5Dots last5={w.last5} size="sm" />
              {!compact && (
                <span className="num text-[11px] font-bold" style={{ color: scoreInk((w.recentAccuracy ?? 0) * 100) }}>
                  {pct(w.recentAccuracy)}
                </span>
              )}
            </span>
          </Link>
          <SpeakIcon text={w.word.article ? `${w.word.article} ${w.word.lemma}` : w.word.lemma} />
        </li>
      ))}
    </ul>
  );
}

export function SkillBars({ stats }: { stats: StatsOverview }) {
  const rows = [
    { de: 'Lesen', en: 'Reading', value: stats.skills.READING.avg, n: stats.skills.READING.attempts, unit: 'attempts' },
    { de: 'Hören', en: 'Listening', value: stats.skills.LISTENING.avg, n: stats.skills.LISTENING.attempts, unit: 'attempts' },
    { de: 'Schreiben', en: 'Writing', value: stats.skills.WRITING.avg, n: stats.skills.WRITING.attempts, unit: 'attempts' },
    { de: 'Wortschatz', en: 'Vocabulary', value: Math.round(stats.skills.VOCAB.accuracy * 100), n: stats.skills.VOCAB.answers, unit: 'answers' },
  ];
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.en}>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="text-[14px] font-bold text-ink">
              <span lang="de">{r.de}</span> <span className="font-medium text-ink-3-text">· {r.en}</span>
            </span>
            <span className="num text-[14px] font-bold" style={{ color: r.n ? scoreInk(r.value) : 'var(--ink-3-text)' }}>
              {r.n ? r.value : '–'}
            </span>
          </div>
          <Bar value={r.n ? r.value : 0} label={`${r.en} average ${r.n ? r.value : 'not yet'}`} />
          <p className="num mt-1 text-[11.5px] text-ink-3-text">
            {r.n} {r.unit}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** 12-week activity heatmap: paper → tanne. Columns are weeks (oldest left), rows Mon–Sun. */
export function Heatmap({ days, today }: { days: ActivityDay[]; today: string }) {
  const map = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const max = Math.max(1, ...days.map((d) => d.xp));
  // Align so the last column contains today; weeks start on Monday.
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = Mon
  const start = addDays(today, -(11 * 7 + dow));
  const cells = Array.from({ length: 12 * 7 }, (_, i) => addDays(start, i));
  const level = (xp: number) => (xp <= 0 ? 0 : Math.min(4, Math.ceil((xp / max) * 4)));
  const fills = [
    'color-mix(in srgb, var(--ink) 7%, var(--card))',
    'color-mix(in srgb, var(--tanne) 30%, var(--card))',
    'color-mix(in srgb, var(--tanne) 52%, var(--card))',
    'color-mix(in srgb, var(--tanne) 76%, var(--card))',
    'var(--tanne)',
  ];
  const activeDays = days.filter((d) => d.xp > 0).length;
  return (
    <div>
      <div className="flex gap-2.5">
        <div className="grid shrink-0 grid-rows-[repeat(7,18px)] gap-[4px] pt-[20px] text-[10px] font-bold text-ink-3-text" aria-hidden>
          {['Mo', '', 'Mi', '', 'Fr', '', 'So'].map((d, i) => (
            <span key={i} className="flex h-full items-center leading-none">
              {d}
            </span>
          ))}
        </div>
        <div className="min-w-0">
          <div className="mb-1.5 grid h-[14px] grid-cols-[repeat(12,18px)] gap-[4px] whitespace-nowrap text-[10px] font-bold text-ink-3-text" aria-hidden>
            {Array.from({ length: 12 }, (_, w) => {
              const d = cells[w * 7];
              const show = w === 0 || d.slice(8) <= '07';
              return <span key={w}>{show ? formatDate(d, { month: 'short' }).slice(0, 3) : ''}</span>;
            })}
          </div>
          <div
            className="grid grid-flow-col grid-cols-[repeat(12,18px)] grid-rows-[repeat(7,18px)] gap-[4px]"
            role="img"
            aria-label={`Activity over the last 12 weeks: active on ${activeDays} days`}
          >
            {cells.map((date) => {
              const a = map.get(date);
              const future = date > today;
              return (
                <span
                  key={date}
                  title={future ? '' : `${formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${a?.xp ?? 0} XP`}
                  className="h-[18px] w-[18px] rounded-[4px]"
                  style={{
                    background: future ? 'transparent' : fills[level(a?.xp ?? 0)],
                    boxShadow: date === today ? 'inset 0 0 0 1.5px var(--signal)' : undefined,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-3-text" aria-hidden>
        <span>less</span>
        {fills.map((f, i) => (
          <span key={i} className="h-3 w-3 rounded-[3px]" style={{ background: f }} />
        ))}
        <span>more</span>
      </div>
    </div>
  );
}

/** A short strip of the rail line around today's station (used in the hero card). */
export function MiniLine({ stations, today }: { stations: TrackStation[]; today: number }) {
  const from = Math.max(1, Math.min(today - 3, stations.length - 6));
  const slice = stations.filter((s) => s.day >= from && s.day < from + 7);
  return (
    <div className="relative" aria-hidden>
      <div className="flex items-center justify-between">
        {slice.map((s, i) => (
          <div key={s.day} className="relative flex flex-1 flex-col items-center">
            {i > 0 && (
              <span
                className="absolute right-1/2 top-[18px] h-[5px] w-full -translate-y-1/2 rounded-full"
                style={{ background: levelColor(s.level), opacity: s.day <= today ? 1 : 0.3 }}
              />
            )}
            <span className="relative z-[1]">
              {s.day === today && <TrainBadge className="absolute -top-[26px] left-1/2 -translate-x-1/2" />}
              <StationNode station={s} isToday={s.day === today} />
            </span>
            <span className={`num mt-0.5 text-[11px] font-bold ${s.day === today ? 'text-signal-ink' : 'text-ink-3-text'}`}>{s.day}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] px-2 text-[13px] font-bold text-ink-2 hover:text-ink">
      {children}
      <ChevronRight size={15} aria-hidden />
    </Link>
  );
}

export function ActivitySummary({ days }: { days: ActivityDay[] }) {
  const active = days.filter((d) => d.xp > 0 || d.answers > 0);
  const minutes = days.reduce((s, d) => s + d.minutes, 0);
  const xp = days.reduce((s, d) => s + d.xp, 0);
  const rows: [string, string, string][] = [
    ['Aktive Tage', 'active days', String(active.length)],
    ['Minuten', 'minutes practised', minutes.toLocaleString('en')],
    ['XP', 'earned in 12 weeks', xp.toLocaleString('en')],
  ];
  return (
    <dl className="grid grid-cols-3 gap-3">
      {rows.map(([de, en, v]) => (
        <div key={de} className="rounded-[14px] bg-paper-2 px-4 py-3">
          <dt className="text-[11px] font-bold text-ink-3-text">
            <span lang="de" className="uppercase tracking-[0.1em]">{de}</span>
            <span className="mt-0.5 hidden font-medium normal-case tracking-normal sm:block">{en}</span>
          </dt>
          <dd className="num mt-0.5 text-[24px] font-bold leading-tight text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
