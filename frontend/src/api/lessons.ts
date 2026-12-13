import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './keys';
import type { LessonCompletion, LessonRun, LessonStep, TodayResponse, TrackStation } from '@/types/api';

export function useTrack() {
  return useQuery({
    queryKey: keys.lessons.track,
    queryFn: ({ signal }) => api<TrackStation[]>('/lessons/track', { signal }),
  });
}

export function useToday() {
  return useQuery({
    queryKey: keys.lessons.today,
    queryFn: ({ signal }) => api<TodayResponse>('/lessons/today', { signal }),
  });
}

export function useLessonRun(day: number, enabled = true) {
  return useQuery({
    queryKey: keys.lessons.run(day),
    queryFn: ({ signal }) => api<LessonRun>(`/lessons/${day}/run`, { signal }),
    enabled,
  });
}

function useInvalidateLessons() {
  const qc = useQueryClient();
  return (day: number, run?: LessonRun) => {
    if (run) qc.setQueryData(keys.lessons.run(day), run);
    void qc.invalidateQueries({ queryKey: keys.lessons.all, predicate: (q) => q.queryKey[1] !== 'run' });
    void qc.invalidateQueries({ queryKey: keys.stats.all });
  };
}

export function useStartLesson() {
  const done = useInvalidateLessons();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (day: number) => api<LessonRun>(`/lessons/${day}/start`, { method: 'POST' }),
    onSuccess: (run, day) => {
      done(day, run);
      // Starting introduces the lesson's new words.
      void qc.invalidateQueries({ queryKey: keys.vocab.all });
    },
  });
}

export function useCompleteStep() {
  const done = useInvalidateLessons();
  return useMutation({
    mutationFn: ({ day, step }: { day: number; step: LessonStep }) =>
      api<LessonRun>(`/lessons/${day}/steps/${step}`, { method: 'POST', body: {} }),
    onSuccess: (run, { day }) => done(day, run),
  });
}

export function useCompleteLesson() {
  const done = useInvalidateLessons();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (day: number) => api<LessonCompletion>(`/lessons/${day}/complete`, { method: 'POST' }),
    onSuccess: (_res, day) => {
      done(day);
      void qc.invalidateQueries({ queryKey: keys.lessons.run(day) });
    },
  });
}
