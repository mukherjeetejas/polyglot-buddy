import { useMutation } from '@tanstack/react-query';
import { api } from './client';
import type { ExplainRequest, ExplainResult } from '@/types/api';

/** "Why was I wrong?" (spec 09 §2). Only called when the learner asks; the server caches and rate-limits. */
export function useExplain() {
  return useMutation({
    mutationFn: (body: ExplainRequest) => api<ExplainResult>('/explain', { method: 'POST', body }),
  });
}
