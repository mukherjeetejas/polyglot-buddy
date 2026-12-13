import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { isApiError } from './client';

export const USER_STALE_TIME = 30_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: USER_STALE_TIME,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        if (isApiError(error) && error.status >= 400 && error.status < 500) return false;
        return count < 2;
      },
    },
    mutations: { retry: false },
  },
});

const storage = typeof window !== 'undefined' ? window.localStorage : undefined;

export const persister = createSyncStoragePersister({
  storage,
  key: 'wortweg.query-cache',
  throttleTime: 1000,
});

/** Only content queries (['content', version, ...]) are persisted; user data never is. */
export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister,
  maxAge: 1000 * 60 * 60 * 24 * 30,
  buster: 'wortweg-1',
  dehydrateOptions: {
    shouldDehydrateQuery: (q) => q.queryKey[0] === 'content' && q.state.status === 'success',
  },
};
