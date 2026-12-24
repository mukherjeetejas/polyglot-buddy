import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import * as Tooltip from '@radix-ui/react-tooltip';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import type { TrackStation } from '@/types/api';
import { LEVEL_LABEL, formatDate, scoreInk } from '@/lib/format';
import { EASE, drawVariants } from '@/lib/motion';
import { usePrefersReducedMotion } from '@/lib/hooks';
import {
  SERP,
  currentStationDay,
  levelColor,
  levelInk,
  serpentineHeight,
  serpentinePoint,
  serpentineSegment,
  stationLabel,
} from './geometry';

const DRAWN_KEY = 'wortweg.trackDrawn';

function useFirstView(): boolean {
  const reduced = usePrefersReducedMotion();
  const first = useRef<boolean | null>(null);
  if (first.current === null) {
    let seen = false;
    try {
      seen = sessionStorage.getItem(DRAWN_KEY) === '1';
    } catch {
      /* ignore */
    }
    first.current = !seen && !reduced;
  }
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAWN_KEY, '1');
    } catch {
      /* ignore */
    }
  }, []);
  return first.current;
}

export interface RailTrackProps {
  stations: TrackStation[];
  onSelect: (day: number) => void;
  layout: 'serpentine' | 'vertical';
}

export function RailTrack({ stations, onSelect, layout }: RailTrackProps) {
  const animate = useFirstView();
  const today = currentStationDay(stations);
  return layout === 'serpentine' ? (
    <SerpentineTrack stations={stations} onSelect={onSelect} today={today} animate={animate} />
  ) : (
    <VerticalTrack stations={stations} onSelect={onSelect} today={today} animate={animate} />
  );
}

// ---------------------------------------------------------------------------
// Desktop: serpentine
// ---------------------------------------------------------------------------

function SerpentineTrack({
  stations,
  onSelect,
  today,
  animate,
}: {
  stations: TrackStation[];
  onSelect: (d: number) => void;
  today: number | null;
  animate: boolean;
}) {
  const H = serpentineHeight(stations.length);
  const W = SERP.width;
  const progressIdx = useMemo(() => {
    const t = today ?? stations.length;
    return t - 1; // segments before this index are "travelled"
  }, [today, stations.length]);

  return (
    <div className="relative w-full" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
        {/* sleepers: faint rail bed under the whole line */}
        {stations.slice(0, -1).map((_, i) => (
          <path key={`bed-${i}`} d={serpentineSegment(i)} stroke="var(--paper-2)" strokeWidth={16} fill="none" strokeLinecap="round" />
        ))}
        {stations.slice(0, -1).map((s, i) => {
          const next = stations[i + 1];
          const travelled = i < progressIdx;
          return (
            <motion.path
              key={`seg-${s.day}`}
              d={serpentineSegment(i)}
              fill="none"
              stroke={levelColor(next.level)}
              strokeWidth={travelled ? 6 : 4}
              strokeLinecap="round"
              strokeDasharray={travelled ? undefined : '0.1 9'}
              opacity={travelled ? 1 : 0.55}
              variants={drawVariants}
              initial={animate ? 'hidden' : false}
              animate="shown"
              transition={animate ? { duration: 0.05, delay: 0.15 + i * 0.016, ease: 'linear' } : undefined}
            />
          );
        })}
      </svg>

      {stations.map((s, i) => {
        const p = serpentinePoint(i);
        return (
          <div
            key={s.day}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
          >
            <StationButton station={s} isToday={s.day === today} onSelect={onSelect} delay={animate ? 0.2 + i * 0.016 : 0} animate={animate} />
          </div>
        );
      })}

      {/* Level markers at the start of each level */}
      {[0, 30, 60, 90].map((idx) => {
        const s = stations[idx];
        if (!s) return null;
        const p = serpentinePoint(idx);
        const label = idx === 90 ? 'Wiederholung' : `${LEVEL_LABEL[s.level].cefr}`;
        return (
          <span
            key={idx}
            className={clsx('smallcaps pointer-events-none absolute whitespace-nowrap', p.x > W / 2 ? '-translate-x-full' : '')}
            style={{
              left: p.x > W / 2 ? `calc(${(p.x / W) * 100}% + 12px)` : `calc(${(p.x / W) * 100}% - 12px)`,
              top: `calc(${(p.y / H) * 100}% - 38px)`,
              color: idx === 90 ? 'var(--ink-3-text)' : levelInk(s.level),
            }}
          >
            {label} · Tag {s.day}
          </span>
        );
      })}
    </div>
  );
}

function StationButton({
  station: s,
  isToday,
  onSelect,
  delay,
  animate,
}: {
  station: TrackStation;
  isToday: boolean;
  onSelect: (d: number) => void;
  delay: number;
  animate: boolean;
}) {
  const label = stationLabel(s, isToday);
  const final = s.kind === 'FINAL';
  const tip =
    s.status === 'UNLOCKS_TOMORROW'
      ? `Unlocks ${s.unlocksOn ? formatDate(s.unlocksOn, { weekday: 'long' }) : 'tomorrow'}: one new lesson per day.`
      : s.status === 'LOCKED'
        ? 'Locked: finish the lessons before it first.'
        : s.status === 'COMPLETED'
          ? `Completed${s.completedAt ? ` on ${formatDate(s.completedAt)}` : ''} · score ${s.score ?? '–'}`
          : isToday
            ? 'Today’s lesson'
            : '';
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <motion.button
          type="button"
          aria-label={label}
          onClick={() => onSelect(s.day)}
          initial={animate ? { opacity: 0, scale: 0.6 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, delay, ease: EASE }}
          className="group relative grid h-11 w-11 place-items-center rounded-full"
          data-status={s.status}
          data-day={s.day}
        >
          <StationNode station={s} isToday={isToday} big={final} />
          {isToday && <TrainBadge className="absolute -top-[30px] left-1/2 -translate-x-1/2" />}
          <span
            className={clsx(
              'num pointer-events-none absolute left-1/2 top-[40px] -translate-x-1/2 whitespace-nowrap text-[11px] font-bold leading-none',
              s.status === 'COMPLETED' ? '' : isToday ? 'text-signal-ink' : 'text-ink-3-text',
            )}
            style={s.status === 'COMPLETED' ? { color: scoreInk(s.score) } : undefined}
          >
            {final ? 'B1' : s.status === 'COMPLETED' && s.score !== null ? s.score : s.day}
          </span>
        </motion.button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="top"
          sideOffset={isToday ? 34 : 8}
          className="z-50 max-w-[240px] rounded-[10px] bg-ink px-3 py-2 text-[12px] leading-snug text-paper shadow-lift"
        >
          <span className="block font-bold">
            Tag {s.day} · <span lang="de">{s.title}</span>
          </span>
          {tip && <span className="mt-0.5 block opacity-80">{tip}</span>}
          <Tooltip.Arrow className="fill-[var(--ink)]" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** Node visual per state (shared by both layouts). */
export function StationNode({ station: s, isToday, big }: { station: TrackStation; isToday: boolean; big?: boolean }) {
  const color = levelColor(s.level);
  const size = big ? 30 : 20;
  const r = size / 2;
  const box = size + 16;
  const c = box / 2;
  return (
    <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden className="overflow-visible transition-transform duration-200 group-hover:scale-110">
      {isToday && s.status !== 'COMPLETED' && (
        <>
          <circle cx={c} cy={c} r={r + 2} fill="none" stroke="var(--signal)" strokeWidth={2} className="pulse-ring" />
          <circle cx={c} cy={c} r={r + 1} fill="var(--card)" stroke="var(--signal)" strokeWidth={4} />
          {s.status === 'IN_PROGRESS' ? (
            <path d={`M ${c} ${c - r + 4} A ${r - 4} ${r - 4} 0 0 1 ${c} ${c + r - 4} Z`} fill="var(--signal)" />
          ) : (
            <circle cx={c} cy={c} r={3.5} fill="var(--signal)" />
          )}
        </>
      )}
      {!isToday && s.status === 'COMPLETED' && (
        <>
          <circle cx={c} cy={c} r={r} fill={color} stroke="var(--card)" strokeWidth={2.5} />
        </>
      )}
      {isToday && s.status === 'COMPLETED' && <circle cx={c} cy={c} r={r} fill={color} stroke="var(--signal)" strokeWidth={3} />}
      {!isToday && (s.status === 'AVAILABLE' || s.status === 'IN_PROGRESS') && (
        <circle cx={c} cy={c} r={r - 1} fill="var(--card)" stroke="var(--signal)" strokeWidth={3} />
      )}
      {s.status === 'LOCKED' && !isToday && <circle cx={c} cy={c} r={r - 3} fill="var(--card)" stroke="var(--ink-3)" strokeWidth={1.75} opacity={0.75} />}
      {s.status === 'UNLOCKS_TOMORROW' && !isToday && (
        <>
          <circle cx={c} cy={c} r={r} fill="var(--card)" stroke={color} strokeWidth={2.25} strokeDasharray="3.2 3" />
          <circle cx={c} cy={c} r={2.5} fill={color} />
        </>
      )}
      {big && s.status !== 'COMPLETED' && !isToday && (
        <text x={c} y={c + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink-3-text)" fontFamily="Manrope">
          ★
        </text>
      )}
    </svg>
  );
}

export function TrainBadge({ className }: { className?: string }) {
  return (
    <span className={clsx('pointer-events-none block', className)} aria-hidden>
      <svg width="34" height="22" viewBox="0 0 34 22">
        <rect x="1" y="1" width="32" height="16" rx="6" fill="var(--signal)" />
        <rect x="5" y="5" width="7" height="5" rx="1.5" fill="var(--card)" opacity="0.92" />
        <rect x="14" y="5" width="7" height="5" rx="1.5" fill="var(--card)" opacity="0.92" />
        <rect x="23" y="5" width="6" height="5" rx="1.5" fill="var(--card)" opacity="0.92" />
        <circle cx="9" cy="19" r="2.4" fill="var(--ink)" />
        <circle cx="25" cy="19" r="2.4" fill="var(--ink)" />
      </svg>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Mobile: vertical line with titles
// ---------------------------------------------------------------------------

function VerticalTrack({
  stations,
  onSelect,
  today,
  animate,
}: {
  stations: TrackStation[];
  onSelect: (d: number) => void;
  today: number | null;
  animate: boolean;
}) {
  const todayRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    todayRef.current?.scrollIntoView?.({ block: 'center', behavior: 'auto' });
  }, []);
  return (
    <ol className="relative">
      {stations.map((s, i) => {
        const isToday = s.day === today;
        const prev = stations[i - 1];
        const travelledIn = today !== null && s.day <= today;
        const travelledOut = today !== null && s.day < today;
        const levelStart = !prev || prev.level !== s.level || (s.kind === 'REVIEW' && prev.kind !== 'REVIEW');
        return (
          <li key={s.day} ref={isToday ? todayRef : undefined}>
            {levelStart && (
              <p className="smallcaps flex h-10 items-end pb-1.5 pl-[60px]" style={{ color: s.kind === 'REVIEW' ? undefined : levelInk(s.level) }}>
                {s.kind === 'REVIEW' ? 'Wiederholung' : `${LEVEL_LABEL[s.level].cefr} · ${LEVEL_LABEL[s.level].name}`}
              </p>
            )}
            <button
              type="button"
              onClick={() => onSelect(s.day)}
              aria-label={stationLabel(s, isToday)}
              data-status={s.status}
              data-day={s.day}
              className={clsx(
                'group relative flex min-h-[64px] w-full items-center gap-3 rounded-[14px] pr-3 text-left transition-colors',
                isToday ? 'bg-card shadow-card' : 'hover:bg-paper-2',
              )}
            >
              <span className="relative flex h-[64px] w-[52px] shrink-0 items-center justify-center" aria-hidden>
                <svg width="52" height="64" viewBox="0 0 52 64" className="absolute inset-0">
                  {i > 0 && (
                    <motion.line
                      x1="26" y1="0" x2="26" y2="32"
                      stroke={levelColor(s.level)}
                      strokeWidth={travelledIn ? 5 : 3.5}
                      strokeLinecap="round"
                      strokeDasharray={travelledIn ? undefined : '0.1 8'}
                      opacity={travelledIn ? 1 : 0.55}
                      variants={drawVariants}
                      initial={animate ? 'hidden' : false}
                      animate="shown"
                      transition={{ duration: 0.12, delay: Math.min(i * 0.03, 1.4), ease: 'linear' }}
                    />
                  )}
                  {i < stations.length - 1 && (
                    <motion.line
                      x1="26" y1="32" x2="26" y2="64"
                      stroke={levelColor(stations[i + 1].level)}
                      strokeWidth={travelledOut ? 5 : 3.5}
                      strokeLinecap="round"
                      strokeDasharray={travelledOut ? undefined : '0.1 8'}
                      opacity={travelledOut ? 1 : 0.55}
                      variants={drawVariants}
                      initial={animate ? 'hidden' : false}
                      animate="shown"
                      transition={{ duration: 0.12, delay: Math.min(i * 0.03 + 0.06, 1.46), ease: 'linear' }}
                    />
                  )}
                </svg>
                <span className="relative">
                  <StationNode station={s} isToday={isToday} big={s.kind === 'FINAL'} />
                </span>
              </span>
              <span className="min-w-0 flex-1 py-2">
                <span className="flex items-baseline gap-2">
                  <span className={clsx('num text-[12px] font-bold', isToday ? 'text-signal-ink' : 'text-ink-3-text')}>Tag {s.day}</span>
                  {isToday && <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-signal-ink">Heute</span>}
                </span>
                <span lang="de" className={clsx('block truncate text-[15px] font-bold', s.status === 'LOCKED' ? 'text-ink-3-text' : 'text-ink')}>
                  {s.title}
                </span>
                {s.status === 'UNLOCKS_TOMORROW' && (
                  <span className="block text-[12px] text-ink-3-text">Unlocks {s.unlocksOn ? formatDate(s.unlocksOn, { weekday: 'long' }) : 'tomorrow'}</span>
                )}
              </span>
              <span className="shrink-0" aria-hidden>
                {s.status === 'COMPLETED' ? (
                  <span className="num inline-flex items-center gap-1 text-[14px] font-bold" style={{ color: scoreInk(s.score) }}>
                    <Check size={14} strokeWidth={3} />
                    {s.score ?? ''}
                  </span>
                ) : s.status === 'LOCKED' ? (
                  <Lock size={14} className="text-ink-3" />
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
