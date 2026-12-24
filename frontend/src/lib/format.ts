import type { Level, LessonKind, StationStatus, WordStatus, ExerciseType } from '@/types/api';

export const LEVEL_LABEL: Record<Level, { cefr: string; name: string; color: string }> = {
  EASY: { cefr: 'A1', name: 'Easy', color: 'var(--line-easy)' },
  MEDIUM: { cefr: 'A2', name: 'Medium', color: 'var(--line-medium)' },
  HARD: { cefr: 'B1', name: 'Hard', color: 'var(--line-hard)' },
};

export const STATUS_LABEL: Record<WordStatus, string> = {
  NOT_INTRODUCED: 'Not introduced',
  LEARNING: 'Learning',
  REVIEW: 'Review',
  MASTERED: 'Mastered',
};

export const STATION_LABEL: Record<StationStatus, string> = {
  LOCKED: 'locked',
  UNLOCKS_TOMORROW: 'unlocks tomorrow',
  AVAILABLE: 'available today',
  IN_PROGRESS: 'in progress',
  COMPLETED: 'completed',
};

export const TYPE_LABEL: Record<ExerciseType, { de: string; en: string }> = {
  READING: { de: 'Lesen', en: 'Reading' },
  LISTENING: { de: 'Hören', en: 'Listening' },
  WRITING: { de: 'Schreiben', en: 'Writing' },
};

export const KIND_LABEL: Record<LessonKind, string> = {
  LEARN: 'Lektion',
  REVIEW: 'Wiederholung',
  FINAL: 'Abschlusstest',
};

/** Score colors: < 50 die, 50–69 senf, ≥ 70 tanne. */
export function scoreColor(score: number | null | undefined): string {
  if (score === null || score === undefined) return 'var(--ink-3-text)';
  if (score < 50) return 'var(--die)';
  if (score < 70) return 'var(--senf)';
  return 'var(--tanne)';
}

export function scoreTone(score: number): 'good' | 'mid' | 'low' {
  return score >= 70 ? 'good' : score >= 50 ? 'mid' : 'low';
}

export function pct(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '–';
  return `${(n * 100).toFixed(digits)}%`;
}

/** Local YYYY-MM-DD for a Date (in the browser's zone, or a given IANA zone). */
export function localDate(d: Date = new Date(), timeZone?: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function addDays(isoDate: string, n: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function formatDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  if (!iso) return '';
  const d = iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  return new Intl.DateTimeFormat('en-GB', opts).format(d);
}

export function relativeDay(isoDate: string | null, today: string): string {
  if (!isoDate) return '';
  if (isoDate === today) return 'today';
  if (isoDate === addDays(today, 1)) return 'tomorrow';
  return formatDate(isoDate, { weekday: 'long', day: 'numeric', month: 'short' });
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export function posLabel(pos: string): string {
  return capitalize(pos.toLowerCase().replace(/_/g, ' '));
}

/** Text-safe score colors (AA on paper/card); use scoreColor() for rings, bars and fills. */
export function scoreInk(score: number | null | undefined): string {
  if (score === null || score === undefined) return 'var(--ink-3-text)';
  if (score < 50) return 'var(--die-ink)';
  if (score < 70) return 'var(--senf-ink)';
  return 'var(--tanne)';
}
