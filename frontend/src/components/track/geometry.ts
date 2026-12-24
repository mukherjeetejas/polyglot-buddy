import type { Level, TrackStation } from '@/types/api';
import { STATION_LABEL } from '@/lib/format';

export const SERP = {
  cols: 10,
  width: 1000,
  x0: 86,
  dx: 92,
  y0: 64,
  dy: 112,
  padBottom: 64,
};

export interface Pt {
  x: number;
  y: number;
}

/** Serpentine: rows of 10, alternating direction, joined by U-turns. */
export function serpentinePoint(index: number): Pt {
  const row = Math.floor(index / SERP.cols);
  const col = index % SERP.cols;
  const c = row % 2 === 0 ? col : SERP.cols - 1 - col;
  return { x: SERP.x0 + c * SERP.dx, y: SERP.y0 + row * SERP.dy };
}

export function serpentineHeight(count: number): number {
  const rows = Math.ceil(count / SERP.cols);
  return SERP.y0 + (rows - 1) * SERP.dy + SERP.padBottom;
}

/** SVG path for the segment from station i to i+1 (straight in a row, a half-circle at row ends). */
export function serpentineSegment(i: number): string {
  const a = serpentinePoint(i);
  const b = serpentinePoint(i + 1);
  if (a.y === b.y) return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  const r = (b.y - a.y) / 2;
  const sweep = a.x > SERP.width / 2 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${r} ${r} 0 0 ${sweep} ${b.x} ${b.y}`;
}

export function levelColor(level: Level): string {
  return level === 'EASY' ? 'var(--line-easy)' : level === 'MEDIUM' ? 'var(--line-medium)' : 'var(--line-hard)';
}

/** e.g. "Day 12, Im Restaurant, completed, score 84" */
export function stationLabel(s: Pick<TrackStation, 'day' | 'title' | 'status' | 'score' | 'unlocksOn'>, isToday = false): string {
  const parts = [`Day ${s.day}`, s.title, STATION_LABEL[s.status]];
  if (s.status === 'COMPLETED' && s.score !== null) parts.push(`score ${s.score}`);
  if (isToday && s.status !== 'COMPLETED') parts.push("today's lesson");
  return parts.join(', ');
}

/** The station the train sits at: lowest IN_PROGRESS/AVAILABLE, else the next not completed. */
export function currentStationDay(stations: TrackStation[]): number | null {
  const open = stations.find((s) => s.status === 'IN_PROGRESS' || s.status === 'AVAILABLE');
  if (open) return open.day;
  const next = stations.find((s) => s.status !== 'COMPLETED');
  return next ? next.day : null;
}

/** Text-safe level color (AA on paper/card); use levelColor() for lines, dots and fills. */
export function levelInk(level: Level): string {
  return level === 'EASY' ? 'var(--line-easy-ink)' : level === 'MEDIUM' ? 'var(--line-medium-ink)' : 'var(--line-hard)';
}
