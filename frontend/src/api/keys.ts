import type { ExerciseType, HistoryMetric, Level, VocabFocus, WordStatus } from '@/types/api';

/** Query keys. Content keys always carry the content version as the 2nd element. */
export const keys = {
  contentVersion: ['contentVersion'] as const,
  content: {
    all: ['content'] as const,
    words: (v: string, level?: Level) => ['content', v, 'words', level ?? 'ALL'] as const,
    word: (v: string, id: string) => ['content', v, 'word', id] as const,
    lessons: (v: string) => ['content', v, 'lessons'] as const,
    lesson: (v: string, day: number) => ['content', v, 'lesson', day] as const,
    exercises: (v: string, type?: ExerciseType, level?: Level) =>
      ['content', v, 'exercises', type ?? 'ALL', level ?? 'ALL'] as const,
    exercise: (v: string, id: string) => ['content', v, 'exercise', id] as const,
  },
  me: ['me'] as const,
  vocab: {
    all: ['vocab'] as const,
    progress: (level?: Level, status?: WordStatus) => ['vocab', 'progress', level ?? 'ALL', status ?? 'ALL'] as const,
    wordProgress: (id: string) => ['vocab', 'progress', 'word', id] as const,
    session: (size: number, focus: VocabFocus, level?: Level) => ['vocab', 'session', size, focus, level ?? 'ALL'] as const,
    weak: (limit: number) => ['vocab', 'weak', limit] as const,
  },
  exercises: {
    all: ['exercises'] as const,
    attempts: (id: string) => ['exercises', 'attempts', id] as const,
    progress: (type?: ExerciseType, level?: Level) => ['exercises', 'progress', type ?? 'ALL', level ?? 'ALL'] as const,
  },
  lessons: {
    all: ['lessons'] as const,
    track: ['lessons', 'track'] as const,
    today: ['lessons', 'today'] as const,
    run: (day: number) => ['lessons', 'run', day] as const,
  },
  stats: {
    all: ['stats'] as const,
    overview: ['stats', 'overview'] as const,
    activity: (from: string, to: string) => ['stats', 'activity', from, to] as const,
    history: (metric: HistoryMetric, type?: string) => ['stats', 'history', metric, type ?? 'ALL'] as const,
  },
};
