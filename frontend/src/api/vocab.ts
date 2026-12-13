import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './keys';
import type {
  Level,
  VocabAnswer,
  VocabAnswerResult,
  VocabFocus,
  VocabSession,
  WeakWord,
  WordProgressDetail,
  WordProgressView,
  WordStatus,
} from '@/types/api';

export function useVocabProgress(level?: Level, status?: WordStatus) {
  return useQuery({
    queryKey: keys.vocab.progress(level, status),
    queryFn: ({ signal }) => api<WordProgressView[]>('/vocab/progress', { query: { level, status }, signal }),
  });
}

export function useWordProgress(wordId: string | undefined) {
  return useQuery({
    queryKey: keys.vocab.wordProgress(wordId ?? ''),
    queryFn: ({ signal }) => api<WordProgressDetail>(`/vocab/progress/${encodeURIComponent(wordId!)}`, { signal }),
    enabled: !!wordId,
  });
}

export function useWeakWords(limit = 20) {
  return useQuery({
    queryKey: keys.vocab.weak(limit),
    queryFn: ({ signal }) => api<WeakWord[]>('/vocab/weak', { query: { limit }, signal }),
  });
}

/** A practice session is a snapshot: never refetched behind the learner's back. */
export function useVocabSession(size: number, focus: VocabFocus, level?: Level, enabled = true) {
  return useQuery({
    queryKey: keys.vocab.session(size, focus, level),
    queryFn: ({ signal }) => api<VocabSession>('/vocab/session', { query: { size, focus, level }, signal }),
    staleTime: Infinity,
    gcTime: 0,
    enabled,
  });
}

export function useIntroduceWords() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (wordIds: string[]) =>
      api<WordProgressView[]>('/vocab/introduce', { method: 'POST', body: { wordIds: wordIds.slice(0, 20) } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.vocab.all });
      void qc.invalidateQueries({ queryKey: keys.stats.all });
    },
  });
}

/**
 * Submits one vocab answer. The server decides correctness.
 * Invalidation of ['vocab'] is deferred to `settle()` so an in-flight session isn't refetched.
 */
export function useAnswerVocab() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: VocabAnswer) => api<VocabAnswerResult>('/vocab/answers', { method: 'POST', body }),
    onSuccess: (res, vars) => {
      qc.setQueryData(keys.vocab.wordProgress(vars.wordId), (prev: WordProgressDetail | undefined) =>
        prev ? { ...prev, ...res.progress } : prev,
      );
      void qc.invalidateQueries({
        queryKey: keys.vocab.all,
        predicate: (q) => q.queryKey[1] !== 'session',
      });
      void qc.invalidateQueries({ queryKey: keys.stats.all });
    },
  });
}
