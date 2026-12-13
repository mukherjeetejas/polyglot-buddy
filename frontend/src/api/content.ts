import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './keys';
import type {
  ContentVersion,
  ExercisePublic,
  ExerciseSummary,
  ExerciseType,
  LessonDetail,
  LessonSummary,
  Level,
  Word,
} from '@/types/api';

const VERSION_STORAGE_KEY = 'wortweg.contentVersion';

const contentQuery = { staleTime: Infinity, gcTime: Infinity } as const;

function storedVersion(): string | null {
  try {
    return localStorage.getItem(VERSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Fetched once per app boot (never persisted). If the server version differs from the
 * persisted one, every ['content', oldVersion, ...] query is dropped.
 */
export function useContentVersionQuery() {
  return useQuery({
    queryKey: keys.contentVersion,
    queryFn: ({ signal }) => api<ContentVersion>('/content/version', { signal }),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** Mount once near the root: drops stale content caches when the version changes. */
export function useContentVersionSync() {
  const qc = useQueryClient();
  const { data } = useContentVersionQuery();
  useEffect(() => {
    if (!data?.version) return;
    const previous = storedVersion();
    if (previous !== data.version) {
      qc.removeQueries({
        queryKey: keys.content.all,
        predicate: (q) => q.queryKey[1] !== data.version,
      });
      try {
        localStorage.setItem(VERSION_STORAGE_KEY, data.version);
      } catch {
        /* storage full or disabled */
      }
    }
  }, [data?.version, qc]);
}

/** The version to key content queries with; falls back to the last known one when offline. */
export function useContentVersion(): string | null {
  const { data, isError } = useContentVersionQuery();
  if (data?.version) return data.version;
  if (isError) return storedVersion() ?? 'unknown';
  return null;
}

export function useWords(level?: Level) {
  const v = useContentVersion();
  return useQuery({
    queryKey: keys.content.words(v ?? '', level),
    queryFn: ({ signal }) => api<Word[]>('/content/words', { query: { level }, signal }),
    enabled: !!v,
    ...contentQuery,
  });
}

/** A lookup map over the cached full word list. */
export function useWordMap() {
  const q = useWords();
  const map = new Map<string, Word>();
  for (const w of q.data ?? []) map.set(w.id, w);
  return { ...q, map };
}

export function useWord(id: string | undefined) {
  const v = useContentVersion();
  const all = useWords();
  const cached = id ? all.data?.find((w) => w.id === id) : undefined;
  const q = useQuery({
    queryKey: keys.content.word(v ?? '', id ?? ''),
    queryFn: ({ signal }) => api<Word>(`/content/words/${encodeURIComponent(id!)}`, { signal }),
    enabled: !!v && !!id && !cached && !all.isLoading,
    ...contentQuery,
  });
  return { ...q, data: cached ?? q.data, isLoading: !cached && (all.isLoading || q.isLoading) };
}

export function useLessonSummaries() {
  const v = useContentVersion();
  return useQuery({
    queryKey: keys.content.lessons(v ?? ''),
    queryFn: ({ signal }) => api<LessonSummary[]>('/content/lessons', { signal }),
    enabled: !!v,
    ...contentQuery,
  });
}

export function useLessonDetail(day: number | undefined) {
  const v = useContentVersion();
  return useQuery({
    queryKey: keys.content.lesson(v ?? '', day ?? 0),
    queryFn: ({ signal }) => api<LessonDetail>(`/content/lessons/${day}`, { signal }),
    enabled: !!v && !!day,
    ...contentQuery,
  });
}

export function useExerciseSummaries(type?: ExerciseType, level?: Level) {
  const v = useContentVersion();
  return useQuery({
    queryKey: keys.content.exercises(v ?? '', type, level),
    queryFn: ({ signal }) => api<ExerciseSummary[]>('/content/exercises', { query: { type, level }, signal }),
    enabled: !!v,
    ...contentQuery,
  });
}

export function useExercise(id: string | undefined) {
  const v = useContentVersion();
  return useQuery({
    queryKey: keys.content.exercise(v ?? '', id ?? ''),
    queryFn: ({ signal }) => api<ExercisePublic>(`/content/exercises/${encodeURIComponent(id!)}`, { signal }),
    enabled: !!v && !!id,
    ...contentQuery,
  });
}
