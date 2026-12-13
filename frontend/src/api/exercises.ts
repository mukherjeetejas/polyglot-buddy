import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './keys';
import type { AttemptRequest, AttemptResult, ExerciseProgress, ExerciseType, Level } from '@/types/api';

export function useExerciseProgress(type?: ExerciseType, level?: Level) {
  return useQuery({
    queryKey: keys.exercises.progress(type, level),
    queryFn: ({ signal }) => api<ExerciseProgress[]>('/exercises/progress', { query: { type, level }, signal }),
  });
}

export function useAttempts(exerciseId: string | undefined) {
  return useQuery({
    queryKey: keys.exercises.attempts(exerciseId ?? ''),
    queryFn: ({ signal }) => api<AttemptResult[]>(`/exercises/${encodeURIComponent(exerciseId!)}/attempts`, { signal }),
    enabled: !!exerciseId,
  });
}

export function useSubmitAttempt(exerciseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AttemptRequest) =>
      api<AttemptResult>(`/exercises/${encodeURIComponent(exerciseId)}/attempts`, { method: 'POST', body }),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: keys.exercises.all });
      void qc.invalidateQueries({ queryKey: keys.stats.all });
      if (vars.lessonDay) void qc.invalidateQueries({ queryKey: keys.lessons.run(vars.lessonDay) });
    },
  });
}
