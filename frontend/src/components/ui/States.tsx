import type { ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from './Button';
import { isApiError } from '@/api/client';

export function EmptyState({
  title,
  children,
  action,
  art,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  art?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-5 text-ink-3">{art ?? <StationArt />}</div>
      <h3 className="text-[20px] text-ink">{title}</h3>
      {children && <p className="muted mt-2 max-w-sm text-[14px]">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** A tiny rail line with an empty station: the house illustration for empty states. */
export function StationArt() {
  return (
    <svg width="120" height="36" viewBox="0 0 120 36" fill="none" aria-hidden>
      <path d="M4 18 H116" stroke="var(--rule)" strokeWidth="4" strokeLinecap="round" />
      <path d="M4 18 H52" stroke="var(--line-easy)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="28" cy="18" r="6" fill="var(--line-easy)" />
      <circle cx="60" cy="18" r="7" fill="var(--card)" stroke="var(--signal)" strokeWidth="3" />
      <circle cx="92" cy="18" r="6" fill="var(--card)" stroke="var(--ink-3)" strokeWidth="2.5" />
    </svg>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = isApiError(error) ? error.message : 'Something went wrong while loading this.';
  return (
    <div role="alert" className="card tint-die flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-bold text-ink">Das hat nicht geklappt.</p>
        <p className="mt-1 text-[14px] text-ink-2">{msg}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={<RotateCcw size={16} />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
