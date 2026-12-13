import type { ReactNode } from 'react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as Tooltip from '@radix-ui/react-tooltip';
import { MotionConfig } from 'framer-motion';
import { persistOptions, queryClient } from '@/api/queryClient';
import { useContentVersionSync } from '@/api/content';
import { ToastProvider } from '@/components/ui/Toast';
import { useThemeSync } from './theme';

function Boot({ children }: { children: ReactNode }) {
  useContentVersionSync();
  useThemeSync();
  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider delayDuration={200}>
          <ToastProvider>
            <Boot>{children}</Boot>
          </ToastProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </PersistQueryClientProvider>
  );
}
