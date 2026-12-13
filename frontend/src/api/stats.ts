import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './keys';
import type { ActivityDay, HistoryMetric, HistoryPoint, StatsOverview } from '@/types/api';

export function useStatsOverview() {
  return useQuery({
    queryKey: keys.stats.overview,
    queryFn: ({ signal }) => api<StatsOverview>('/stats/overview', { signal }),
  });
}

export function useActivity(from: string, to: string) {
  return useQuery({
    queryKey: keys.stats.activity(from, to),
    queryFn: ({ signal }) => api<ActivityDay[]>('/stats/activity', { query: { from, to }, signal }),
  });
}

export function useHistory(metric: HistoryMetric, type?: string) {
  return useQuery({
    queryKey: keys.stats.history(metric, type),
    queryFn: ({ signal }) => api<HistoryPoint[]>('/stats/history', { query: { metric, type }, signal }),
  });
}
